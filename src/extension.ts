import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import * as crypto from 'crypto';
import { WebviewToHostMessage, WorkbenchState, RemoteShareInfo } from './webview/types/workbench';
import { RemoteControlServer } from './bridge/remoteServer';
import { AgentBackend, TeamExecutionContext, DelegationEvent } from './services/agentBackend';
import { SystemScanner } from './services/systemScanner';

let currentPanel: vscode.WebviewPanel | undefined = undefined;
let remoteServer: RemoteControlServer | null = null;
let statusBarItem: vscode.StatusBarItem | undefined = undefined;
const agentBackend = new AgentBackend();
const systemScanner = new SystemScanner();
const STATE_STORAGE_KEY = 'nahWorkbench.persistedState';

interface PendingPkceAuth {
  verifier: string;
  createdAt: number;
}
const pendingPkceMap = new Map<string, PendingPkceAuth>();

export function activate(context: vscode.ExtensionContext) {
  console.log('Agento — Agent Workbench extension activated');

  // Initialize Remote Control Server
  remoteServer = new RemoteControlServer({
    port: 4545,
    extensionPath: context.extensionPath,
    onOAuthCallback: async (code: string, state: string) => {
      const pending = pendingPkceMap.get(state);
      if (!pending || Date.now() - pending.createdAt > 5 * 60 * 1000) {
        pendingPkceMap.delete(state);
        currentPanel?.webview.postMessage({
          type: 'OAUTH_RESULT',
          payload: { ok: false, provider: 'openrouter', message: 'OAuth session expired or invalid state.' },
        });
        return { ok: false, message: 'OAuth session expired or invalid state.' };
      }
      pendingPkceMap.delete(state);
      if (!code) {
        currentPanel?.webview.postMessage({
          type: 'OAUTH_RESULT',
          payload: { ok: false, provider: 'openrouter', message: 'Missing authorization code.' },
        });
        return { ok: false, message: 'Missing authorization code.' };
      }

      try {
        const resp = await fetch('https://openrouter.ai/api/v1/auth/keys', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code,
            code_verifier: pending.verifier,
            code_challenge_method: 'S256',
          }),
        });
        if (!resp.ok) {
          const errText = await resp.text();
          throw new Error(`OpenRouter token exchange failed (${resp.status}): ${errText.slice(0, 120)}`);
        }
        const json = (await resp.json()) as any;
        const apiKey = json.key as string;
        if (!apiKey) {
          throw new Error('OpenRouter did not return an API key.');
        }

        const newConfig = {
          type: 'openrouter' as const,
          baseUrl: 'https://openrouter.ai/api/v1',
          apiKey,
          authMethod: 'oauth' as const,
          accountLabel: 'OpenRouter OAuth',
        };
        agentBackend.setProviderConfig(newConfig);
        await context.secrets.store('agento.providerApiKey', apiKey);
        const sanitized = { ...newConfig, apiKey: '••••••••' };
        await context.workspaceState.update('agento.providerConfig', sanitized);

        const updatedModels = await agentBackend.fetchModels();
        if (currentPanel) {
          currentPanel.webview.postMessage({ type: 'PROVIDER_CONFIG_UPDATE', payload: sanitized });
          currentPanel.webview.postMessage({ type: 'AVAILABLE_MODELS_UPDATE', payload: updatedModels });
          currentPanel.webview.postMessage({
            type: 'OAUTH_RESULT',
            payload: { ok: true, provider: 'openrouter', message: 'Connected to OpenRouter via OAuth!', accountLabel: 'OpenRouter OAuth' },
          });
        }
        return { ok: true, message: 'OpenRouter OAuth connected successfully.' };
      } catch (err: any) {
        const msg = err?.message || 'OpenRouter OAuth failed.';
        currentPanel?.webview.postMessage({
          type: 'OAUTH_RESULT',
          payload: { ok: false, provider: 'openrouter', message: msg },
        });
        return { ok: false, message: msg };
      }
    },
    onClientMessage: (msg) => {
      console.log('[RemoteServer Msg]', msg);
      if (currentPanel) {
        currentPanel.webview.postMessage(msg);
      }
    },
    onA2aSend: async (to, task, from) => {
      const res = await agentBackend.executeMessage(to, task);
      if (currentPanel) {
        currentPanel.webview.postMessage({
          type: 'AGENT_MESSAGE_RECEIVED',
          payload: {
            agentId: to,
            message: {
              id: `resp-${Date.now()}`,
              sender: 'agent',
              senderName: to,
              content: res.content,
              thinking: res.thinking,
              toolCalls: res.toolCalls,
              tokens: res.tokens,
              latencyMs: res.latencyMs,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          },
        });
      }
      return { recipient: to, reply: res.content, thinking: res.thinking, toolCalls: res.toolCalls };
    },
    onA2aListAgents: () => {
      return agentBackend.discoverAgents().map((a) => ({
        key: a.key,
        name: a.name,
        role: a.role,
        runtime: a.runtime,
      }));
    },
  });

  remoteServer
    .start()
    .then((port) => {
      console.log(`[RemoteServer] Started on port ${port}`);
      updateStatusBar(port);
      broadcastRemoteInfo();
    })
    .catch((err) => {
      console.error('[RemoteServer] Failed to start:', err);
    });

  // Status Bar Item
  statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBarItem.command = 'nah.openWorkbench';
  statusBarItem.text = '$(hubot) Agento:4545';
  statusBarItem.tooltip = 'Agento Workbench Remote Bridge Active (Click to open)';
  statusBarItem.show();
  context.subscriptions.push(statusBarItem);

  const openWorkbench = () => {
    const column = vscode.window.activeTextEditor
      ? vscode.window.activeTextEditor.viewColumn
      : undefined;

    if (currentPanel) {
      currentPanel.reveal(column);
      return;
    }

    currentPanel = vscode.window.createWebviewPanel(
      'agentoWorkbench',
      'Agento — Agent Workbench',
      column || vscode.ViewColumn.One,
      {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [
          vscode.Uri.file(path.join(context.extensionPath, 'dist')),
          vscode.Uri.file(path.join(context.extensionPath, 'media')),
        ],
      }
    );

    currentPanel.iconPath = {
      light: vscode.Uri.file(path.join(context.extensionPath, 'media', 'agento-logo.svg')),
      dark: vscode.Uri.file(path.join(context.extensionPath, 'media', 'agento-logo.svg')),
    };

    currentPanel.webview.html = getWebviewContent(context, currentPanel.webview);

    // Restore provider config & secure secrets
    const initProviderConfig = async () => {
      try {
        const savedProvider = context.workspaceState.get<any>('agento.providerConfig');
        if (savedProvider) {
          const secretKey = await context.secrets.get('agento.providerApiKey');
          agentBackend.setProviderConfig({
            ...savedProvider,
            apiKey: secretKey || savedProvider.apiKey,
          });
        }
      } catch (e) {
        console.warn('[agento] initProviderConfig error:', e);
      }
    };
    initProviderConfig();

    // Send restored state to webview once ready
    let savedState = context.workspaceState.get<WorkbenchState>(STATE_STORAGE_KEY);
    // Purge legacy placeholder or internal-only mock state on public-beta
    const isStale = savedState?.agents?.some(
      (a: any) =>
        a.name === 'Agent Name' ||
        a.id === 'agent-1' ||
        a.name === 'Portfolio Concept QA' ||
        a.key === 'uno' ||
        a.key === 'omo'
    );
    if (isStale) {
      console.log('[Agento Extension] Resetting legacy state for public-beta engineering roster');
      context.workspaceState.update(STATE_STORAGE_KEY, undefined);
      savedState = undefined;
    }

    const getWorkspaceRoots = (): string[] => {
      return (vscode.workspace.workspaceFolders || []).map((f) => f.uri.fsPath);
    };

    const getTeamExecutionContext = (): TeamExecutionContext | undefined => {
      const currentSaved = context.workspaceState.get<WorkbenchState>(STATE_STORAGE_KEY);
      if (currentSaved?.sessionMode === 'team' && currentSaved.teamConfig) {
        return {
          leadKey: currentSaved.teamConfig.leadId.replace('agent-', ''),
          memberKeys: currentSaved.teamConfig.agentIds.map((id) => id.replace('agent-', '')),
          projectFolder: currentSaved.teamConfig.projectFolder || getWorkspaceRoots()[0] || '~/workspace',
        };
      }
      return undefined;
    };

    const emitDelegationEvent = (event: DelegationEvent) => {
      if (!currentPanel) return;
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (event.status === 'running') {
        currentPanel.webview.postMessage({
          type: 'AGENT_STATUS_UPDATE',
          payload: { agentId: event.to, status: 'thinking' },
        });
        currentPanel.webview.postMessage({
          type: 'AGENT_MESSAGE_RECEIVED',
          payload: {
            agentId: event.to,
            message: {
              id: `deleg-req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              sender: 'system',
              senderName: `@${event.from}`,
              content: `[Delegated from @${event.from}]: ${event.task}`,
              timestamp: nowTime,
            },
          },
        });
      } else if (event.status === 'done' && event.reply) {
        currentPanel.webview.postMessage({
          type: 'AGENT_MESSAGE_RECEIVED',
          payload: {
            agentId: event.to,
            message: {
              id: `deleg-resp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              sender: 'agent',
              senderName: event.to,
              content: event.reply,
              tokens: event.tokens,
              latencyMs: event.latencyMs,
              timestamp: nowTime,
            },
          },
        });
      }
    };

    const sendSystemUpdates = async () => {
      try {
        const workspaceRoots = getWorkspaceRoots();
        const primaryRoot = workspaceRoots[0] || '';
        const gitStatus = systemScanner.getWorkspaceGitStatus(primaryRoot);
        if (currentPanel) {
          currentPanel.webview.postMessage({
            type: 'WORKSPACE_CONTEXT_UPDATE',
            payload: {
              workspacePath: primaryRoot,
              workspaceName: gitStatus.workspace,
              gitStatus,
            },
          });
        }
        const detected = agentBackend.discoverAgents();
        if (currentPanel) {
          currentPanel.webview.postMessage({
            type: 'AVAILABLE_AGENTS_UPDATE',
            payload: { agents: detected },
          });
        }
        const mcpServers = systemScanner.discoverMcpServers(workspaceRoots);
        if (currentPanel) {
          currentPanel.webview.postMessage({
            type: 'MCP_SERVERS_UPDATE',
            payload: { servers: mcpServers },
          });
        }
        const modelCatalog = await agentBackend.fetchModels();
        if (currentPanel) {
          currentPanel.webview.postMessage({
            type: 'AVAILABLE_MODELS_UPDATE',
            payload: modelCatalog,
          });
        }
        const scanReport = await systemScanner.generateReport(workspaceRoots);
        if (currentPanel) {
          currentPanel.webview.postMessage({
            type: 'SYSTEM_SCAN_RESULT',
            payload: scanReport,
          });
        }
        const activeConfig = agentBackend.getProviderConfig();
        if (currentPanel) {
          currentPanel.webview.postMessage({
            type: 'PROVIDER_CONFIG_UPDATE',
            payload: {
              ...activeConfig,
              apiKey: activeConfig.apiKey ? '••••••••' : '',
            },
          });
        }
      } catch (err) {
        console.warn('[agento] sendSystemUpdates error:', err);
      }
    };

    setTimeout(async () => {
      if (currentPanel) {
        currentPanel.webview.postMessage({
          type: 'RESTORE_STATE',
          payload: savedState || { isOnboarded: false },
        });
      }
      await sendSystemUpdates();
      broadcastRemoteInfo();
    }, 200);

    // Handle messages from Webview
    currentPanel.webview.onDidReceiveMessage(
      async (message: WebviewToHostMessage) => {
        switch (message.type) {
          case 'SEND_AGENT_MESSAGE': {
            const { agentId, text, model, harness, customHarness, history } = message.payload;
            const teamContext = getTeamExecutionContext();
            const cwd = getWorkspaceRoots()[0] || undefined;
            const savedCustom =
              customHarness ||
              context.workspaceState
                .get<WorkbenchState>(STATE_STORAGE_KEY)
                ?.customHarnesses?.find((h) => h.id === harness);
            agentBackend
              .executeMessage(agentId, text, model, 0, {
                teamContext,
                onDelegation: emitDelegationEvent,
                history,
                harness,
                customHarness: savedCustom,
                cwd,
              })
              .then((res) => {
                if (currentPanel) {
                  currentPanel.webview.postMessage({
                    type: 'AGENT_MESSAGE_RECEIVED',
                    payload: {
                      agentId,
                      message: {
                        id: `resp-${Date.now()}`,
                        sender: 'agent',
                        senderName: agentId.replace('agent-', ''),
                        content: res.content,
                        thinking: res.thinking,
                        toolCalls: res.toolCalls,
                        tokens: res.tokens,
                        latencyMs: res.latencyMs,
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                      },
                    },
                  });
                }
              })
              .catch((err) => {
                console.error('[agento] executeMessage failed:', err);
                if (currentPanel) {
                  currentPanel.webview.postMessage({
                    type: 'AGENT_MESSAGE_RECEIVED',
                    payload: {
                      agentId,
                      message: {
                        id: `resp-err-${Date.now()}`,
                        sender: 'agent',
                        content: `System error: ${err.message || 'Execution failed.'}`,
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                      },
                    },
                  });
                }
              });
            break;
          }
          case 'BROADCAST_MESSAGE': {
            const { text, targetAgentIds } = message.payload;
            const teamContext = getTeamExecutionContext();
            Promise.allSettled(
              (targetAgentIds || []).map(async (targetId) => {
                const res = await agentBackend.executeMessage(targetId, text, undefined, 0, {
                  teamContext,
                  onDelegation: emitDelegationEvent,
                });
                if (currentPanel) {
                  currentPanel.webview.postMessage({
                    type: 'AGENT_MESSAGE_RECEIVED',
                    payload: {
                      agentId: targetId,
                      message: {
                        id: `bcast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                        sender: 'agent',
                        senderName: targetId.replace('agent-', ''),
                        content: res.content,
                        thinking: res.thinking,
                        toolCalls: res.toolCalls,
                        tokens: res.tokens,
                        latencyMs: res.latencyMs,
                        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                      },
                    },
                  });
                }
              })
            );
            break;
          }
          case 'SAVE_STATE':
            await context.workspaceState.update(STATE_STORAGE_KEY, message.payload);
            break;
          case 'SET_SESSION_MODE': {
            const currentSavedState = context.workspaceState.get<WorkbenchState>(STATE_STORAGE_KEY);
            if (currentSavedState) {
              const updatedState: WorkbenchState = {
                ...currentSavedState,
                sessionMode: message.payload.mode,
                teamConfig: message.payload.teamConfig,
              };
              await context.workspaceState.update(STATE_STORAGE_KEY, updatedState);
            }
            break;
          }
          case 'TEST_PROVIDER_CONNECTION': {
            const result = await agentBackend.testConnection(message.payload);
            if (currentPanel) {
              currentPanel.webview.postMessage({
                type: 'PROVIDER_TEST_RESULT',
                payload: result,
              });
            }
            break;
          }
          case 'SAVE_PROVIDER_CONFIG': {
            const config = message.payload;
            agentBackend.setProviderConfig(config);
            if (config.apiKey) {
              await context.secrets.store('agento.providerApiKey', config.apiKey);
            }
            const sanitizedConfig = { ...config, apiKey: config.apiKey ? '••••••••' : '' };
            await context.workspaceState.update('agento.providerConfig', sanitizedConfig);
            const updatedModels = await agentBackend.fetchModels();
            if (currentPanel) {
              currentPanel.webview.postMessage({
                type: 'PROVIDER_CONFIG_UPDATE',
                payload: sanitizedConfig,
              });
              currentPanel.webview.postMessage({
                type: 'AVAILABLE_MODELS_UPDATE',
                payload: updatedModels,
              });
            }
            vscode.window.showInformationMessage(`Agento: ${config.type.toUpperCase()} provider configuration saved.`);
            break;
          }
          case 'START_OAUTH_LOGIN': {
            const { provider } = message.payload;
            if (provider === 'github-models') {
              try {
                const session = await vscode.authentication.getSession('github', ['read:user'], { createIfNone: true });
                const newConfig = {
                  type: 'github-models' as const,
                  baseUrl: 'https://models.inference.ai.azure.com',
                  apiKey: session.accessToken,
                  authMethod: 'oauth' as const,
                  accountLabel: session.account.label,
                };
                agentBackend.setProviderConfig(newConfig);
                await context.secrets.store('agento.providerApiKey', session.accessToken);
                const sanitized = { ...newConfig, apiKey: '••••••••' };
                await context.workspaceState.update('agento.providerConfig', sanitized);
                const updatedModels = await agentBackend.fetchModels();
                if (currentPanel) {
                  currentPanel.webview.postMessage({ type: 'PROVIDER_CONFIG_UPDATE', payload: sanitized });
                  currentPanel.webview.postMessage({ type: 'AVAILABLE_MODELS_UPDATE', payload: updatedModels });
                  currentPanel.webview.postMessage({
                    type: 'OAUTH_RESULT',
                    payload: {
                      ok: true,
                      provider: 'github-models',
                      message: `Signed in as ${session.account.label} via GitHub OAuth!`,
                      accountLabel: session.account.label,
                    },
                  });
                }
              } catch (err: any) {
                currentPanel?.webview.postMessage({
                  type: 'OAUTH_RESULT',
                  payload: {
                    ok: false,
                    provider: 'github-models',
                    message: err?.message || 'GitHub OAuth sign-in was cancelled or unavailable.',
                  },
                });
              }
            } else if (provider === 'openrouter') {
              try {
                const verifier = crypto.randomBytes(32).toString('base64url');
                const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
                const state = crypto.randomBytes(16).toString('hex');
                pendingPkceMap.set(state, { verifier, createdAt: Date.now() });

                const port = remoteServer?.getPort() || 4545;
                const callbackUrl = `http://127.0.0.1:${port}/oauth/openrouter/callback?state=${encodeURIComponent(state)}`;
                const authUrl = `https://openrouter.ai/auth?callback_url=${encodeURIComponent(callbackUrl)}&code_challenge=${encodeURIComponent(challenge)}&code_challenge_method=S256`;
                await vscode.env.openExternal(vscode.Uri.parse(authUrl));
              } catch (err: any) {
                currentPanel?.webview.postMessage({
                  type: 'OAUTH_RESULT',
                  payload: { ok: false, provider: 'openrouter', message: err?.message || 'Failed to open OpenRouter OAuth.' },
                });
              }
            }
            break;
          }
          case 'SIGN_OUT_PROVIDER': {
            await context.secrets.delete('agento.providerApiKey');
            const cleared = { type: 'openrouter' as const, baseUrl: 'https://openrouter.ai/api/v1', apiKey: '', authMethod: undefined, accountLabel: undefined };
            agentBackend.setProviderConfig(cleared);
            await context.workspaceState.update('agento.providerConfig', cleared);
            if (currentPanel) {
              currentPanel.webview.postMessage({ type: 'PROVIDER_CONFIG_UPDATE', payload: cleared });
            }
            break;
          }
          case 'LAUNCH_CLI_LOGIN': {
            const loginCmdMap: Record<string, string> = {
              claude: 'claude',
              codex: 'codex login',
              'gemini-cli': 'gemini',
              'cursor-agent': 'cursor-agent login',
              opencode: 'opencode auth login',
              hermes: 'hermes login',
              openclaw: 'openclaw login',
              antigravity: 'agy login',
              cline: 'cline auth',
              gh: 'gh auth login',
            };
            const cmd = loginCmdMap[message.payload.cliId];
            if (cmd) {
              const term = vscode.window.createTerminal({ name: `Agento: ${message.payload.cliId} Login` });
              term.show();
              term.sendText(cmd);
            }
            break;
          }
          case 'CLOSE_WORKBENCH': {
            currentPanel?.dispose();
            break;
          }
          case 'LOG':
            console.log(`[agento webview ${message.payload.level}] ${message.payload.message}`);
            break;
          case 'EXECUTE_COMMAND':
            await vscode.commands.executeCommand(message.payload.command);
            break;
          case 'COPY_REMOTE_URL': {
            const { target, agentId } = message.payload;
            if (remoteServer) {
              let copied = '';
              if (target === 'session') {
                copied = remoteServer.getCurrentSessionUrl(agentId);
                vscode.window.showInformationMessage(`Copied Session URL: ${copied}`);
              } else if (target === 'workspace') {
                copied = remoteServer.getWorkspaceUrl();
                vscode.window.showInformationMessage(`Copied Workspace URL: ${copied}`);
              } else {
                copied = remoteServer.getShareCode();
                vscode.window.showInformationMessage(`Copied Share Code: ${copied}`);
              }
              await vscode.env.clipboard.writeText(copied);
            }
            break;
          }
          case 'SAVE_SETTINGS': {
            const currentSavedState = context.workspaceState.get<WorkbenchState>(STATE_STORAGE_KEY);
            const updatedState: WorkbenchState = {
              ...(currentSavedState || ({} as any)),
              settings: message.payload,
            };
            await context.workspaceState.update(STATE_STORAGE_KEY, updatedState);
            vscode.window.showInformationMessage('Agento: Settings saved successfully.');
            break;
          }
          case 'RESET_SETTINGS': {
            const currentSavedState = context.workspaceState.get<WorkbenchState>(STATE_STORAGE_KEY);
            if (currentSavedState) {
              const updatedState = { ...currentSavedState, settings: undefined };
              await context.workspaceState.update(STATE_STORAGE_KEY, updatedState);
            }
            vscode.window.showInformationMessage('Agento: Settings restored to defaults.');
            break;
          }
          case 'REFRESH_MCP_SERVERS': {
            const servers = systemScanner.discoverMcpServers(getWorkspaceRoots());
            if (currentPanel) {
              currentPanel.webview.postMessage({
                type: 'MCP_SERVERS_UPDATE',
                payload: { servers },
              });
            }
            break;
          }
          case 'CHECK_DIAGNOSTICS': {
            const saved = context.workspaceState.get<WorkbenchState>(STATE_STORAGE_KEY);
            const savedSettings = saved?.settings;
            const activeProvider = agentBackend.getProviderConfig();

            let providerOk = false;
            let providerStatusText = 'Not configured';
            let providerLatency: number | undefined;
            if (activeProvider.type === 'omniroute') {
              const omniUrl = (savedSettings?.gateway?.omniRouteUrl || activeProvider.baseUrl || 'http://127.0.0.1:20128').replace(/\/+$/, '');
              const probeStart = Date.now();
              try {
                const resp = await fetch(`${omniUrl}/v1/models`, { signal: AbortSignal.timeout(2000) });
                providerLatency = Date.now() - probeStart;
                providerOk = resp.status < 500;
                providerStatusText = providerOk ? `Online (${providerLatency}ms)` : `HTTP ${resp.status}`;
              } catch {
                providerStatusText = 'Offline (configure in Settings)';
              }
            } else {
              const probe = await agentBackend.testConnection(activeProvider);
              providerOk = probe.ok;
              providerLatency = probe.latencyMs;
              providerStatusText = probe.ok
                ? `${activeProvider.type.toUpperCase()} (${probe.latencyMs}ms)`
                : probe.message;
            }

            const omniOk = providerOk;
            const omniStatusText = providerStatusText;
            const omniLatency = providerLatency;

            const companionPort = remoteServer?.getPort() || savedSettings?.gateway?.companionPort || 4545;
            const companionOk = !!remoteServer;
            const companionStatusText = companionOk ? 'Active' : 'Stopped';

            const mcpEnabled = savedSettings?.gateway?.enableMcpDiscovery !== false;
            let mcpDiag: {
              ok: boolean;
              statusText: string;
              serverCount: number;
              hasGarageDoor: boolean;
              servers: any[];
            };
            if (!mcpEnabled) {
              mcpDiag = {
                ok: false,
                statusText: 'Discovery disabled in Settings',
                serverCount: 0,
                hasGarageDoor: false,
                servers: [],
              };
            } else {
              const servers = systemScanner.discoverMcpServers(getWorkspaceRoots());
              const hasGarageDoor = servers.some((s) => s.isCapabilityBroker);
              const statusText = hasGarageDoor
                ? servers.length > 1
                  ? `nah-garage-door + ${servers.length - 1} MCP server(s)`
                  : 'nah-garage-door active'
                : servers.length > 0
                ? `${servers.length} MCP server(s) detected`
                : 'No MCP configs detected';
              mcpDiag = {
                ok: servers.length > 0,
                statusText,
                serverCount: servers.length,
                hasGarageDoor,
                servers,
              };
              if (currentPanel) {
                currentPanel.webview.postMessage({
                  type: 'MCP_SERVERS_UPDATE',
                  payload: { servers },
                });
              }
            }

            const worktreeInfo = systemScanner.countWorktrees(savedSettings?.git?.worktreeRoot || '~/worktrees');

            if (currentPanel) {
              currentPanel.webview.postMessage({
                type: 'DIAGNOSTICS_RESULT',
                payload: {
                  omniRoute: { ok: omniOk, statusText: omniStatusText, latencyMs: omniLatency },
                  companion: { ok: companionOk, statusText: companionStatusText, port: companionPort },
                  mcp: mcpDiag,
                  worktrees: {
                    ok: worktreeInfo.exists,
                    path: worktreeInfo.path,
                    count: worktreeInfo.count,
                  },
                },
              });
            }
            break;
          }
          case 'EXPORT_SESSION': {
            const content = message.payload?.markdown || '# Agento Session Transcript\n\nNo messages recorded yet.\n';
            const doc = await vscode.workspace.openTextDocument({ content, language: 'markdown' });
            await vscode.window.showTextDocument(doc, { preview: false });
            break;
          }
          case 'DUPLICATE_SESSION':
            vscode.window.showInformationMessage(`Session duplicated successfully.`);
            break;
          case 'FIND_IN_SESSION':
            vscode.commands.executeCommand('actions.find');
            break;
          case 'RELOAD_WORKBENCH':
            if (currentPanel) {
              currentPanel.webview.postMessage({ type: 'RESET_LAYOUT' });
            }
            break;
        }
      },
      undefined,
      context.subscriptions
    );

    currentPanel.onDidDispose(
      () => {
        currentPanel = undefined;
      },
      null,
      context.subscriptions
    );
  };

  const agentoOpenCommand = vscode.commands.registerCommand('agento.open', openWorkbench);
  const openWorkbenchCommand = vscode.commands.registerCommand('nah.openWorkbench', openWorkbench);
  const openWorkbenchAlias = vscode.commands.registerCommand('workbench.open', openWorkbench);

  const agentoOpenSettingsCommand = vscode.commands.registerCommand('agento.openSettings', () => {
    openWorkbench();
    if (currentPanel) {
      setTimeout(() => {
        currentPanel?.webview.postMessage({ type: 'OPEN_SETTINGS' });
      }, 400);
    }
  });

  const agentoOpenWalkthroughCommand = vscode.commands.registerCommand('agento.openWalkthrough', () => {
    openWorkbench();
    if (currentPanel) {
      setTimeout(() => {
        currentPanel?.webview.postMessage({ type: 'OPEN_WALKTHROUGH' });
      }, 400);
    }
  });

  const copySessionUrlCommand = vscode.commands.registerCommand('nah.copySessionUrl', async () => {
    if (remoteServer) {
      const url = remoteServer.getCurrentSessionUrl();
      await vscode.env.clipboard.writeText(url);
      vscode.window.showInformationMessage(`Copied Session URL: ${url}`);
    }
  });

  const copyWorkspaceUrlCommand = vscode.commands.registerCommand('nah.copyWorkspaceUrl', async () => {
    if (remoteServer) {
      const url = remoteServer.getWorkspaceUrl();
      await vscode.env.clipboard.writeText(url);
      vscode.window.showInformationMessage(`Copied Workspace URL: ${url}`);
    }
  });

  const resetLayout = async () => {
    await context.workspaceState.update(STATE_STORAGE_KEY, undefined);
    if (currentPanel) {
      currentPanel.webview.postMessage({ type: 'RESET_LAYOUT' });
    }
  };

  const agentoResetLayoutCommand = vscode.commands.registerCommand('agento.resetLayout', resetLayout);
  const resetLayoutCommand = vscode.commands.registerCommand('nah.resetWorkbenchLayout', resetLayout);
  const resetLayoutAlias = vscode.commands.registerCommand('workbench.resetLayout', resetLayout);

  context.subscriptions.push(
    agentoOpenCommand,
    agentoOpenSettingsCommand,
    agentoOpenWalkthroughCommand,
    openWorkbenchCommand,
    openWorkbenchAlias,
    copySessionUrlCommand,
    copyWorkspaceUrlCommand,
    agentoResetLayoutCommand,
    resetLayoutCommand,
    resetLayoutAlias
  );
}

function updateStatusBar(port: number) {
  if (statusBarItem) {
    statusBarItem.text = `$(hubot) Workbench:${port}`;
  }
}

function broadcastRemoteInfo() {
  if (currentPanel && remoteServer) {
    const payload: RemoteShareInfo = {
      port: remoteServer.getPort(),
      shareCode: remoteServer.getShareCode(),
      currentSessionUrl: remoteServer.getCurrentSessionUrl(),
      workspaceUrl: remoteServer.getWorkspaceUrl(),
    };
    currentPanel.webview.postMessage({
      type: 'REMOTE_INFO_UPDATE',
      payload,
    });
  }
}

export function deactivate() {
  if (currentPanel) {
    currentPanel.dispose();
  }
  if (remoteServer) {
    remoteServer.stop();
  }
}

function getWebviewContent(context: vscode.ExtensionContext, webview: vscode.Webview): string {
  const scriptUri = webview.asWebviewUri(
    vscode.Uri.file(path.join(context.extensionPath, 'dist', 'webview.js'))
  );
  const cssUri = webview.asWebviewUri(
    vscode.Uri.file(path.join(context.extensionPath, 'dist', 'webview.css'))
  );

  const nonce = getNonce();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} https: data:; script-src 'nonce-${nonce}'; style-src ${webview.cspSource} 'unsafe-inline'; font-src ${webview.cspSource};">
  <link href="${cssUri}" rel="stylesheet">
  <style>
    :root {
      --agento-canvas-bg: var(--vscode-editor-background, #0d1117);
    }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      width: 100% !important;
      height: 100% !important;
      overflow: hidden !important;
      background-color: var(--agento-canvas-bg) !important;
    }
    #root {
      margin: 0 !important;
      padding: 0 !important;
      width: 100% !important;
      height: 100% !important;
    }
  </style>
  <title>Agento — Agent Workbench</title>
</head>
<body>
  <div id="root"></div>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
}

function getNonce(): string {
  let text = '';
  const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  for (let i = 0; i < 32; i++) {
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  }
  return text;
}
