import React, { useState, useMemo } from 'react';
import {
  Settings,
  Sliders,
  Bot,
  Users,
  Radio,
  GitBranch,
  Shield,
  Activity,
  Check,
  X,
  RefreshCw,
  Download,
  Upload,
  RotateCcw,
  Search,
  ExternalLink,
  Cpu,
  Terminal,
  Server,
  Zap,
  Lock,
  Eye,
  EyeOff,
  Key,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { AgentoSettings, DEFAULT_SETTINGS } from '../types/settings';
import { AgentConfig, AgentHarnessId, CustomHarnessConfig, DiagnosticCheckResult, LayoutMode, SessionMode, ProviderConfig, ProviderTestResult, ProviderType } from '../types/workbench';
import { AgentoLogo } from './AgentoLogo';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentSettings: AgentoSettings;
  onSaveSettings: (newSettings: AgentoSettings) => void;
  onResetSettings: () => void;
  availableAgents: AgentConfig[];
  systemScanReport?: { clis?: { id: string; name: string; executable: string; installed: boolean; path?: string; supportsOAuth?: boolean; authNote?: string; installHint?: string }[] } | null;
  diagnosticResults?: DiagnosticCheckResult;
  onRunDiagnostics?: () => void;
  providerConfig?: ProviderConfig;
  providerTestResult?: ProviderTestResult | null;
  isTestingProvider?: boolean;
  oauthResult?: { ok: boolean; provider: ProviderType; message: string; accountLabel?: string } | null;
  isOAuthPending?: boolean;
  onStartOAuth?: (provider: 'github-models' | 'openrouter') => void;
  onSignOutProvider?: () => void;
  onLaunchCliLogin?: (cliId: string) => void;
  onSetAgentHarness?: (agentId: string, harness: AgentHarnessId) => void;
  customHarnesses?: CustomHarnessConfig[];
  onAddCustomHarness?: (harness: CustomHarnessConfig) => void;
  onRemoveCustomHarness?: (id: string) => void;
  onAddCustomAgent?: (name: string, role: string, harness: AgentHarnessId) => void;
  onTestProvider?: (config: ProviderConfig) => void;
  onSaveProvider?: (config: ProviderConfig) => void;
}

