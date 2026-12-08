export type LayoutMode = 'grid' | 'vertical' | 'horizontal' | 'split-3' | 'focus';

export type SessionMode = 'independent' | 'team';

export type AgentStatus = 'online' | 'thinking' | 'idle' | 'error' | 'offline';

export type AgentViewMode = 'chat' | 'terminal' | 'nahchat';

export interface GitStatusInfo {
  workspace: string;
  worktree: string;
  branch: string;
  modified: number;
  staged: number;
  untracked: number;
  divergence: number;
}

export interface ToolCallBadge {
  name: string;
  status: 'running' | 'done' | 'error';
  summary: string;
}

export interface AgentChatMessage {
  id: string;
  sender: 'user' | 'agent' | 'system';
  senderName?: string;
  content: string;
  thinking?: string;
  toolCalls?: ToolCallBadge[];
  tokens?: number;
  latencyMs?: number;
  timestamp: string;
}

export interface AgentProjectSession {
  id: string;
  name: string;
  updatedAt: string;
}

export interface AgentProject {
  id: string;
  name: string;
  sessions: AgentProjectSession[];
  totalSessions: number;
}

export type AgentHarnessId =
  | 'api'
  | 'claude'
  | 'codex'
  | 'gemini-cli'
  | 'cursor-agent'
  | 'opencode'
  | 'hermes'
  | 'openclaw'
  | 'antigravity'
  | 'cline'
  | 'aider'
  | 'ollama'
  | string;

export interface CustomHarnessConfig {
  id: string;
  name: string;
  kind: 'cli' | 'http';
  command?: string;
  argsTemplate?: string;
  baseUrl?: string;
  model?: string;
  apiKey?: string;
}

export interface AgentConfig {
  id: string;
  key: string;
  name: string;
  runtime: string;
  harness?: AgentHarnessId;
  sessionName: string;
  sessionId: string;
  status: AgentStatus;
  viewMode: AgentViewMode;
  selectedModel: string;
  permissionsMode: string;
  gitStatus: GitStatusInfo;
  messages: AgentChatMessage[];
  projects?: AgentProject[];
  scheduledTasks?: { id: string; name: string; cron: string; active: boolean }[];
}

export interface TeamConfig {
  leadId: string;
  agentIds: string[];
  projectFolder: string;
}

export interface RemoteShareInfo {
  currentSessionUrl: string;
  workspaceUrl: string;
  shareCode: string;
  port: number;
}

import { AgentoSettings } from './settings';

export interface WorkbenchState {
  layoutMode: LayoutMode;
  sessionMode: SessionMode;
  teamConfig?: TeamConfig;
  agents: AgentConfig[];
  panelSlots: string[];
  panelSizes: number[];
  focusedAgentId: string | null;
  activeDrawerAgentId: string | null; // which agent's drawer is open
  remoteInfo?: RemoteShareInfo;
  isOnboarded?: boolean;
  settings?: AgentoSettings;
  customHarnesses?: CustomHarnessConfig[];
}

export type WebviewToHostMessage =
  | { type: 'SAVE_STATE'; payload: WorkbenchState }
  | { type: 'SAVE_SETTINGS'; payload: AgentoSettings }
  | { type: 'RESET_SETTINGS' }
  | { type: 'CHECK_DIAGNOSTICS' }
  | { type: 'REFRESH_MCP_SERVERS' }
  | { type: 'LOG'; payload: { level: 'info' | 'warn' | 'error'; message: string } }
  | { type: 'SEND_AGENT_MESSAGE'; payload: { agentId: string; text: string; model?: string; harness?: AgentHarnessId; customHarness?: CustomHarnessConfig; attachments?: any[]; routedFrom?: string; history?: { role: 'user' | 'assistant'; content: string }[] } }
  | { type: 'BROADCAST_MESSAGE'; payload: { text: string; targetAgentIds: string[] } }
  | { type: 'FORK_SESSION'; payload: { agentId: string } }
  | { type: 'NEW_SESSION'; payload: { agentId: string } }
  | { type: 'SWITCH_AGENT_SLOT'; payload: { slotIndex: number; newAgentKey: string } }
  | { type: 'REORDER_SLOTS'; payload: { sourceIndex: number; targetIndex: number } }
  | { type: 'OPEN_NATIVE_APP'; payload: { agentId: string } }
  | { type: 'EXECUTE_COMMAND'; payload: { command: string } }
  | { type: 'SET_SESSION_MODE'; payload: { mode: SessionMode; teamConfig?: TeamConfig } }
  | { type: 'EXPORT_SESSION'; payload: { agentId?: string; markdown?: string } }
  | { type: 'DUPLICATE_SESSION'; payload: { agentId?: string } }
  | { type: 'FIND_IN_SESSION'; payload: { agentId?: string } }
  | { type: 'CLOSE_AGENT_PANEL'; payload: { agentId: string } }
  | { type: 'COPY_REMOTE_URL'; payload: { target: 'session' | 'workspace' | 'shareCode'; agentId?: string } }
  | { type: 'TEST_PROVIDER_CONNECTION'; payload: ProviderConfig }
  | { type: 'SAVE_PROVIDER_CONFIG'; payload: ProviderConfig }
  | { type: 'START_OAUTH_LOGIN'; payload: { provider: 'github-models' | 'openrouter' } }
  | { type: 'SIGN_OUT_PROVIDER' }
  | { type: 'LAUNCH_CLI_LOGIN'; payload: { cliId: string } }
  | { type: 'CLOSE_WORKBENCH' }
  | { type: 'RELOAD_WORKBENCH' };

