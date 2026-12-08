import { useState, useEffect, useCallback } from 'react';
import {
  AgentConfig,
  AgentHarnessId,
  CustomHarnessConfig,
  LayoutMode,
  SessionMode,
  TeamConfig,
  WorkbenchState,
  HostToWebviewMessage,
  DiagnosticCheckResult,
  DiscoveredMcpServer,
  ProviderConfig,
  ProviderTestResult,
  ProviderType,
} from '../types/workbench';
import { AgentoSettings, DEFAULT_SETTINGS } from '../types/settings';
import { getVSCodeApi } from './useVSCodeApi';

export const CANONICAL_AGENTS: AgentConfig[] = [
  {
    id: 'agent-architect',
    key: 'architect',
    name: 'Architect',
    runtime: 'api',
    sessionName: 'architect/session#101',
    sessionId: 'ses-architect-101',
    status: 'online',
    viewMode: 'chat',
    selectedModel: 'anthropic/claude-3.5-sonnet',
    permissionsMode: 'Autonomous',
    gitStatus: {
      workspace: 'workspace',
      worktree: 'local',
      branch: 'main',
      modified: 0,
      staged: 0,
      untracked: 0,
      divergence: 0,
    },
    messages: [
      {
        id: 'arch-msg-1',
        sender: 'agent',
        senderName: 'Architect',
        content: 'System Architect ready. Share an architectural goal, API contract, or codebase question — or use @developer / @reviewer to route tasks across agents.',
        timestamp: 'Ready',
      },
    ],
  },
  {
    id: 'agent-developer',
    key: 'developer',
    name: 'Developer',
    runtime: 'api',
    sessionName: 'developer/session#201',
    sessionId: 'ses-developer-201',
    status: 'online',
    viewMode: 'chat',
    selectedModel: 'anthropic/claude-3.5-sonnet',
    permissionsMode: 'Autonomous',
    gitStatus: {
      workspace: 'workspace',
      worktree: 'local',
      branch: 'main',
      modified: 0,
      staged: 0,
      untracked: 0,
      divergence: 0,
    },
    messages: [
      {
        id: 'dev-msg-1',
        sender: 'agent',
        senderName: 'Developer',
        content: 'Lead Developer ready for implementation, refactoring, and debugging.',
        timestamp: 'Ready',
      },
    ],
  },
  {
    id: 'agent-reviewer',
    key: 'reviewer',
    name: 'Reviewer',
    runtime: 'api',
    sessionName: 'reviewer/session#301',
    sessionId: 'ses-reviewer-301',
    status: 'online',
    viewMode: 'chat',
    selectedModel: 'anthropic/claude-3.5-sonnet',
    permissionsMode: 'Supervised',
    gitStatus: {
      workspace: 'workspace',
      worktree: 'local',
      branch: 'main',
      modified: 0,
      staged: 0,
      untracked: 0,
      divergence: 0,
    },
    messages: [
      {
        id: 'rev-msg-1',
        sender: 'agent',
        senderName: 'Reviewer',
        content: 'Code Reviewer & Security Specialist ready to audit diffs, edge cases, and vulnerabilities.',
        timestamp: 'Ready',
      },
    ],
  },
  {
    id: 'agent-researcher',
    key: 'researcher',
    name: 'Researcher',
    runtime: 'api',
    sessionName: 'researcher/session#401',
    sessionId: 'ses-researcher-401',
    status: 'online',
    viewMode: 'chat',
    selectedModel: 'anthropic/claude-3.5-sonnet',
    permissionsMode: 'Supervised',
    gitStatus: {
      workspace: 'workspace',
      worktree: 'local',
      branch: 'main',
      modified: 0,
      staged: 0,
      untracked: 0,
      divergence: 0,
    },
    messages: [
      {
        id: 'res-msg-1',
        sender: 'agent',
        senderName: 'Researcher',
        content: 'Technical Researcher ready for root-cause investigation, API lookups, and trade-off analysis.',
        timestamp: 'Ready',
      },
    ],
  },
  {
    id: 'agent-tester',
    key: 'tester',
    name: 'QA Engineer',
    runtime: 'api',
    sessionName: 'tester/session#501',
    sessionId: 'ses-tester-501',
    status: 'online',
    viewMode: 'chat',
    selectedModel: 'anthropic/claude-3.5-sonnet',
    permissionsMode: 'Supervised',
    gitStatus: {
      workspace: 'workspace',
      worktree: 'local',
      branch: 'main',
      modified: 0,
      staged: 0,
      untracked: 0,
      divergence: 0,
    },
    messages: [
      {
        id: 'test-msg-1',
        sender: 'agent',
        senderName: 'QA Engineer',
        content: 'QA Engineer ready for test plans, unit/integration test generation, and edge-case verification.',
        timestamp: 'Ready',
      },
    ],
  },
  {
    id: 'agent-devops',
    key: 'devops',
    name: 'DevOps',
    runtime: 'api',
    sessionName: 'devops/session#601',
    sessionId: 'ses-devops-601',
    status: 'online',
    viewMode: 'chat',
    selectedModel: 'anthropic/claude-3.5-sonnet',
    permissionsMode: 'Supervised',
    gitStatus: {
      workspace: 'workspace',
      worktree: 'local',
      branch: 'main',
      modified: 0,
      staged: 0,
      untracked: 0,
      divergence: 0,
    },
    messages: [
      {
        id: 'ops-msg-1',
        sender: 'agent',
        senderName: 'DevOps',
        content: 'DevOps Engineer ready for CI/CD workflows, Docker, deployment, and observability.',
        timestamp: 'Ready',
      },
    ],
  },
];