type SettingsTab = 'general' | 'agents' | 'team' | 'gateway' | 'git' | 'security' | 'diagnostics';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  currentSettings,
  onSaveSettings,
  onResetSettings,
  availableAgents,
  systemScanReport,
  diagnosticResults,
  onRunDiagnostics,
  providerConfig,
  providerTestResult,
  isTestingProvider = false,
  oauthResult,
  isOAuthPending = false,
  onStartOAuth,
  onSignOutProvider,
  onLaunchCliLogin,
  onSetAgentHarness,
  customHarnesses = [],
  onAddCustomHarness,
  onRemoveCustomHarness,
  onAddCustomAgent,
  onTestProvider,
  onSaveProvider,
}) => {
  if (!isOpen) return null;

  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [searchQuery, setSearchQuery] = useState('');
  const [formData, setFormData] = useState<AgentoSettings>(JSON.parse(JSON.stringify(currentSettings || DEFAULT_SETTINGS)));
  const [showSecretToken, setShowSecretToken] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  // Provider configuration state
  const [providerType, setProviderType] = useState<ProviderType>(providerConfig?.type || 'openrouter');
  const [providerBaseUrl, setProviderBaseUrl] = useState<string>(
    providerConfig?.baseUrl || 'https://openrouter.ai/api/v1'
  );
  const [providerApiKey, setProviderApiKey] = useState<string>(providerConfig?.apiKey || '');
  const [showProviderKey, setShowProviderKey] = useState<boolean>(false);
  const [newHarnessName, setNewHarnessName] = useState('');
  const [newHarnessKind, setNewHarnessKind] = useState<'cli' | 'http'>('cli');
  const [newHarnessCmd, setNewHarnessCmd] = useState('');
  const [newHarnessArgs, setNewHarnessArgs] = useState('{prompt}');
  const [newHarnessUrl, setNewHarnessUrl] = useState('http://127.0.0.1:8080/v1');
  const [newHarnessModel, setNewHarnessModel] = useState('local-model');
  const [newAgentName, setNewAgentName] = useState('');
  const [newAgentRole, setNewAgentRole] = useState('Custom Specialist');
  const [newAgentHarness, setNewAgentHarness] = useState<AgentHarnessId>('api');

  React.useEffect(() => {
    if (providerConfig) {
      if (providerConfig.type) setProviderType(providerConfig.type);
      if (providerConfig.baseUrl) setProviderBaseUrl(providerConfig.baseUrl);
      if (providerConfig.apiKey !== undefined) setProviderApiKey(providerConfig.apiKey);
    }
  }, [providerConfig]);

  React.useEffect(() => {
    if (isOpen && activeTab === 'diagnostics' && onRunDiagnostics) {
      onRunDiagnostics();
    }
  }, [isOpen, activeTab, onRunDiagnostics]);

  const selectProviderPreset = (type: ProviderType) => {
    setProviderType(type);
    if (type === 'github-models') {
      setProviderBaseUrl('https://models.inference.ai.azure.com');
    } else if (type === 'openrouter') {
      setProviderBaseUrl('https://openrouter.ai/api/v1');
    } else if (type === 'anthropic') {
      setProviderBaseUrl('https://api.anthropic.com');
    } else if (type === 'openai') {
      setProviderBaseUrl('https://api.openai.com/v1');
    } else if (type === 'gemini') {
      setProviderBaseUrl('https://generativelanguage.googleapis.com');
    } else if (type === 'ollama') {
      setProviderBaseUrl('http://127.0.0.1:11434');
    } else if (type === 'lmstudio') {
      setProviderBaseUrl('http://127.0.0.1:1234');
    } else if (type === 'omniroute') {
      setProviderBaseUrl('http://localhost:20128');
    }
  };

  // Tab definitions
  const tabs = [
    { id: 'general', label: 'General & Interface', icon: Sliders, badge: undefined },
    { id: 'agents', label: 'Agents & Runtimes', icon: Bot, badge: undefined },
    { id: 'team', label: 'Team & Mission Control', icon: Users, badge: undefined },
    { id: 'gateway', label: 'Gateways & Bridges', icon: Radio, badge: undefined },
    { id: 'git', label: 'Git & Worktrees', icon: GitBranch, badge: undefined },
    { id: 'security', label: 'Security & Telemetry', icon: Shield, badge: undefined },
    { id: 'diagnostics', label: 'Diagnostics & Backup', icon: Activity, badge: undefined },
  ];

  const handleSave = () => {
    onSaveSettings(formData);
    if (onSaveProvider) {
      onSaveProvider({
        type: providerType,
        baseUrl: providerBaseUrl,
        apiKey: providerApiKey,
      });
    }
    setSavedToast(true);
    setTimeout(() => {
      setSavedToast(false);
      onClose();
    }, 600);
  };

  const handleResetDefaults = () => {
    if (confirm('Are you sure you want to reset all Agento settings to defaults?')) {
      setFormData(JSON.parse(JSON.stringify(DEFAULT_SETTINGS)));
      onResetSettings();
    }
  };

  const handleExportJson = () => {
    const jsonStr = JSON.stringify(formData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agento-settings-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed && typeof parsed === 'object') {
          setFormData({ ...DEFAULT_SETTINGS, ...parsed });
          alert('Settings successfully loaded from JSON file.');
        }
      } catch (err) {
        alert('Invalid JSON file format.');
      }
    };
    reader.readAsText(file);
  };

  const allAgentKeys = [
    { key: 'antigravity', name: 'AntiGravity', runtime: 'Google Antigravity' },
    { key: 'claude', name: 'Claude Code', runtime: 'Anthropic Claude' },
    { key: 'codex', name: 'Codex CLI', runtime: 'OpenAI Codex' },
    { key: 'cline', name: 'Cline', runtime: 'Autonomous CLI' },
    { key: 'cursor', name: 'Cursor Agent', runtime: 'Cursor IDE' },
    { key: 'gemini', name: 'Gemini CLI', runtime: 'Google Gemini' },
    { key: 'hermes', name: 'Hermes Agent', runtime: 'Hermes Bifrost' },
    { key: 'kilo', name: 'Kilo Code', runtime: 'Kilo Dev' },
    { key: 'openclaw', name: 'OpenClaw', runtime: 'OpenClaw ACP' },
    { key: 'opencode', name: 'OpenCode', runtime: 'SST OpenCode' },
    { key: 'ollama', name: 'Ollama Local', runtime: 'Local Ollama' },
  ];

  return (
    <div className="settings-modal-overlay" onClick={onClose}>
      <div className="settings-modal-container" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="settings-header">
          <div className="settings-brand">
            <AgentoLogo size={28} className="settings-logo-icon" />
            <div className="settings-title-wrap">
              <h2 className="settings-title">Agento Settings</h2>
              <span className="settings-subtitle">Mission Control Configuration & Runtimes</span>
            </div>
          </div>

          <div className="settings-header-right">
            {/* Search Input */}
            <div className="settings-search-box">
              <Search size={14} className="settings-search-icon" />
              <input
                type="text"
                placeholder="Search settings..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="settings-search-input"
              />
              {searchQuery && (
                <button className="settings-search-clear" onClick={() => setSearchQuery('')}>
                  <X size={12} />
                </button>
              )}
            </div>

            <button className="settings-close-btn" onClick={onClose} title="Close Settings">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body (Sidebar + Content) */}
        <div className="settings-body">
          {/* Sidebar */}
          <nav className="settings-sidebar">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  className={`settings-tab-btn ${isActive ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.id as SettingsTab)}
                >
                  <Icon size={16} className="tab-icon" />
                  <span className="tab-label">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Content Pane */}
          <div className="settings-content">
            {/* TAB: GENERAL */}
            {activeTab === 'general' && (
              <div className="settings-section">
                <h3 className="section-title">General & Interface</h3>
                <p className="section-desc">Configure workbench appearance, default layouts, and responsiveness.</p>

                <div className="setting-group">
                  <label className="setting-label">Default Layout Arrangement</label>
                  <span className="setting-help">Arrangement mode applied on fresh workbench launch.</span>
                  <div className="setting-pill-select">
                    {(['grid', 'vertical', 'horizontal', 'split-3', 'focus'] as LayoutMode[]).map((mode) => (
                      <button
                        key={mode}
                        className={`pill-option ${formData.general.defaultLayout === mode ? 'active' : ''}`}
                        onClick={() =>
                          setFormData({
                            ...formData,
                            general: { ...formData.general, defaultLayout: mode },
                          })
                        }
                      >
                        {mode.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="setting-group">
                  <label className="setting-label">UI Density</label>
                  <span className="setting-help">Padding and compactness for agent cards and grid viewports.</span>
                  <div className="setting-pill-select">
                    {(['compact', 'comfortable', 'spacious'] as const).map((density) => (
                      <button
                        key={density}
                        className={`pill-option ${formData.general.uiDensity === density ? 'active' : ''}`}
                        onClick={() =>
                          setFormData({
                            ...formData,
                            general: { ...formData.general, uiDensity: density },
                          })
                        }
                      >
                        {density.charAt(0).toUpperCase() + density.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="setting-row-toggle">
                  <div>
                    <div className="setting-label">Auto-Focus Active Agent</div>
                    <div className="setting-help">Elevate agent card when it outputs new messages or performs tool actions.</div>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle-switch"
                    checked={formData.general.autoFocusActiveAgent}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        general: { ...formData.general, autoFocusActiveAgent: e.target.checked },
                      })
                    }
                  />
                </div>

                <div className="setting-row-toggle">
                  <div>
                    <div className="setting-label">Audio & Haptic Cues</div>
                    <div className="setting-help">Play subtle audio notification upon task completion or error.</div>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle-switch"
                    checked={formData.general.enableSounds}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        general: { ...formData.general, enableSounds: e.target.checked },
                      })
                    }
                  />
                </div>

                <div className="setting-group">
                  <label className="setting-label">Stream Rendering Speed</label>
                  <div className="setting-pill-select">
                    {(['smooth', 'instant'] as const).map((speed) => (
                      <button
                        key={speed}
                        className={`pill-option ${formData.general.streamAnimationSpeed === speed ? 'active' : ''}`}
                        onClick={() =>
                          setFormData({
                            ...formData,
                            general: { ...formData.general, streamAnimationSpeed: speed },
                          })
                        }
                      >
                        {speed === 'smooth' ? 'Smooth Stream (Typing)' : 'Instant Tokens'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: AGENTS & RUNTIMES */}
            {activeTab === 'agents' && (
              <div className="settings-section">
                <h3 className="section-title">Agents &amp; CLI Harnesses</h3>
                <p className="section-desc">Assign each workbench panel to Cloud/OAuth API or a local coding-agent CLI harness, and sign in to installed CLIs.</p>

                <div className="setting-group">
                  <label className="setting-label">Per-Panel Execution Harness</label>
                  <span className="setting-help">Choose whether each agent panel routes through your configured API/OAuth provider or a local CLI binary.</span>

                  <div className="cli-paths-table">
                    {availableAgents.map((agent) => {
                      const currentHarness = agent.harness || 'api';
                      return (
                        <div key={agent.id} className="cli-path-row">
                          <div className="agent-meta">
                            <span className="agent-name-cell">{agent.name}</span>
                            <span className="agent-runtime-cell">(@{agent.key})</span>
                          </div>
                          <div className="agent-inputs">
                            <select
                              className="settings-select"
                              value={currentHarness}
                              onChange={(e) => onSetAgentHarness?.(agent.id, e.target.value as AgentHarnessId)}
                            >
                              <option value="api">Cloud / OAuth / Local API ({providerType.toUpperCase()})</option>
                              <option value="claude">Claude Code CLI (claude)</option>
                              <option value="codex">ChatGPT / OpenAI Codex CLI (codex)</option>
                              <option value="gemini-cli">Gemini CLI (gemini)</option>
                              <option value="cursor-agent">Cursor Agent CLI (cursor-agent)</option>
                              <option value="opencode">OpenCode CLI (opencode)</option>
                              <option value="hermes">Hermes Agent CLI (hermes)</option>
                              <option value="openclaw">OpenClaw CLI (openclaw)</option>
                              <option value="antigravity">AntiGravity CLI (agy)</option>
                              <option value="cline">Cline CLI (cline)</option>
                              <option value="aider">Aider CLI (aider)</option>
                              {customHarnesses.map((ch) => (
                                <option key={ch.id} value={ch.id}>
                                  Custom: {ch.name} ({ch.kind})
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="setting-group">
                  <label className="setting-label">Detected CLI Harnesses &amp; Terminal OAuth</label>
                  <span className="setting-help">Launch an integrated terminal to sign in to any installed CLI via OAuth.</span>
                  <div className="cli-harness-grid">
                    {(systemScanReport?.clis && systemScanReport.clis.length > 0
                      ? systemScanReport.clis
                      : [
                          { id: 'claude', name: 'Claude Code CLI', executable: 'claude', installed: false, supportsOAuth: true, installHint: 'npm i -g @anthropic-ai/claude-code' },
                          { id: 'codex', name: 'ChatGPT / OpenAI Codex CLI', executable: 'codex', installed: false, supportsOAuth: true, installHint: 'npm i -g @openai/codex' },
                          { id: 'gemini-cli', name: 'Gemini CLI', executable: 'gemini', installed: false, supportsOAuth: true, installHint: 'npm i -g @google/gemini-cli' },
                          { id: 'cursor-agent', name: 'Cursor Agent CLI', executable: 'cursor-agent', installed: false, supportsOAuth: true, installHint: 'curl https://cursor.com/install -fsS | bash' },
                          { id: 'opencode', name: 'OpenCode CLI', executable: 'opencode', installed: false, supportsOAuth: true, installHint: 'npm i -g opencode-ai' },
                          { id: 'hermes', name: 'Hermes Agent CLI', executable: 'hermes', installed: false, supportsOAuth: true, installHint: 'pip install hermes-agent' },
                          { id: 'openclaw', name: 'OpenClaw CLI', executable: 'openclaw', installed: false, supportsOAuth: true, installHint: 'npm i -g openclaw' },
                          { id: 'antigravity', name: 'AntiGravity CLI', executable: 'agy', installed: false, supportsOAuth: true, installHint: 'Install AntiGravity IDE CLI' },
                          { id: 'cline', name: 'Cline CLI', executable: 'cline', installed: false, supportsOAuth: true, installHint: 'npm i -g cline' },
                          { id: 'aider', name: 'Aider CLI', executable: 'aider', installed: false, supportsOAuth: false, installHint: 'pip install aider-chat' },
                          { id: 'ollama', name: 'Ollama Local LLM', executable: 'ollama', installed: false, supportsOAuth: false, installHint: 'brew install ollama' },
                        ]
                    ).map((cli) => (
                      <div key={cli.id} className={`cli-harness-card ${cli.installed ? 'installed' : ''}`}>
                        <div className="cli-harness-top">
                          <span className="cli-harness-name">{cli.name}</span>
                          <span className={`cli-harness-badge ${cli.installed ? 'ok' : ''}`}>
                            {cli.installed ? 'Installed' : 'Not Found'}
                          </span>
                        </div>
                        <div className="cli-harness-meta">
                          {cli.installed ? cli.authNote || cli.path : cli.installHint || `Install ${cli.executable}`}
                        </div>
                        {cli.installed && cli.supportsOAuth && onLaunchCliLogin && (
                          <button
                            type="button"
                            className="cli-login-btn"
                            onClick={() => onLaunchCliLogin(cli.id)}
                          >
                            <span>Sign in via Terminal</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Custom / Local Harnesses */}
                {onAddCustomHarness && (
                  <div className="setting-group">
                    <label className="setting-label">Custom / Local CLI Harnesses &amp; Endpoints</label>
                    <span className="setting-help">Add any CLI binary not on the list or a custom local/remote OpenAI-compatible HTTP endpoint.</span>

                    {customHarnesses.length > 0 && (
                      <div className="cli-harness-grid" style={{ marginBottom: '10px' }}>
                        {customHarnesses.map((ch) => (
                          <div key={ch.id} className="cli-harness-card installed">
                            <div className="cli-harness-top">
                              <span className="cli-harness-name">{ch.name}</span>
                              {onRemoveCustomHarness && (
                                <button type="button" className="btn-recovery" onClick={() => onRemoveCustomHarness(ch.id)}>
                                  Remove
                                </button>
                              )}
                            </div>
                            <div className="cli-harness-meta">
                              {ch.kind === 'cli' ? `${ch.command} ${ch.argsTemplate || '{prompt}'}` : `${ch.baseUrl} (${ch.model || 'local-model'})`}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="step-card-box" style={{ background: 'rgba(10, 20, 28, 0.55)', padding: '12px' }}>
                      <div className="flex flex-wrap gap-2 mb-2">
                        <input
                          type="text"
                          placeholder="Harness Name (e.g. Goose CLI)"
                          value={newHarnessName}
                          onChange={(e) => setNewHarnessName(e.target.value)}
                          className="settings-input small"
                          style={{ flex: 1, minWidth: '150px' }}
                        />
                        <select
                          value={newHarnessKind}
                          onChange={(e) => setNewHarnessKind(e.target.value as 'cli' | 'http')}
                          className="settings-select"
                          style={{ width: '190px' }}
                        >
                          <option value="cli">Local CLI Binary</option>
                          <option value="http">Local / Remote HTTP Endpoint</option>
                        </select>
                      </div>
                      {newHarnessKind === 'cli' ? (
                        <div className="flex flex-wrap gap-2 mb-2">
                          <input
                            type="text"
                            placeholder="Binary / Command (e.g. goose)"
                            value={newHarnessCmd}
                            onChange={(e) => setNewHarnessCmd(e.target.value)}
                            className="settings-input small"
                            style={{ flex: 1 }}
                          />
                          <input
                            type="text"
                            placeholder="Args template (e.g. run --text {prompt})"
                            value={newHarnessArgs}
                            onChange={(e) => setNewHarnessArgs(e.target.value)}
                            className="settings-input small"
                            style={{ flex: 1 }}
                          />
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2 mb-2">
                          <input
                            type="text"
                            placeholder="Base URL (e.g. http://127.0.0.1:8080/v1)"
                            value={newHarnessUrl}
                            onChange={(e) => setNewHarnessUrl(e.target.value)}
                            className="settings-input small"
                            style={{ flex: 1 }}
                          />
                          <input
                            type="text"
                            placeholder="Model ID"
                            value={newHarnessModel}
                            onChange={(e) => setNewHarnessModel(e.target.value)}
                            className="settings-input small"
                            style={{ width: '160px' }}
                          />
                        </div>
                      )}
                      <button
                        type="button"
                        className="btn-recovery primary"
                        onClick={() => {
                          if (!newHarnessName.trim()) return;
                          onAddCustomHarness({
                            id: `custom-${newHarnessName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
                            name: newHarnessName.trim(),
                            kind: newHarnessKind,
                            command: newHarnessKind === 'cli' ? newHarnessCmd.trim() : undefined,
                            argsTemplate: newHarnessKind === 'cli' ? newHarnessArgs.trim() || '{prompt}' : undefined,
                            baseUrl: newHarnessKind === 'http' ? newHarnessUrl.trim() : undefined,
                            model: newHarnessKind === 'http' ? newHarnessModel.trim() : undefined,
                          });
                          setNewHarnessName('');
                          setNewHarnessCmd('');
                        }}
                      >
                        + Add Custom Harness
                      </button>
                    </div>
                  </div>
                )}

                {/* Add Custom Agent Panel */}
                {onAddCustomAgent && (
                  <div className="setting-group">
                    <label className="setting-label">Add Custom Agent Panel</label>
                    <span className="setting-help">Create a new specialized agent panel and mount it directly to the workbench.</span>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        placeholder="Agent Name (e.g. Security Auditor)"
                        value={newAgentName}
                        onChange={(e) => setNewAgentName(e.target.value)}
                        className="settings-input small"
                        style={{ flex: 1, minWidth: '160px' }}
                      />
                      <input
                        type="text"
                        placeholder="Role"
                        value={newAgentRole}
                        onChange={(e) => setNewAgentRole(e.target.value)}
                        className="settings-input small"
                        style={{ width: '150px' }}
                      />
                      <select
                        value={newAgentHarness}
                        onChange={(e) => setNewAgentHarness(e.target.value as AgentHarnessId)}
                        className="settings-select"
                        style={{ width: '170px' }}
                      >
                        <option value="api">API / OAuth</option>
                        <option value="claude">Claude Code CLI</option>
                        <option value="codex">ChatGPT / Codex CLI</option>
                        <option value="gemini-cli">Gemini CLI</option>
                        <option value="cursor-agent">Cursor Agent CLI</option>
                        <option value="opencode">OpenCode CLI</option>
                        <option value="hermes">Hermes CLI</option>
                        <option value="openclaw">OpenClaw CLI</option>
                        <option value="antigravity">AntiGravity CLI</option>
                        <option value="cline">Cline CLI</option>
                        <option value="aider">Aider CLI</option>
                        {customHarnesses.map((ch) => (
                          <option key={ch.id} value={ch.id}>Custom: {ch.name}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn-recovery primary"
                        onClick={() => {
                          if (!newAgentName.trim()) return;
                          onAddCustomAgent(newAgentName.trim(), newAgentRole.trim() || 'Custom Agent', newAgentHarness);
                          setNewAgentName('');
                        }}
                      >
                        + Add Agent
                      </button>
                    </div>
                  </div>
                )}

                <div className="setting-group">
                  <label className="setting-label">Agent Step Timeout (Seconds)</label>
                  <input
                    type="number"
                    min="10"
                    max="3600"
                    value={formData.agents.stepTimeoutSeconds}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        agents: { ...formData.agents, stepTimeoutSeconds: Number(e.target.value) },
                      })
                    }
                    className="settings-input"
                  />
                </div>
              </div>
            )}

            {/* TAB: TEAM & MISSION CONTROL */}
            {activeTab === 'team' && (
              <div className="settings-section">
                <h3 className="section-title">Team & Mission Control</h3>
                <p className="section-desc">Orchestration rules for Autonomous Team vs Independent Specialist workflows.</p>

                <div className="setting-group">
                  <label className="setting-label">Default Session Mode</label>
                  <div className="setting-pill-select">
                    {(['independent', 'team'] as SessionMode[]).map((mode) => (
                      <button
                        key={mode}
                        className={`pill-option ${formData.team.defaultSessionMode === mode ? 'active' : ''}`}
                        onClick={() =>
                          setFormData({
                            ...formData,
                            team: { ...formData.team, defaultSessionMode: mode },
                          })
                        }
                      >
                        {mode === 'team' ? 'Autonomous Team Mode' : 'Independent Specialist Mode'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="setting-group">
                  <label className="setting-label">Default Team Lead Agent</label>
                  <span className="setting-help">Agent responsible for task breakdown and subagent delegation.</span>
                  <select
                    value={formData.team.defaultTeamLead}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        team: { ...formData.team, defaultTeamLead: e.target.value },
                      })
                    }
                    className="settings-select"
                  >
                    {allAgentKeys.map((agent) => (
                      <option key={agent.key} value={agent.key}>
                        {agent.name} ({agent.runtime})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="setting-row-toggle">
                  <div>
                    <div className="setting-label">Cross-Agent Shared Context Bus</div>
                    <div className="setting-help">Automatically publish completed subtask summaries to other team members.</div>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle-switch"
                    checked={formData.team.enableSharedContextBus}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        team: { ...formData.team, enableSharedContextBus: e.target.checked },
                      })
                    }
                  />
                </div>

                <div className="setting-row-toggle">
                  <div>
                    <div className="setting-label">Worktree Auto-Sync</div>
                    <div className="setting-help">Trigger automatic file-tree refreshes when an agent writes files.</div>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle-switch"
                    checked={formData.team.autoSyncWorktrees}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        team: { ...formData.team, autoSyncWorktrees: e.target.checked },
                      })
                    }
                  />
                </div>

                <div className="setting-row-toggle">
                  <div>
                    <div className="setting-label">Require Lead Approval For Git Merge</div>
                    <div className="setting-help">Prevent subagent PR merges without lead agent review verification.</div>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle-switch"
                    checked={formData.team.requireLeadApprovalForMerge}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        team: { ...formData.team, requireLeadApprovalForMerge: e.target.checked },
                      })
                    }
                  />
                </div>
              </div>
            )}

            {/* TAB: GATEWAYS & BRIDGES */}
            {activeTab === 'gateway' && (
              <div className="settings-section">
                <h3 className="section-title">Model Provider, OAuth &amp; API Credentials</h3>
                <p className="section-desc">
                  Sign in with OAuth (GitHub / OpenRouter), paste a direct API key, or connect local Ollama / LM Studio. Stored encrypted in VS Code SecretStorage.
                </p>

                {/* One-Click OAuth Row */}
                <div className="oauth-cards-row" style={{ marginBottom: '14px' }}>
                  <button
                    type="button"
                    className={`oauth-action-card ${
                      providerConfig?.type === 'github-models' && providerConfig?.authMethod === 'oauth' ? 'is-connected' : ''
                    }`}
                    disabled={isOAuthPending}
                    onClick={() => onStartOAuth?.('github-models')}
                  >
                    <div className="oauth-card-text">
                      <span className="oauth-card-title">
                        {providerConfig?.type === 'github-models' && providerConfig?.authMethod === 'oauth'
                          ? `GitHub OAuth (${providerConfig.accountLabel || 'Connected'})`
                          : 'Sign in with GitHub (OAuth)'}
                      </span>
                      <span className="oauth-card-sub">GPT-4o, o3-mini, DeepSeek-R1 via GitHub Models</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    className={`oauth-action-card ${
                      providerConfig?.type === 'openrouter' && providerConfig?.authMethod === 'oauth' ? 'is-connected' : ''
                    }`}
                    disabled={isOAuthPending}
                    onClick={() => onStartOAuth?.('openrouter')}
                  >
                    <div className="oauth-card-text">
                      <span className="oauth-card-title">
                        {providerConfig?.type === 'openrouter' && providerConfig?.authMethod === 'oauth'
                          ? 'OpenRouter OAuth Connected'
                          : 'Sign in with OpenRouter (OAuth PKCE)'}
                      </span>
                      <span className="oauth-card-sub">1-click browser sign-in for all frontier models</span>
                    </div>
                  </button>
                </div>

                {providerConfig?.authMethod === 'oauth' && onSignOutProvider && (
                  <div style={{ marginBottom: '12px', display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="button" className="btn-diag-action" onClick={onSignOutProvider}>
                      <span>Sign Out ({providerConfig.accountLabel || providerConfig.type})</span>
                    </button>
                  </div>
                )}

                {oauthResult && (
                  <div className={`oauth-feedback-banner ${oauthResult.ok ? 'ok' : 'err'}`} style={{ marginBottom: '12px' }}>
                    {oauthResult.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                    <span>{oauthResult.message}</span>
                  </div>
                )}

                {/* Provider Preset Buttons */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
                  {[
                    { id: 'openrouter', label: 'OpenRouter (Recommended)', note: 'All Models (Claude, GPT, Gemini, Llama)' },
                    { id: 'anthropic', label: 'Anthropic Direct', note: 'Claude 3.7 / 3.5 Sonnet' },
                    { id: 'openai', label: 'OpenAI Direct', note: 'GPT-4o, o3-mini' },
                    { id: 'gemini', label: 'Google Gemini', note: 'Gemini 2.5 Flash / Pro' },
                    { id: 'ollama', label: 'Ollama Local (Free)', note: 'Offline localhost:11434' },
                    { id: 'omniroute', label: 'OmniRoute Gateway', note: 'Localhost:20128 Proxy' },
                    { id: 'custom', label: 'Custom Endpoint', note: 'Any OpenAI-Compatible URL' },
                  ].map((p) => {
                    const isSelected = providerType === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => selectProviderPreset(p.id as ProviderType)}
                        style={{
                          flex: '1 1 calc(33.333% - 8px)',
                          minWidth: '150px',
                          textAlign: 'left',
                          padding: '8px 12px',
                          borderRadius: '6px',
                          border: isSelected ? '1px solid #00D2FF' : '1px solid #243547',
                          background: isSelected ? 'rgba(0, 210, 255, 0.12)' : 'rgba(10, 20, 28, 0.6)',
                          color: isSelected ? '#F5FCFF' : '#94A3B8',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', fontWeight: 600 }}>
                          <span>{p.label}</span>
                          {isSelected && <span style={{ color: '#00D2FF' }}>✓</span>}
                        </div>
                        <div style={{ fontSize: '10px', color: '#64748B', marginTop: '2px' }}>{p.note}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="setting-group">
                  <label className="setting-label">API Endpoint URL</label>
                  <span className="setting-help">Root URL for completions (OpenAI-compatible /v1/chat/completions or Anthropic /v1/messages).</span>
                  <input
                    type="text"
                    value={providerBaseUrl}
                    onChange={(e) => setProviderBaseUrl(e.target.value)}
                    className="settings-input"
                    placeholder="e.g. https://openrouter.ai/api/v1"
                  />
                </div>

                {providerType !== 'ollama' && providerType !== 'lmstudio' && (
                  <div className="setting-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label className="setting-label">Provider API Key</label>
                      <span style={{ fontSize: '10px', color: '#64748B', fontFamily: 'monospace' }}>Encrypted in Keychain / SecretStorage</span>
                    </div>
                    <div className="password-input-wrap">
                      <input
                        type={showProviderKey ? 'text' : 'password'}
                        value={providerApiKey}
                        onChange={(e) => setProviderApiKey(e.target.value)}
                        placeholder={
                          providerType === 'openrouter'
                            ? 'sk-or-v1-...'
                            : providerType === 'anthropic'
                            ? 'sk-ant-api03-...'
                            : providerType === 'openai'
                            ? 'sk-proj-...'
                            : providerType === 'gemini'
                            ? 'AIzaSy...'
                            : 'API Key or bearer token'
                        }
                        className="settings-input"
                      />
                      <button
                        type="button"
                        className="btn-password-toggle"
                        onClick={() => setShowProviderKey(!showProviderKey)}
                        title={showProviderKey ? 'Hide Key' : 'Show Key'}
                      >
                        {showProviderKey ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>
                )}

                {/* Test Connection Button & Status */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', background: 'rgba(5, 12, 18, 0.6)', border: '1px solid #1E2D3D', borderRadius: '6px', marginBottom: '24px' }}>
                  <button
                    type="button"
                    onClick={() => onTestProvider && onTestProvider({ type: providerType, baseUrl: providerBaseUrl, apiKey: providerApiKey })}
                    disabled={isTestingProvider}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 14px',
                      borderRadius: '4px',
                      background: '#0094D9',
                      color: '#FFF',
                      fontSize: '12px',
                      fontWeight: 600,
                      border: 'none',
                      cursor: isTestingProvider ? 'not-allowed' : 'pointer',
                      opacity: isTestingProvider ? 0.6 : 1,
                    }}
                  >
                    <RefreshCw size={13} className={isTestingProvider ? 'animate-spin' : ''} />
                    <span>{isTestingProvider ? 'Testing Connection...' : 'Test Connection'}</span>
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {providerTestResult ? (
                      providerTestResult.ok ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#4ADE80', background: 'rgba(74, 222, 128, 0.1)', padding: '4px 10px', borderRadius: '4px', border: '1px solid rgba(74, 222, 128, 0.3)' }}>
                          <CheckCircle2 size={13} />
                          <span>Connected ({providerTestResult.latencyMs}ms{providerTestResult.models ? ` • ${providerTestResult.models.length} models` : ''})</span>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: '#F87171', background: 'rgba(248, 113, 113, 0.1)', padding: '4px 10px', borderRadius: '4px', border: '1px solid rgba(248, 113, 113, 0.3)' }}>
                          <AlertCircle size={13} />
                          <span>{providerTestResult.message}</span>
                        </div>
                      )
                    ) : (
                      <span style={{ fontSize: '11px', color: '#64748B' }}>Click Test Connection to verify reachability and latency</span>
                    )}
                  </div>
                </div>

                <div style={{ height: '1px', background: '#1E2D3D', margin: '20px 0' }} />

                <h3 className="section-title">Local Gateways & Companion Bridges</h3>
                <p className="section-desc">Manage connections to OmniRoute, Remote Companion Bridge, and local MCP server discovery.</p>

                <div className="setting-group">
                  <label className="setting-label">OmniRoute Model Gateway Endpoint</label>
                  <span className="setting-help">Local or remote gateway URL for live LLM routing.</span>
                  <input
                    type="text"
                    value={formData.gateway.omniRouteUrl}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        gateway: { ...formData.gateway, omniRouteUrl: e.target.value },
                      })
                    }
                    className="settings-input"
                  />
                </div>

                <div className="setting-group">
                  <label className="setting-label">Remote Companion Bridge Port</label>
                  <span className="setting-help">Port used by the internal HTTP/WebSocket server for companion apps.</span>
                  <input
                    type="number"
                    value={formData.gateway.companionPort}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        gateway: { ...formData.gateway, companionPort: Number(e.target.value) },
                      })
                    }
                    className="settings-input"
                  />
                </div>

                <div className="setting-row-toggle">
                  <div>
                    <div className="setting-label">Auto-Start Remote Companion Server</div>
                    <div className="setting-help">Launch background server on extension activation.</div>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle-switch"
                    checked={formData.gateway.autoStartCompanion}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        gateway: { ...formData.gateway, autoStartCompanion: e.target.checked },
                      })
                    }
                  />
                </div>

                <div className="setting-row-toggle">
                  <div>
                    <div className="setting-label">Enable Live MCP Server Discovery</div>
                    <div className="setting-help">Automatically discover MCP servers from standard IDE/user configs (including nah-garage-door when installed).</div>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle-switch"
                    checked={formData.gateway.enableMcpDiscovery}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        gateway: { ...formData.gateway, enableMcpDiscovery: e.target.checked },
                      })
                    }
                  />
                </div>

                <div className="setting-group">
                  <label className="setting-label">Gateway Access Token (Optional)</label>
                  <div className="password-input-wrap">
                    <input
                      type={showSecretToken ? 'text' : 'password'}
                      placeholder="Leave blank for unauthenticated local connection"
                      value={formData.gateway.gatewayToken || ''}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          gateway: { ...formData.gateway, gatewayToken: e.target.value },
                        })
                      }
                      className="settings-input"
                    />
                    <button
                      type="button"
                      className="btn-password-toggle"
                      onClick={() => setShowSecretToken(!showSecretToken)}
                    >
                      {showSecretToken ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB: GIT & WORKTREES */}
            {activeTab === 'git' && (
              <div className="settings-section">
                <h3 className="section-title">Git & Worktrees</h3>
                <p className="section-desc">Single-writer protocols, worktree directories, and branch automation.</p>

                <div className="setting-group">
                  <label className="setting-label">Worktree Storage Root Directory</label>
                  <span className="setting-help">Directory where isolated agent working directories are created.</span>
                  <input
                    type="text"
                    value={formData.git.worktreeRoot}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        git: { ...formData.git, worktreeRoot: e.target.value },
                      })
                    }
                    className="settings-input"
                  />
                </div>

                <div className="setting-group">
                  <label className="setting-label">Branch Naming Template</label>
                  <span className="setting-help">Variables available: {'{agent}'}, {'{session}'}, {'{date}'}.</span>
                  <input
                    type="text"
                    value={formData.git.branchTemplate}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        git: { ...formData.git, branchTemplate: e.target.value },
                      })
                    }
                    className="settings-input"
                  />
                </div>

                <div className="setting-row-toggle">
                  <div>
                    <div className="setting-label">Enforce Single-Writer Git Policy</div>
                    <div className="setting-help">Strictly prevents agents from committing directly to the main working tree.</div>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle-switch"
                    checked={formData.git.enforceSingleWriter}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        git: { ...formData.git, enforceSingleWriter: e.target.checked },
                      })
                    }
                  />
                </div>

                <div className="setting-row-toggle">
                  <div>
                    <div className="setting-label">Auto-Stage on Task Complete</div>
                    <div className="setting-help">Automatically stage modified files when an agent signals completion.</div>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle-switch"
                    checked={formData.git.autoStageOnComplete}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        git: { ...formData.git, autoStageOnComplete: e.target.checked },
                      })
                    }
                  />
                </div>
              </div>
            )}

            {/* TAB: SECURITY & TELEMETRY */}
            {activeTab === 'security' && (
              <div className="settings-section">
                <h3 className="section-title">Security & Telemetry</h3>
                <p className="section-desc">Sandboxing, command verification, and token budget governance.</p>

                <div className="setting-group">
                  <label className="setting-label">Default Permissions Mode</label>
                  <div className="setting-pill-select">
                    {(['autonomous', 'supervised', 'read-only'] as const).map((perm) => (
                      <button
                        key={perm}
                        className={`pill-option ${formData.security.defaultPermissionsMode === perm ? 'active' : ''}`}
                        onClick={() =>
                          setFormData({
                            ...formData,
                            security: { ...formData.security, defaultPermissionsMode: perm },
                          })
                        }
                      >
                        {perm.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="setting-row-toggle">
                  <div>
                    <div className="setting-label">Confirm Destructive Commands</div>
                    <div className="setting-help">Ask user confirmation before executing deletion or process killing.</div>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle-switch"
                    checked={formData.security.confirmDangerousCommands}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        security: { ...formData.security, confirmDangerousCommands: e.target.checked },
                      })
                    }
                  />
                </div>

                <div className="setting-row-toggle">
                  <div>
                    <div className="setting-label">Mask Secrets & API Keys in Logs</div>
                    <div className="setting-help">Redact sensitive tokens from message stream and terminal logs.</div>
                  </div>
                  <input
                    type="checkbox"
                    className="toggle-switch"
                    checked={formData.security.maskSecretsInLogs}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        security: { ...formData.security, maskSecretsInLogs: e.target.checked },
                      })
                    }
                  />
                </div>

                <div className="setting-group">
                  <label className="setting-label">Session Token Budget Alert Threshold</label>
                  <span className="setting-help">Trigger visual warning when session exceeds this token count.</span>
                  <input
                    type="number"
                    step="50000"
                    value={formData.security.tokenBudgetLimit}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        security: { ...formData.security, tokenBudgetLimit: Number(e.target.value) },
                      })
                    }
                    className="settings-input"
                  />
                </div>
              </div>
            )}

            {/* TAB: DIAGNOSTICS & BACKUP */}
            {activeTab === 'diagnostics' && (
              <div className="settings-section">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <h3 className="section-title" style={{ margin: 0 }}>Diagnostics & Backup</h3>
                  {onRunDiagnostics && (
                    <button type="button" className="btn-diag-action" onClick={onRunDiagnostics}>
                      <RefreshCw size={12} className="mr-1" />
                      <span>Re-run Diagnostics</span>
                    </button>
                  )}
                </div>
                <p className="section-desc">Inspect live subsystem status, export configuration, and restore defaults.</p>

                {/* Diagnostics Status Cards */}
                <div className="diag-cards-grid">
                  <div className="diag-card">
                    <div className="diag-header">
                      <Server size={14} className="text-cyan" />
                      <span>Active Model Provider ({(providerConfig?.type || 'openrouter').toUpperCase()})</span>
                    </div>
                    <div className="diag-status">
                      <span className={`status-dot ${diagnosticResults?.omniRoute.ok ? 'online' : 'offline'}`} />
                      <span>{diagnosticResults ? diagnosticResults.omniRoute.statusText : 'Checking...'}</span>
                    </div>
                    <div className="diag-detail text-muted">{providerConfig?.baseUrl || formData.gateway.omniRouteUrl}</div>
                  </div>

                  <div className="diag-card">
                    <div className="diag-header">
                      <Radio size={14} className="text-yellow" />
                      <span>Remote Companion Bridge</span>
                    </div>
                    <div className="diag-status">
                      <span className={`status-dot ${diagnosticResults?.companion.ok ? 'online' : 'offline'}`} />
                      <span>
                        Port {diagnosticResults?.companion.port ?? formData.gateway.companionPort} ({diagnosticResults?.companion.statusText ?? 'Checking...'})
                      </span>
                    </div>
                    <div className="diag-detail text-muted">HTTP & WebSocket relay</div>
                  </div>

                  <div className="diag-card">
                    <div className="diag-header">
                      <Cpu size={14} className="text-cyan" />
                      <span>MCP & Capability Broker</span>
                    </div>
                    <div className="diag-status">
                      <span className={`status-dot ${diagnosticResults?.mcp.ok ? 'online' : 'offline'}`} />
                      <span>{diagnosticResults ? diagnosticResults.mcp.statusText : 'Scanning MCP configs...'}</span>
                    </div>
                    <div className="diag-detail text-muted">
                      {diagnosticResults?.mcp.hasGarageDoor
                        ? 'nah-garage-door SSoT broker active'
                        : diagnosticResults?.mcp.serverCount
                        ? `${diagnosticResults.mcp.servers.slice(0, 3).map((s) => s.name).join(', ')}`
                        : 'Reads ~/.cursor/mcp.json, ~/.vscode/mcp.json, .mcp.json'}
                    </div>
                  </div>

                  <div className="diag-card">
                    <div className="diag-header">
                      <GitBranch size={14} className="text-cyan" />
                      <span>Worktrees Sandbox</span>
                    </div>
                    <div className="diag-status">
                      <span className={`status-dot ${diagnosticResults?.worktrees.ok ? 'online' : 'offline'}`} />
                      <span>{diagnosticResults?.worktrees.path ?? formData.git.worktreeRoot}</span>
                    </div>
                    <div className="diag-detail text-muted">
                      {diagnosticResults
                        ? diagnosticResults.worktrees.ok
                          ? `${diagnosticResults.worktrees.count} worktree(s) • Single-writer isolation`
                          : 'Directory not yet created'
                        : 'Single-writer isolation enabled'}
                    </div>
                  </div>
                </div>

                <div className="setting-actions-row mt-4">
                  <button className="btn-diag-action" onClick={handleExportJson}>
                    <Download size={14} className="mr-1" />
                    <span>Export Configuration (JSON)</span>
                  </button>

                  <label className="btn-diag-action cursor-pointer">
                    <Upload size={14} className="mr-1" />
                    <span>Import Configuration (JSON)</span>
                    <input type="file" accept=".json" onChange={handleImportJson} style={{ display: 'none' }} />
                  </label>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="settings-footer">
          <button className="btn-settings-reset" onClick={handleResetDefaults}>
            <RotateCcw size={13} className="mr-1" />
            <span>Reset to Defaults</span>
          </button>

          <div className="settings-footer-right">
            <button className="btn-settings-cancel" onClick={onClose}>
              Cancel
            </button>
            <button className="btn-settings-save" onClick={handleSave}>
              {savedToast ? (
                <>
                  <Check size={14} className="mr-1" />
                  <span>Applied!</span>
                </>
              ) : (
                <span>Save & Apply</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