export type ProviderType =
  | 'github-models'
  | 'omniroute'
  | 'openrouter'
  | 'openai'
  | 'anthropic'
  | 'gemini'
  | 'ollama'
  | 'lmstudio'
  | 'custom';

export interface ProviderConfig {
  type: ProviderType;
  baseUrl?: string;
  apiKey?: string;
  defaultModel?: string;
  authMethod?: 'oauth' | 'apikey' | 'local' | 'cli';
  accountLabel?: string;
}

export interface ProviderTestResult {
  ok: boolean;
  message: string;
  latencyMs: number;
  models?: string[];
}

export interface DiscoveredMcpServer {
  name: string;
  source: string;
  transport: 'stdio' | 'sse' | 'http' | 'unknown';
  commandOrUrl?: string;
  description?: string;
  isCapabilityBroker?: boolean;
  enabled: boolean;
}

export interface DiagnosticCheckResult {
  omniRoute: { ok: boolean; statusText: string; latencyMs?: number };
  companion: { ok: boolean; statusText: string; port: number };
  mcp: {
    ok: boolean;
    statusText: string;
    serverCount: number;
    hasGarageDoor: boolean;
    servers: DiscoveredMcpServer[];
  };
  worktrees: { ok: boolean; path: string; count: number };
}

export type HostToWebviewMessage =
  | { type: 'RESTORE_STATE'; payload: Partial<WorkbenchState> }
  | { type: 'SETTINGS_UPDATED'; payload: AgentoSettings }
  | { type: 'DIAGNOSTICS_RESULT'; payload: DiagnosticCheckResult }
  | { type: 'MCP_SERVERS_UPDATE'; payload: { servers: DiscoveredMcpServer[] } }
  | { type: 'WORKSPACE_CONTEXT_UPDATE'; payload: { workspacePath: string; workspaceName: string; gitStatus: GitStatusInfo } }
  | { type: 'OPEN_SETTINGS' }
  | { type: 'OPEN_WALKTHROUGH' }
  | { type: 'AGENT_STATUS_UPDATE'; payload: { agentId: string; status: AgentStatus } }
  | { type: 'AGENT_MESSAGE_RECEIVED'; payload: { agentId: string; message: AgentChatMessage } }
  | { type: 'AVAILABLE_MODELS_UPDATE'; payload: { models: string[]; combos: string[] } }
  | { type: 'AVAILABLE_AGENTS_UPDATE'; payload: { agents: { key: string; name: string; runtime: string; role: string; detected: boolean; defaultModel: string }[] } }
  | { type: 'PROVIDER_TEST_RESULT'; payload: ProviderTestResult }
  | { type: 'PROVIDER_CONFIG_UPDATE'; payload: ProviderConfig }
  | { type: 'OAUTH_RESULT'; payload: { ok: boolean; provider: ProviderType; message: string; accountLabel?: string } }
  | { type: 'SYSTEM_SCAN_RESULT'; payload: any }
  | { type: 'RESET_LAYOUT' }
  | { type: 'REMOTE_INFO_UPDATE'; payload: RemoteShareInfo };