const INITIAL_STATE: WorkbenchState = {
  layoutMode: 'grid',
  sessionMode: 'independent',
  agents: CANONICAL_AGENTS,
  panelSlots: ['architect', 'developer', 'reviewer', 'researcher'],
  panelSizes: [50, 50],
  focusedAgentId: 'agent-architect',
  activeDrawerAgentId: null,
  isOnboarded: false,
  settings: DEFAULT_SETTINGS,
  remoteInfo: {
    port: 4545,
    shareCode: 'AGNT01',
    currentSessionUrl: 'http://127.0.0.1:4545/?session=architect',
    workspaceUrl: 'http://127.0.0.1:4545/',
  },
};

export function useWorkbenchState() {
  const vscode = getVSCodeApi();
  const [state, setState] = useState<WorkbenchState>(INITIAL_STATE);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(false);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [diagnosticResults, setDiagnosticResults] = useState<DiagnosticCheckResult | undefined>(undefined);
  const [availableModels, setAvailableModels] = useState<string[]>([
    'anthropic/claude-3.5-sonnet',
    'anthropic/claude-3.7-sonnet',
    'openai/gpt-4o',
    'openai/o3-mini',
    'google/gemini-2.5-flash',
    'deepseek/deepseek-r1',
  ]);
  const [discoveredAgents, setDiscoveredAgents] = useState<{ key: string; name: string; runtime: string; role: string; detected: boolean }[]>([]);
  const [mcpServers, setMcpServers] = useState<DiscoveredMcpServer[]>([]);
  const [systemScanReport, setSystemScanReport] = useState<any>(null);
  const [workspaceContext, setWorkspaceContext] = useState<{ workspacePath: string; workspaceName: string } | null>(null);
  const [providerConfig, setProviderConfig] = useState<ProviderConfig>({
    type: 'openrouter',
    baseUrl: 'https://openrouter.ai/api/v1',
  });
  const [providerTestResult, setProviderTestResult] = useState<ProviderTestResult | null>(null);
  const [isTestingProvider, setIsTestingProvider] = useState<boolean>(false);
  const [oauthResult, setOauthResult] = useState<{ ok: boolean; provider: ProviderType; message: string; accountLabel?: string } | null>(null);
  const [isOAuthPending, setIsOAuthPending] = useState<boolean>(false);

  const startOAuthLogin = useCallback((provider: 'github-models' | 'openrouter') => {
    setIsOAuthPending(true);
    setOauthResult(null);
    vscode.postMessage({ type: 'START_OAUTH_LOGIN', payload: { provider } });
  }, [vscode]);

  const signOutProvider = useCallback(() => {
    setOauthResult(null);
    vscode.postMessage({ type: 'SIGN_OUT_PROVIDER' });
  }, [vscode]);

  const launchCliLogin = useCallback((cliId: string) => {
    vscode.postMessage({ type: 'LAUNCH_CLI_LOGIN', payload: { cliId } });
  }, [vscode]);

  const closeWorkbench = useCallback(() => {
    vscode.postMessage({ type: 'CLOSE_WORKBENCH' });
  }, [vscode]);

  const testProviderConnection = useCallback((config: ProviderConfig) => {
    setIsTestingProvider(true);
    setProviderTestResult(null);
    vscode.postMessage({
      type: 'TEST_PROVIDER_CONNECTION',
      payload: config,
    });
  }, [vscode]);

  const saveProviderConfig = useCallback((config: ProviderConfig) => {
    setProviderConfig(config);
    vscode.postMessage({
      type: 'SAVE_PROVIDER_CONFIG',
      payload: config,
    });
  }, [vscode]);

  useEffect(() => {
    vscode.postMessage({
      type: 'SAVE_STATE',
      payload: state,
    });
  }, [state, vscode]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent<HostToWebviewMessage>) => {
      const msg = event.data;
      if (!msg) return;

      switch (msg.type) {
        case 'RESTORE_STATE':
          if (msg.payload) {
            const restoredOnboarded = msg.payload.isOnboarded === true;
            setShowOnboarding(!restoredOnboarded);
            const payload = msg.payload;

            // Detect stale legacy state (placeholder names or legacy internal agents)
            const isStale =
              !payload.agents ||
              payload.agents.length === 0 ||
              payload.agents.some(
                (a) =>
                  a.name === 'Agent Name' ||
                  a.key === 'uno' ||
                  a.key === 'omo' ||
                  (a.sessionName && a.sessionName.includes('Extra Long Name'))
              );

            if (isStale) {
              console.log('[Agento] Initializing clean engineering roster.');
              const freshState: WorkbenchState = {
                ...INITIAL_STATE,
                settings: payload.settings ? { ...DEFAULT_SETTINGS, ...payload.settings } : DEFAULT_SETTINGS,
                isOnboarded: restoredOnboarded,
              };
              setState(freshState);
              vscode.postMessage({
                type: 'SAVE_STATE',
                payload: freshState,
              });
            } else {
              const sanitizedAgents = (payload.agents || []).map((a: any) => ({
                ...a,
                permissionsMode: !a.permissionsMode || a.permissionsMode === 'Selector Label' ? 'Autonomous' : a.permissionsMode,
              }));

              const migratedSettings: AgentoSettings | undefined = payload.settings
                ? {
                    ...DEFAULT_SETTINGS,
                    ...payload.settings,
                    gateway: {
                      ...DEFAULT_SETTINGS.gateway,
                      ...(payload.settings.gateway || {}),
                      enableMcpDiscovery:
                        payload.settings.gateway?.enableMcpDiscovery ??
                        (payload.settings.gateway as any)?.enableNahBridge ??
                        true,
                    },
                  }
                : undefined;

              setState((prev) => ({
                ...prev,
                ...payload,
                isOnboarded: restoredOnboarded,
                settings: migratedSettings || prev.settings,
                agents: sanitizedAgents,
                panelSlots: payload.panelSlots && payload.panelSlots.length > 0 ? payload.panelSlots : prev.panelSlots,
              }));
            }
          }
          break;
        case 'AVAILABLE_MODELS_UPDATE':
          if (msg.payload) {
            const combos = msg.payload.combos || [];
            const frontier = msg.payload.models || [];
            const merged = Array.from(new Set([...combos, ...frontier]));
            if (merged.length > 0) {
              setAvailableModels(merged);
              setState((prev) => ({
                ...prev,
                agents: prev.agents.map((a) =>
                  merged.includes(a.selectedModel) ? a : { ...a, selectedModel: merged[0] }
                ),
              }));
            }
          }
          break;
        case 'SYSTEM_SCAN_RESULT':
          if (msg.payload) {
            setSystemScanReport(msg.payload);
          }
          break;
        case 'WORKSPACE_CONTEXT_UPDATE':
          if (msg.payload) {
            setWorkspaceContext({
              workspacePath: msg.payload.workspacePath,
              workspaceName: msg.payload.workspaceName,
            });
            setState((prev) => ({
              ...prev,
              agents: prev.agents.map((a) => ({
                ...a,
                gitStatus: msg.payload.gitStatus,
              })),
            }));
          }
          break;
        case 'AVAILABLE_AGENTS_UPDATE':
          if (msg.payload?.agents) {
            setDiscoveredAgents(msg.payload.agents);
            setState((prev) => ({
              ...prev,
              agents: prev.agents.map((a) => {
                const found = msg.payload.agents.find((d) => d.key === a.key);
                return found ? { ...a, runtime: found.runtime } : a;
              }),
            }));
          }
          break;
        case 'AGENT_MESSAGE_RECEIVED':
          if (msg.payload) {
            const { agentId, message } = msg.payload;
            setState((prev) => ({
              ...prev,
              agents: prev.agents.map((a) => {
                if (a.id !== agentId && a.key !== agentId) return a;
                return {
                  ...a,
                  status: 'online',
                  messages: [...a.messages, message],
                };
              }),
            }));
          }
          break;
        case 'SETTINGS_UPDATED':
          if (msg.payload) {
            setState((prev) => ({
              ...prev,
              settings: msg.payload,
            }));
          }
          break;
        case 'DIAGNOSTICS_RESULT':
          setDiagnosticResults(msg.payload);
          break;
        case 'MCP_SERVERS_UPDATE':
          if (msg.payload?.servers) {
            setMcpServers(msg.payload.servers);
          }
          break;
        case 'AGENT_STATUS_UPDATE':
          if (msg.payload) {
            const { agentId, status } = msg.payload;
            setState((prev) => ({
              ...prev,
              agents: prev.agents.map((a) =>
                a.id === agentId || a.key === agentId ? { ...a, status } : a
              ),
            }));
          }
          break;
        case 'OPEN_SETTINGS':
          setShowSettings(true);
          break;
        case 'OPEN_WALKTHROUGH':
          setShowOnboarding(true);
          break;
        case 'REMOTE_INFO_UPDATE':
          setState((prev) => ({
            ...prev,
            remoteInfo: msg.payload,
          }));
          break;
        case 'PROVIDER_TEST_RESULT':
          setIsTestingProvider(false);
          setProviderTestResult(msg.payload);
          break;
        case 'PROVIDER_CONFIG_UPDATE':
          if (msg.payload) {
            setProviderConfig((prev) => ({ ...prev, ...msg.payload }));
          }
          break;
        case 'OAUTH_RESULT':
          setIsOAuthPending(false);
          setOauthResult(msg.payload);
          break;
        case 'RESET_LAYOUT':
          resetLayout();
          break;
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [vscode]);

  const updateSettings = useCallback((newSettings: AgentoSettings) => {
    setState((prev) => ({
      ...prev,
      settings: newSettings,
    }));
    vscode.postMessage({
      type: 'SAVE_SETTINGS',
      payload: newSettings,
    });
  }, [vscode]);

  const resetSettings = useCallback(() => {
    setState((prev) => ({
      ...prev,
      settings: DEFAULT_SETTINGS,
    }));
    vscode.postMessage({
      type: 'RESET_SETTINGS',
    });
  }, [vscode]);

  const runDiagnostics = useCallback(() => {
    vscode.postMessage({
      type: 'CHECK_DIAGNOSTICS',
    });
  }, [vscode]);

  const refreshMcpServers = useCallback(() => {
    vscode.postMessage({
      type: 'REFRESH_MCP_SERVERS',
    });
  }, [vscode]);

  const setLayoutMode = useCallback((mode: LayoutMode) => {
    setState((prev) => ({ ...prev, layoutMode: mode }));
  }, []);

  const setSessionMode = useCallback((mode: SessionMode, teamConfig?: TeamConfig, slots?: string[]) => {
    setState((prev) => {
      const nextSlots = slots && slots.length > 0
        ? slots
        : mode === 'team' && teamConfig?.agentIds
        ? teamConfig.agentIds.map((id) => prev.agents.find((a) => a.id === id)?.key || id)
        : prev.panelSlots;
      const newState: WorkbenchState = {
        ...prev,
        sessionMode: mode,
        teamConfig,
        panelSlots: nextSlots,
      };
      vscode.postMessage({ type: 'SAVE_STATE', payload: newState });
      return newState;
    });
    vscode.postMessage({
      type: 'SET_SESSION_MODE',
      payload: { mode, teamConfig },
    });
  }, [vscode]);

  const switchAgentSlot = useCallback((slotIndex: number, newAgentKey: string) => {
    setState((prev) => {
      const newSlots = [...prev.panelSlots];
      newSlots[slotIndex] = newAgentKey;
      const newState = { ...prev, panelSlots: newSlots };
      vscode.postMessage({ type: 'SAVE_STATE', payload: newState });
      return newState;
    });
  }, [vscode]);

  const addAgentSlot = useCallback((agentKey: string) => {
    setState((prev) => {
      if (prev.panelSlots.includes(agentKey)) {
        return prev;
      }
      const newState = {
        ...prev,
        panelSlots: [...prev.panelSlots, agentKey],
      };
      vscode.postMessage({ type: 'SAVE_STATE', payload: newState });
      return newState;
    });
  }, [vscode]);

  const closeSlotIndex = useCallback((slotIndex: number) => {
    setState((prev) => {
      const newSlots = [...prev.panelSlots];
      newSlots.splice(slotIndex, 1);
      const newState = {
        ...prev,
        panelSlots: newSlots,
      };
      vscode.postMessage({ type: 'SAVE_STATE', payload: newState });
      return newState;
    });
  }, [vscode]);

  const closeAgentPanel = useCallback((agentIdOrKey: string) => {
    setState((prev) => {
      const target = agentIdOrKey.replace('agent-', '');
      const newSlots = prev.panelSlots.filter((s) => s !== target && s !== agentIdOrKey);
      const newState = {
        ...prev,
        panelSlots: newSlots,
      };
      vscode.postMessage({ type: 'SAVE_STATE', payload: newState });
      return newState;
    });
    vscode.postMessage({ type: 'CLOSE_AGENT_PANEL', payload: { agentId: agentIdOrKey } });
  }, [vscode]);

  const reorderSlots = useCallback((sourceIndex: number, targetIndex: number) => {
    setState((prev) => {
      if (sourceIndex === targetIndex || sourceIndex < 0 || targetIndex < 0) return prev;
      if (sourceIndex >= prev.panelSlots.length || targetIndex >= prev.panelSlots.length) return prev;
      const newSlots = [...prev.panelSlots];
      const [moved] = newSlots.splice(sourceIndex, 1);
      newSlots.splice(targetIndex, 0, moved);
      const newState = {
        ...prev,
        panelSlots: newSlots,
      };
      vscode.postMessage({ type: 'SAVE_STATE', payload: newState });
      return newState;
    });
    vscode.postMessage({ type: 'REORDER_SLOTS', payload: { sourceIndex, targetIndex } });
  }, [vscode]);

  const setPanelSizes = useCallback((sizes: number[]) => {
    setState((prev) => ({
      ...prev,
      panelSizes: sizes,
    }));
  }, []);

  const setAgentModel = useCallback((agentId: string, model: string) => {
    setState((prev) => {
      const newState = {
        ...prev,
        agents: prev.agents.map((a) => (a.id === agentId ? { ...a, selectedModel: model } : a)),
      };
      vscode.postMessage({ type: 'SAVE_STATE', payload: newState });
      return newState;
    });
  }, [vscode]);

  const setAgentPermissions = useCallback((agentId: string, mode: string) => {
    setState((prev) => {
      const sanitizedMode = mode === 'Selector Label' ? 'Autonomous' : mode;
      const newState = {
        ...prev,
        agents: prev.agents.map((a) => (a.id === agentId ? { ...a, permissionsMode: sanitizedMode } : a)),
      };
      vscode.postMessage({ type: 'SAVE_STATE', payload: newState });
      return newState;
    });
  }, [vscode]);

  const setAgentHarness = useCallback((agentId: string, harness: AgentHarnessId) => {
    setState((prev) => {
      const newState = {
        ...prev,
        agents: prev.agents.map((a) =>
          a.id === agentId || a.key === agentId
            ? { ...a, harness, runtime: harness }
            : a
        ),
      };
      vscode.postMessage({ type: 'SAVE_STATE', payload: newState });
      return newState;
    });
  }, [vscode]);

  const addCustomHarness = useCallback((harness: CustomHarnessConfig) => {
    setState((prev) => {
      const existing = prev.customHarnesses || [];
      const next = [...existing.filter((h) => h.id !== harness.id), harness];
      const newState = { ...prev, customHarnesses: next };
      vscode.postMessage({ type: 'SAVE_STATE', payload: newState });
      return newState;
    });
  }, [vscode]);

  const removeCustomHarness = useCallback((id: string) => {
    setState((prev) => {
      const next = (prev.customHarnesses || []).filter((h) => h.id !== id);
      const newState = { ...prev, customHarnesses: next };
      vscode.postMessage({ type: 'SAVE_STATE', payload: newState });
      return newState;
    });
  }, [vscode]);

  const addCustomAgent = useCallback((name: string, role: string, harness: AgentHarnessId) => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `agent-${Date.now()}`;
    const uniqueKey = `${slug}-${Date.now().toString(36).slice(-3)}`;
    setState((prev) => {
      const newAgent: AgentConfig = {
        id: `agent-${uniqueKey}`,
        key: uniqueKey,
        name: cleanName,
        runtime: harness || 'api',
        harness: harness || 'api',
        sessionName: `${uniqueKey}/session#1`,
        sessionId: `ses-${uniqueKey}-1`,
        status: 'online',
        viewMode: 'chat',
        selectedModel: prev.agents[0]?.selectedModel || 'anthropic/claude-3.5-sonnet',
        permissionsMode: 'Autonomous',
        gitStatus: prev.agents[0]?.gitStatus || {
          workspace: 'workspace',
          worktree: 'local',
          branch: 'main',
          modified: 0,
          staged: 0,
          untracked: 0,
          divergence: 0,
        },
        messages: [
          {
            id: `${uniqueKey}-msg-1`,
            sender: 'agent',
            senderName: cleanName,
            content: `${cleanName} (${role || 'Custom Agent'}) ready on harness [${harness || 'api'}].`,
            timestamp: 'Ready',
          },
        ],
      };
      const newState = {
        ...prev,
        agents: [...prev.agents, newAgent],
        panelSlots: [...prev.panelSlots, uniqueKey],
      };
      vscode.postMessage({ type: 'SAVE_STATE', payload: newState });
      return newState;
    });
  }, [vscode]);

  const sendMessageToAgent = useCallback((agentId: string, text: string, attachments?: any[]) => {
    if (!text.trim()) return;

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const mentionMatch = text.trim().match(/^@([a-zA-Z0-9_-]+)\s+([\s\S]+)$/);

    let targetAgentId = agentId;
    let targetModel: string | undefined;
    let targetHarness: AgentHarnessId | undefined;
    let targetCustomHarness: CustomHarnessConfig | undefined;
    let dispatchText = text;
    let routedFromKey: string | undefined;
    let historyPayload: { role: 'user' | 'assistant'; content: string }[] = [];

    const buildHistory = (msgs: AgentConfig['messages']) =>
      msgs
        .filter((m) => m.sender === 'user' || m.sender === 'agent')
        .filter((m) => !m.id.endsWith('-msg-1'))
        .slice(-20)
        .map((m) => ({
          role: (m.sender === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
          content: m.content,
        }));

    setState((prev) => {
      const sourceAgent = prev.agents.find((a) => a.id === agentId || a.key === agentId);
      let mentionedAgent = mentionMatch
        ? prev.agents.find(
            (a) =>
              a.key.toLowerCase() === mentionMatch[1].toLowerCase() ||
              a.name.toLowerCase() === mentionMatch[1].toLowerCase()
          )
        : undefined;

      if (mentionedAgent && sourceAgent && mentionedAgent.id !== sourceAgent.id) {
        targetAgentId = mentionedAgent.id;
        targetModel = mentionedAgent.selectedModel;
        targetHarness = mentionedAgent.harness;
        targetCustomHarness = (prev.customHarnesses || []).find((h) => h.id === targetHarness);
        dispatchText = mentionMatch![2].trim();
        routedFromKey = sourceAgent.key;
        historyPayload = buildHistory(mentionedAgent.messages);

        const sourceUserMsg = {
          id: `usr-${Date.now()}`,
          sender: 'user' as const,
          content: text,
          timestamp: nowTime,
        };
        const routeNoticeMsg = {
          id: `sys-${Date.now() + 1}`,
          sender: 'system' as const,
          senderName: 'Router',
          content: `Routed to @${mentionedAgent.name}: ${dispatchText}`,
          timestamp: nowTime,
        };
        const targetInboundMsg = {
          id: `usr-route-${Date.now() + 2}`,
          sender: 'user' as const,
          senderName: `@${sourceAgent.name}`,
          content: `[From @${sourceAgent.name}] ${dispatchText}`,
          timestamp: nowTime,
        };

        return {
          ...prev,
          agents: prev.agents.map((a) => {
            if (a.id === sourceAgent.id) {
              return { ...a, messages: [...a.messages, sourceUserMsg, routeNoticeMsg] };
            }
            if (a.id === mentionedAgent!.id) {
              return { ...a, status: 'thinking', messages: [...a.messages, targetInboundMsg] };
            }
            return a;
          }),
        };
      }

      targetModel = sourceAgent?.selectedModel;
      targetHarness = sourceAgent?.harness;
      targetCustomHarness = (prev.customHarnesses || []).find((h) => h.id === targetHarness);
      historyPayload = sourceAgent ? buildHistory(sourceAgent.messages) : [];
      const userMsg = {
        id: `usr-${Date.now()}`,
        sender: 'user' as const,
        content: text,
        timestamp: nowTime,
      };
      return {
        ...prev,
        agents: prev.agents.map((a) => {
          if (a.id !== agentId && a.key !== agentId) return a;
          return {
            ...a,
            status: 'thinking',
            messages: [...a.messages, userMsg],
          };
        }),
      };
    });

    vscode.postMessage({
      type: 'SEND_AGENT_MESSAGE',
      payload: {
        agentId: targetAgentId,
        text: dispatchText,
        model: targetModel,
        harness: targetHarness,
        customHarness: targetCustomHarness,
        attachments,
        routedFrom: routedFromKey,
        history: historyPayload,
      },
    });
  }, [vscode]);

  const broadcastToTeam = useCallback((text: string) => {
    if (!text.trim()) return;
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    let targetIds: string[] = [];

    setState((prev) => {
      const configuredIds = prev.teamConfig?.agentIds?.length
        ? prev.teamConfig.agentIds
        : prev.panelSlots;
      targetIds = prev.agents
        .filter((a) => configuredIds.includes(a.id) || configuredIds.includes(a.key))
        .map((a) => a.id);

      const userMsg = {
        id: `bcast-usr-${Date.now()}`,
        sender: 'user' as const,
        content: `[Team Broadcast] ${text}`,
        timestamp: nowTime,
      };

      return {
        ...prev,
        agents: prev.agents.map((a) => {
          if (!targetIds.includes(a.id)) return a;
          return {
            ...a,
            status: 'thinking',
            messages: [...a.messages, userMsg],
          };
        }),
      };
    });

    vscode.postMessage({
      type: 'BROADCAST_MESSAGE',
      payload: { text, targetAgentIds: targetIds },
    });
  }, [vscode]);

  const forkSession = useCallback((agentIdOrKey: string) => {
    setState((prev) => {
      const target = agentIdOrKey.replace('agent-', '');
      const updatedAgents = prev.agents.map((a) => {
        if (a.id !== agentIdOrKey && a.key !== target && a.key !== agentIdOrKey) return a;
        const forkNum = Math.floor(100 + Math.random() * 900);
        const oldName = a.sessionName;
        return {
          ...a,
          sessionId: `ses-${a.key}-fork-${Date.now().toString(36)}`,
          sessionName: `${a.key}/fork#${forkNum}`,
          messages: [
            ...a.messages,
            {
              id: `fork-${Date.now()}`,
              sender: 'system' as const,
              senderName: 'Session',
              content: `Forked from ${oldName}. Full conversation context preserved.`,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          ],
        };
      });
      const newState = { ...prev, agents: updatedAgents };
      vscode.postMessage({ type: 'SAVE_STATE', payload: newState });
      return newState;
    });
    vscode.postMessage({ type: 'FORK_SESSION', payload: { agentId: agentIdOrKey } });
  }, [vscode]);

  const deleteMessage = useCallback((agentId: string, messageId: string) => {
    setState((prev) => {
      const updatedAgents = prev.agents.map((a) => {
        if (a.id !== agentId && a.key !== agentId) return a;
        return {
          ...a,
          messages: a.messages.filter((m) => m.id !== messageId),
        };
      });
      const newState = { ...prev, agents: updatedAgents };
      vscode.postMessage({ type: 'SAVE_STATE', payload: newState });
      return newState;
    });
  }, [vscode]);

  const retryMessage = useCallback((agentId: string, messageId: string) => {
    const agent = state.agents.find((a) => a.id === agentId || a.key === agentId);
    const msg = agent?.messages.find((m) => m.id === messageId);
    if (msg && msg.content) {
      sendMessageToAgent(agentId, msg.content);
    }
  }, [state.agents, sendMessageToAgent]);

  const newSession = useCallback((agentIdOrKey: string) => {
    setState((prev) => {
      const target = agentIdOrKey.replace('agent-', '');
      const updatedAgents = prev.agents.map((a) => {
        if (a.id !== agentIdOrKey && a.key !== target && a.key !== agentIdOrKey) return a;
        const sessionNum = Math.floor(100 + Math.random() * 900);
        const newSessionId = `ses-${a.key}-${Date.now().toString(36)}`;
        return {
          ...a,
          sessionId: newSessionId,
          sessionName: `${a.key}/session#${sessionNum}`,
          status: 'online' as const,
          messages: [
            {
              id: `msg-${Date.now()}`,
              sender: 'agent' as const,
              senderName: a.name,
              content: `Fresh session initialized for ${a.name} (${a.runtime}). Ready for instructions.`,
              tokens: 95,
              latencyMs: 210,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
          ],
        };
      });
      const newState = { ...prev, agents: updatedAgents };
      vscode.postMessage({ type: 'SAVE_STATE', payload: newState });
      return newState;
    });
    vscode.postMessage({ type: 'NEW_SESSION', payload: { agentId: agentIdOrKey } });
  }, [vscode]);

  const duplicateSession = useCallback((agentIdOrKey?: string) => {
    if (!agentIdOrKey) return;
    setState((prev) => {
      const target = agentIdOrKey.replace('agent-', '');
      const agent = prev.agents.find((a) => a.id === agentIdOrKey || a.key === target || a.key === agentIdOrKey);
      if (!agent) return prev;
      const copyNum = Math.floor(100 + Math.random() * 900);
      const cloned = {
        ...agent,
        sessionName: `${agent.sessionName}-copy#${copyNum}`,
        sessionId: `ses-${agent.key}-${Date.now().toString(36)}`,
      };
      const updated = prev.agents.map((a) => (a.id === agent.id ? cloned : a));
      const newState = { ...prev, agents: updated };
      vscode.postMessage({ type: 'SAVE_STATE', payload: newState });
      return newState;
    });
    vscode.postMessage({ type: 'DUPLICATE_SESSION', payload: { agentId: agentIdOrKey } });
  }, [vscode]);

  const resetToFreshSessions = useCallback(() => {
    setState((prev) => {
      const newState: WorkbenchState = {
        ...prev,
        agents: CANONICAL_AGENTS,
        panelSlots: ['architect', 'developer', 'reviewer', 'researcher'],
      };
      vscode.postMessage({ type: 'SAVE_STATE', payload: newState });
      return newState;
    });
  }, [vscode]);

  const exportSession = useCallback((agentId?: string) => {
    const targets = agentId
      ? state.agents.filter((a) => a.id === agentId || a.key === agentId)
      : state.agents.filter((a) => state.panelSlots.includes(a.key));
    const markdown = targets
      .map((a) => {
        const header = `# ${a.name} (${a.sessionName})\nModel: \`${a.selectedModel}\`\n`;
        const body = a.messages
          .map((m) => `### ${m.sender === 'user' ? 'User' : m.senderName || a.name} (${m.timestamp})\n\n${m.content}\n`)
          .join('\n---\n\n');
        return `${header}\n${body}`;
      })
      .join('\n\n========================================\n\n');
    vscode.postMessage({ type: 'EXPORT_SESSION', payload: { agentId, markdown } });
  }, [state.agents, state.panelSlots, vscode]);

  const findInSession = useCallback((agentId?: string) => {
    vscode.postMessage({ type: 'FIND_IN_SESSION', payload: { agentId } });
  }, [vscode]);

  const copyRemoteUrl = useCallback((target: 'session' | 'workspace' | 'shareCode', agentId?: string) => {
    const info = state.remoteInfo;
    let textToCopy = '';
    if (target === 'session') {
      textToCopy = info?.currentSessionUrl || `http://127.0.0.1:4545/?session=${agentId || 'architect'}`;
    } else if (target === 'workspace') {
      textToCopy = info?.workspaceUrl || 'http://127.0.0.1:4545/';
    } else {
      textToCopy = info?.shareCode || 'AGNT01';
    }

    if (navigator.clipboard) {
      navigator.clipboard.writeText(textToCopy);
    }
    vscode.postMessage({ type: 'COPY_REMOTE_URL', payload: { target, agentId } });
  }, [state.remoteInfo, vscode]);

  const completeOnboarding = useCallback((mode: SessionMode, selectedSlots: string[], harnessMap?: Record<string, AgentHarnessId>) => {
    setState((prev) => {
      const updatedAgents = harnessMap
        ? prev.agents.map((a) => {
            const h = harnessMap[a.key];
            return h ? { ...a, harness: h, runtime: h } : a;
          })
        : prev.agents;
      const newState: WorkbenchState = {
        ...prev,
        isOnboarded: true,
        sessionMode: mode,
        agents: updatedAgents,
        panelSlots: selectedSlots.length > 0 ? selectedSlots : prev.panelSlots,
      };
      vscode.postMessage({
        type: 'SAVE_STATE',
        payload: newState,
      });
      return newState;
    });
    setShowOnboarding(false);
  }, [vscode]);

  const reloadWorkbench = useCallback(() => {
    vscode.postMessage({ type: 'RELOAD_WORKBENCH' });
  }, [vscode]);

  const resetLayout = useCallback(() => {
    setState(INITIAL_STATE);
    setShowOnboarding(false);
  }, []);

  return {
    state,
    showOnboarding,
    setShowOnboarding,
    showSettings,
    setShowSettings,
    settings: state.settings || DEFAULT_SETTINGS,
    updateSettings,
    resetSettings,
    diagnosticResults,
    runDiagnostics,
    mcpServers,
    refreshMcpServers,
    systemScanReport,
    workspaceContext,
    broadcastToTeam,
    deleteMessage,
    retryMessage,
    completeOnboarding,
    setLayoutMode,
    setSessionMode,
    switchAgentSlot,
    addAgentSlot,
    closeSlotIndex,
    closeAgentPanel,
    reorderSlots,
    setPanelSizes,
    setAgentModel,
    setAgentPermissions,
    setAgentHarness,
    customHarnesses: state.customHarnesses || [],
    addCustomHarness,
    removeCustomHarness,
    addCustomAgent,
    sendMessageToAgent,
    forkSession,
    newSession,
    exportSession,
    duplicateSession,
    findInSession,
    copyRemoteUrl,
    reloadWorkbench,
    resetLayout,
    resetToFreshSessions,
    availableModels,
    discoveredAgents,
    providerConfig,
    providerTestResult,
    isTestingProvider,
    testProviderConnection,
    saveProviderConfig,
    oauthResult,
    isOAuthPending,
    startOAuthLogin,
    signOutProvider,
    launchCliLogin,
    closeWorkbench,
  };
}
