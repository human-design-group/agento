import React, { useState, useEffect } from 'react';
import {
  Users,
  LayoutGrid,
  Globe,
  Shield,
  Bot,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Key,
  Eye,
  EyeOff,
  RefreshCw,
  AlertCircle,
  Terminal,
  LogIn,
} from 'lucide-react';
import {
  SessionMode,
  AgentConfig,
  AgentHarnessId,
  CustomHarnessConfig,
  ProviderConfig,
  ProviderTestResult,
  ProviderType,
} from '../types/workbench';
import { AgentoLogo } from './AgentoLogo';

interface DetectedCliItem {
  id: string;
  name: string;
  executable: string;
  installed: boolean;
  path?: string;
  supportsOAuth?: boolean;
  authNote?: string;
  installHint?: string;
}

interface OnboardingModalProps {
  availableAgents: AgentConfig[];
  currentSlots: string[];
  initialMode: SessionMode;
  systemScanReport?: {
    clis?: DetectedCliItem[];
    gateways?: { id: string; name: string; active: boolean; url: string }[];
  } | null;
  providerConfig?: ProviderConfig;
  providerTestResult?: ProviderTestResult | null;
  isTestingProvider?: boolean;
  oauthResult?: { ok: boolean; provider: ProviderType; message: string; accountLabel?: string } | null;
  isOAuthPending?: boolean;
  onStartOAuth?: (provider: 'github-models' | 'openrouter') => void;
  onLaunchCliLogin?: (cliId: string) => void;
  customHarnesses?: CustomHarnessConfig[];
  onAddCustomHarness?: (harness: CustomHarnessConfig) => void;
  onAddCustomAgent?: (name: string, role: string, harness: AgentHarnessId) => void;
  onTestProvider?: (config: ProviderConfig) => void;
  onSaveProvider?: (config: ProviderConfig) => void;
  onComplete: (mode: SessionMode, selectedSlots: string[], harnessMap?: Record<string, AgentHarnessId>) => void;
  onClose: () => void;
}

const STARTER_AGENTS = [
  { key: 'architect', name: 'Architect', role: 'System Design' },
  { key: 'developer', name: 'Developer', role: 'Implementation' },
  { key: 'reviewer', name: 'Reviewer', role: 'Code Review' },
  { key: 'researcher', name: 'Researcher', role: 'Debugging' },
  { key: 'tester', name: 'QA Engineer', role: 'Testing' },
  { key: 'devops', name: 'DevOps', role: 'CI/CD & Infra' },
];

const HARNESS_OPTIONS: { id: AgentHarnessId; label: string; cliId?: string }[] = [
  { id: 'api', label: 'Cloud / OAuth / Local API' },
  { id: 'claude', label: 'Claude Code CLI', cliId: 'claude' },
  { id: 'codex', label: 'ChatGPT / OpenAI Codex CLI', cliId: 'codex' },
  { id: 'gemini-cli', label: 'Gemini CLI', cliId: 'gemini-cli' },
  { id: 'cursor-agent', label: 'Cursor Agent CLI', cliId: 'cursor-agent' },
  { id: 'opencode', label: 'OpenCode CLI', cliId: 'opencode' },
  { id: 'hermes', label: 'Hermes Agent CLI', cliId: 'hermes' },
  { id: 'openclaw', label: 'OpenClaw CLI', cliId: 'openclaw' },
  { id: 'antigravity', label: 'AntiGravity CLI', cliId: 'antigravity' },
  { id: 'cline', label: 'Cline CLI', cliId: 'cline' },
  { id: 'aider', label: 'Aider CLI', cliId: 'aider' },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  availableAgents,
  currentSlots,
  initialMode,
  systemScanReport,
  providerConfig,
  providerTestResult,
  isTestingProvider = false,
  oauthResult,
  isOAuthPending = false,
  onStartOAuth,
  onLaunchCliLogin,
  customHarnesses = [],
  onAddCustomHarness,
  onAddCustomAgent,
  onTestProvider,
  onSaveProvider,
  onComplete,
  onClose,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedMode, setSelectedMode] = useState<SessionMode>(initialMode);
  const [selectedSlots, setSelectedSlots] = useState<string[]>(
    currentSlots.length > 0 ? currentSlots : ['architect', 'developer', 'reviewer', 'researcher']
  );

  const [harnessMap, setHarnessMap] = useState<Record<string, AgentHarnessId>>(() => {
    const initial: Record<string, AgentHarnessId> = {};
    for (const a of availableAgents) {
      initial[a.key] = a.harness || 'api';
    }
    return initial;
  });

  const [providerType, setProviderType] = useState<ProviderType>(providerConfig?.type || 'openrouter');
  const [baseUrl, setBaseUrl] = useState<string>(providerConfig?.baseUrl || 'https://openrouter.ai/api/v1');
  const [apiKey, setApiKey] = useState<string>(
    providerConfig?.apiKey && !providerConfig.apiKey.includes('••') ? providerConfig.apiKey : ''
  );
  const [showApiKey, setShowApiKey] = useState<boolean>(false);
  const [showCustomForm, setShowCustomForm] = useState<boolean>(false);
  const [customName, setCustomName] = useState<string>('');
  const [customKind, setCustomKind] = useState<'cli' | 'http'>('cli');
  const [customCommand, setCustomCommand] = useState<string>('');
  const [customArgs, setCustomArgs] = useState<string>('{prompt}');
  const [customUrl, setCustomUrl] = useState<string>('http://127.0.0.1:8080/v1');
  const [customModel, setCustomModel] = useState<string>('local-model');
  const [newAgentName, setNewAgentName] = useState<string>('');
  const [newAgentHarness, setNewAgentHarness] = useState<AgentHarnessId>('api');

  useEffect(() => {
    if (providerConfig) {
      if (providerConfig.type) setProviderType(providerConfig.type);
      if (providerConfig.baseUrl) setBaseUrl(providerConfig.baseUrl);
    }
  }, [providerConfig]);

  const selectProviderPreset = (type: ProviderType) => {
    setProviderType(type);
    switch (type) {
      case 'github-models':
        setBaseUrl('https://models.inference.ai.azure.com');
        break;
      case 'openrouter':
        setBaseUrl('https://openrouter.ai/api/v1');
        break;
      case 'anthropic':
        setBaseUrl('https://api.anthropic.com');
        break;
      case 'openai':
        setBaseUrl('https://api.openai.com/v1');
        break;
      case 'gemini':
        setBaseUrl('https://generativelanguage.googleapis.com/v1beta/openai');
        break;
      case 'ollama':
        setBaseUrl('http://127.0.0.1:11434');
        break;
      case 'lmstudio':
        setBaseUrl('http://127.0.0.1:1234');
        break;
      case 'omniroute':
        setBaseUrl('http://127.0.0.1:20128');
        break;
    }
  };

  const toggleSlot = (agentKey: string) => {
    if (selectedSlots.includes(agentKey)) {
      if (selectedSlots.length > 1) {
        setSelectedSlots(selectedSlots.filter((k) => k !== agentKey));
      }
    } else {
      setSelectedSlots([...selectedSlots, agentKey]);
    }
  };

  const handleTestConnection = () => {
    if (onTestProvider) {
      onTestProvider({
        type: providerType,
        baseUrl: baseUrl.trim(),
        apiKey: apiKey.trim(),
      });
    }
  };

  const saveProviderIfNeeded = () => {
    if (!onSaveProvider) return;
    if (providerConfig?.authMethod === 'oauth' && !apiKey.trim()) return;
    if (apiKey.trim() || providerType === 'ollama' || providerType === 'lmstudio' || providerType === 'omniroute') {
      onSaveProvider({
        type: providerType,
        baseUrl: baseUrl.trim(),
        apiKey: apiKey.trim(),
        authMethod: providerType === 'ollama' || providerType === 'lmstudio' ? 'local' : 'apikey',
      });
    }
  };

  const handleNextStep = () => {
    if (step === 1) saveProviderIfNeeded();
    setStep((s) => Math.min(4, s + 1) as any);
  };

  const handleFinish = () => {
    saveProviderIfNeeded();
    onComplete(selectedMode, selectedSlots, harnessMap);
  };

  const DEFAULT_CLIS: DetectedCliItem[] = [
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
  ];
  const detectedClis = systemScanReport?.clis && systemScanReport.clis.length > 0 ? systemScanReport.clis : DEFAULT_CLIS;
  const installedCliIds = new Set(detectedClis.filter((c) => c.installed).map((c) => c.id));
  const isOAuthConnected = providerConfig?.authMethod === 'oauth';

  const handleCreateCustomHarness = () => {
    if (!customName.trim() || !onAddCustomHarness) return;
    const id = `custom-${customName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    onAddCustomHarness({
      id,
      name: customName.trim(),
      kind: customKind,
      command: customKind === 'cli' ? customCommand.trim() : undefined,
      argsTemplate: customKind === 'cli' ? customArgs.trim() || '{prompt}' : undefined,
      baseUrl: customKind === 'http' ? customUrl.trim() : undefined,
      model: customKind === 'http' ? customModel.trim() : undefined,
    });
    setCustomName('');
    setCustomCommand('');
    setShowCustomForm(false);
  };

  return (
    <div className="onboarding-overlay" onClick={(e) => e.stopPropagation()}>
      <div className="onboarding-modal-container">
        {/* Top Header Bar */}
        <div className="onboarding-top-header">
          <div className="onboarding-header-left">
            <AgentoLogo size={20} className="mr-2" />
            <span className="brand-title">Agento Setup Wizard</span>
            <div className="mode-tag-pill">
              <span>Step {step} of 4</span>
            </div>
          </div>

          <div className="onboarding-header-right">
            <button
              className="btn-header-reload"
              onClick={onClose}
              title="Skip for now — you can reopen Setup anytime from the top banner or Settings"
            >
              <span>Skip for Now</span>
            </button>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="onboarding-main-content">
          {/* STEP 1: Connect Auth & Provider (OAuth + Local + API Key) */}
          {step === 1 && (
            <div className="onboarding-step-view animate-fade-in">
              <div className="step-hero-section">
                <div className="step-hero-icon-box">
                  <Key size={48} className="text-almost-white" />
                </div>
                <h1 className="step-title">Connect Authentication &amp; Models</h1>
                <p className="step-description">
                  Sign in with one click via OAuth, use a free local model (Ollama), or paste an API key.
                </p>
              </div>

              <div className="step-content-panel">
                {/* One-Click OAuth Row */}
                <div className="oauth-cards-row">
                  <button
                    type="button"
                    className={`oauth-action-card ${
                      providerConfig?.type === 'github-models' && isOAuthConnected ? 'is-connected' : ''
                    }`}
                    disabled={isOAuthPending}
                    onClick={() => onStartOAuth?.('github-models')}
                  >
                    <LogIn size={16} className="text-cyan shrink-0" />
                    <div className="oauth-card-text">
                      <span className="oauth-card-title">
                        {providerConfig?.type === 'github-models' && isOAuthConnected
                          ? `GitHub OAuth (${providerConfig.accountLabel || 'Connected'})`
                          : 'Sign in with GitHub (OAuth)'}
                      </span>
                      <span className="oauth-card-sub">
                        Uses your Cursor / VS Code GitHub login for GPT-4o, o3-mini &amp; DeepSeek-R1
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    className={`oauth-action-card ${
                      providerConfig?.type === 'openrouter' && isOAuthConnected ? 'is-connected' : ''
                    }`}
                    disabled={isOAuthPending}
                    onClick={() => onStartOAuth?.('openrouter')}
                  >
                    <Globe size={16} className="text-cyan shrink-0" />
                    <div className="oauth-card-text">
                      <span className="oauth-card-title">
                        {providerConfig?.type === 'openrouter' && isOAuthConnected
                          ? 'OpenRouter OAuth Connected'
                          : 'Sign in with OpenRouter (OAuth)'}
                      </span>
                      <span className="oauth-card-sub">
                        1-click browser PKCE auth for Claude 3.7, GPT-4o, Gemini 2.5 &amp; Llama
                      </span>
                    </div>
                  </button>
                </div>

                {oauthResult && (
                  <div
                    className={`oauth-feedback-banner ${oauthResult.ok ? 'ok' : 'err'}`}
                  >
                    {oauthResult.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
                    <span>{oauthResult.message}</span>
                  </div>
                )}

                {/* Direct API / Local Presets */}
                <div className="flex flex-wrap gap-2 mb-3 mt-3">
                  {[
                    { id: 'openrouter', label: 'OpenRouter Key', note: 'Multi-model API' },
                    { id: 'anthropic', label: 'Anthropic Direct', note: 'Claude 3.7 / 3.5' },
                    { id: 'openai', label: 'OpenAI Direct', note: 'GPT-4o, o3-mini' },
                    { id: 'gemini', label: 'Google Gemini', note: 'Gemini 2.5' },
                    { id: 'ollama', label: 'Ollama Local', note: 'Free & Offline' },
                    { id: 'lmstudio', label: 'LM Studio', note: 'Localhost:1234' },
                  ].map((p) => {
                    const isSelected = providerType === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => selectProviderPreset(p.id as ProviderType)}
                        className={`px-3 py-2 rounded text-left transition-all border ${
                          isSelected
                            ? 'bg-cyan-950/40 border-cyan-400 text-cyan-200'
                            : 'bg-black/30 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                        style={{ minWidth: '150px', flex: '1 1 calc(33.333% - 8px)' }}
                      >
                        <div className="text-xs font-semibold flex items-center justify-between">
                          <span>{p.label}</span>
                          {isSelected && <span className="text-cyan">✓</span>}
                        </div>
                        <div className="text-[10.5px] text-muted mt-0.5">{p.note}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Provider Credentials Form */}
                <div className="step-card-box" style={{ background: 'rgba(15, 29, 36, 0.65)', padding: '14px' }}>
                  <div className="flex flex-col gap-2.5">
                    <div>
                      <label className="text-xs font-semibold text-slate-300 block mb-1">Endpoint URL</label>
                      <input
                        type="text"
                        value={baseUrl}
                        onChange={(e) => setBaseUrl(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs rounded bg-black/40 border border-slate-700 text-almost-white focus:border-cyan-400 focus:outline-none"
                      />
                    </div>

                    {providerType !== 'ollama' && providerType !== 'lmstudio' && (
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-semibold text-slate-300">API Key</label>
                          <span className="text-[10px] text-muted font-mono">
                            Encrypted in OS Keychain (SecretStorage)
                          </span>
                        </div>
                        <div className="relative flex items-center">
                          <input
                            type={showApiKey ? 'text' : 'password'}
                            value={apiKey}
                            onChange={(e) => setApiKey(e.target.value)}
                            placeholder={
                              providerType === 'openrouter'
                                ? 'sk-or-v1-... (or use OpenRouter OAuth above)'
                                : providerType === 'anthropic'
                                ? 'sk-ant-api03-...'
                                : providerType === 'openai'
                                ? 'sk-proj-...'
                                : 'Paste API key...'
                            }
                            className="w-full px-3 py-1.5 pr-10 text-xs rounded bg-black/40 border border-slate-700 text-almost-white focus:border-cyan-400 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowApiKey(!showApiKey)}
                            className="absolute right-2.5 text-muted hover:text-white"
                          >
                            {showApiKey ? <EyeOff size={14} /> : <Eye size={14} />}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                      <button
                        type="button"
                        onClick={handleTestConnection}
                        disabled={isTestingProvider}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs bg-cyan-600 hover:bg-cyan-500 text-white font-medium disabled:opacity-50"
                      >
                        <RefreshCw size={13} className={isTestingProvider ? 'animate-spin' : ''} />
                        <span>{isTestingProvider ? 'Testing...' : 'Test Connection'}</span>
                      </button>

                      {providerTestResult && (
                        <div
                          className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded border ${
                            providerTestResult.ok
                              ? 'bg-green-950/40 border-green-800 text-green-400'
                              : 'bg-amber-950/40 border-amber-800 text-amber-300'
                          }`}
                        >
                          {providerTestResult.ok ? <CheckCircle2 size={13} /> : <AlertCircle size={13} />}
                          <span className="truncate max-w-[300px]">{providerTestResult.message}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Coding Agent CLI Harnesses */}
          {step === 2 && (
            <div className="onboarding-step-view animate-fade-in">
              <div className="step-hero-section">
                <div className="step-hero-icon-box">
                  <Terminal size={48} className="text-almost-white" />
                </div>
                <h1 className="step-title">Coding Agent CLI Harnesses</h1>
                <p className="step-description">
                  Optional: run panels using your existing subscription CLIs (Claude Code, Codex, Gemini CLI, Cursor Agent, OpenCode, Aider) with 1-click terminal OAuth.
                </p>
              </div>

              <div className="step-content-panel">
                <div className="cli-harness-grid">
                  {detectedClis.map((cli) => (
                    <div key={cli.id} className={`cli-harness-card ${cli.installed ? 'installed' : ''}`}>
                      <div className="cli-harness-top">
                        <div className="flex items-center gap-1.5">
                          {cli.installed ? (
                            <CheckCircle2 size={14} className="text-green-400 shrink-0" />
                          ) : (
                            <AlertCircle size={14} className="text-slate-500 shrink-0" />
                          )}
                          <span className="cli-harness-name">{cli.name}</span>
                        </div>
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
                          <LogIn size={11} />
                          <span>Sign in via Terminal</span>
                        </button>
                      )}
                    </div>
                  ))}
                  {customHarnesses.map((ch) => (
                    <div key={ch.id} className="cli-harness-card installed">
                      <div className="cli-harness-top">
                        <span className="cli-harness-name">{ch.name}</span>
                        <span className="cli-harness-badge ok">Custom {ch.kind.toUpperCase()}</span>
                      </div>
                      <div className="cli-harness-meta">
                        {ch.kind === 'cli' ? `${ch.command} ${ch.argsTemplate || '{prompt}'}` : ch.baseUrl}
                      </div>
                    </div>
                  ))}
                </div>

                {onAddCustomHarness && (
                  <div style={{ marginTop: '12px' }}>
                    {!showCustomForm ? (
                      <button type="button" className="btn-recovery" onClick={() => setShowCustomForm(true)}>
                        + Add Custom / Local CLI or Endpoint
                      </button>
                    ) : (
                      <div className="step-card-box" style={{ background: 'rgba(15, 29, 36, 0.75)', padding: '12px', marginTop: '6px' }}>
                        <div className="flex flex-wrap gap-2 mb-2">
                          <input
                            type="text"
                            placeholder="Harness Name (e.g. Goose CLI)"
                            value={customName}
                            onChange={(e) => setCustomName(e.target.value)}
                            className="settings-input small"
                            style={{ flex: 1, minWidth: '150px' }}
                          />
                          <select
                            value={customKind}
                            onChange={(e) => setCustomKind(e.target.value as 'cli' | 'http')}
                            className="panel-harness-select"
                          >
                            <option value="cli">Local CLI Binary</option>
                            <option value="http">Local / Remote HTTP Endpoint</option>
                          </select>
                        </div>
                        {customKind === 'cli' ? (
                          <div className="flex flex-wrap gap-2 mb-2">
                            <input
                              type="text"
                              placeholder="Command (e.g. goose or /usr/local/bin/my-agent)"
                              value={customCommand}
                              onChange={(e) => setCustomCommand(e.target.value)}
                              className="settings-input small"
                              style={{ flex: 1 }}
                            />
                            <input
                              type="text"
                              placeholder="Args template (e.g. run --text {prompt})"
                              value={customArgs}
                              onChange={(e) => setCustomArgs(e.target.value)}
                              className="settings-input small"
                              style={{ flex: 1 }}
                            />
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2 mb-2">
                            <input
                              type="text"
                              placeholder="Base URL (e.g. http://127.0.0.1:8080/v1)"
                              value={customUrl}
                              onChange={(e) => setCustomUrl(e.target.value)}
                              className="settings-input small"
                              style={{ flex: 1 }}
                            />
                            <input
                              type="text"
                              placeholder="Model ID"
                              value={customModel}
                              onChange={(e) => setCustomModel(e.target.value)}
                              className="settings-input small"
                              style={{ width: '150px' }}
                            />
                          </div>
                        )}
                        <div className="flex gap-2">
                          <button type="button" className="btn-recovery primary" onClick={handleCreateCustomHarness}>
                            Save Custom Harness
                          </button>
                          <button type="button" className="btn-recovery" onClick={() => setShowCustomForm(false)}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: Configure Panels & Assign Harnesses */}
          {step === 3 && (
            <div className="onboarding-step-view animate-fade-in">
              <div className="step-hero-section">
                <div className="step-hero-icon-box">
                  <Users size={48} className="text-almost-white" />
                </div>
                <h1 className="step-title">Configure Panels &amp; Harnesses</h1>
                <p className="step-description">
                  Choose Independent or Team Mode, select active panels, and assign each panel to OAuth/API or a CLI harness.
                </p>
              </div>

              <div className="step-content-panel">
                <div className="step3-modes-grid mb-3">
                  <div
                    className={`step3-mode-card ${selectedMode === 'independent' ? 'is-selected' : ''}`}
                    onClick={() => setSelectedMode('independent')}
                  >
                    <div className="card-top-header">
                      <div className="mode-radio-circle">
                        {selectedMode === 'independent' && <div className="radio-dot" />}
                      </div>
                      <h4 className="mode-card-title">Independent Specialist</h4>
                    </div>
                    <p className="mode-card-body">Each panel runs independently; route tasks anytime via @agent.</p>
                  </div>

                  <div
                    className={`step3-mode-card ${selectedMode === 'team' ? 'is-selected' : ''}`}
                    onClick={() => setSelectedMode('team')}
                  >
                    <div className="card-top-header">
                      <div className="mode-radio-circle">
                        {selectedMode === 'team' && <div className="radio-dot" />}
                      </div>
                      <h4 className="mode-card-title">Autonomous Team</h4>
                    </div>
                    <p className="mode-card-body">Lead agent decomposes goals, delegates subtasks, and supports Broadcast.</p>
                  </div>
                </div>

                <div className="agents-selection-stack">
                  <div className="agents-stack-header">
                    <span className="text-xs uppercase font-semibold text-muted tracking-wider">
                      Active Panels &amp; Harness Routing ({selectedSlots.length} Selected)
                    </span>
                  </div>

                  <div className="panel-harness-list">
                    {STARTER_AGENTS.map((agent) => {
                      const isSelected = selectedSlots.includes(agent.key);
                      const chosenHarness = harnessMap[agent.key] || 'api';
                      return (
                        <div key={agent.key} className={`panel-harness-row ${isSelected ? 'is-active' : ''}`}>
                          <button
                            type="button"
                            className="panel-harness-toggle"
                            onClick={() => toggleSlot(agent.key)}
                          >
                            {isSelected ? (
                              <CheckCircle2 size={14} className="text-cyan shrink-0" />
                            ) : (
                              <Shield size={14} className="text-slate-600 shrink-0" />
                            )}
                            <span className="chip-name">{agent.name}</span>
                            <span className="chip-runtime">({agent.role})</span>
                          </button>

                          <select
                            className="panel-harness-select"
                            value={chosenHarness}
                            onChange={(e) =>
                              setHarnessMap((prev) => ({
                                ...prev,
                                [agent.key]: e.target.value as AgentHarnessId,
                              }))
                            }
                          >
                            {HARNESS_OPTIONS.map((opt) => {
                              const installed = !opt.cliId || installedCliIds.has(opt.cliId);
                              return (
                                <option key={opt.id} value={opt.id}>
                                  {opt.label}
                                  {opt.cliId ? (installed ? ' ✓' : ' (not installed)') : ''}
                                </option>
                              );
                            })}
                            {customHarnesses.map((ch) => (
                              <option key={ch.id} value={ch.id}>
                                Custom: {ch.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>

                  {onAddCustomAgent && (
                    <div className="flex flex-wrap gap-2 mt-3 pt-2 border-t border-slate-800">
                      <input
                        type="text"
                        placeholder="Add custom agent panel (e.g. Security, Docs)..."
                        value={newAgentName}
                        onChange={(e) => setNewAgentName(e.target.value)}
                        className="settings-input small"
                        style={{ flex: 1, minWidth: '180px' }}
                      />
                      <select
                        value={newAgentHarness}
                        onChange={(e) => setNewAgentHarness(e.target.value as AgentHarnessId)}
                        className="panel-harness-select"
                      >
                        {HARNESS_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>{opt.label}</option>
                        ))}
                        {customHarnesses.map((ch) => (
                          <option key={ch.id} value={ch.id}>Custom: {ch.name}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn-recovery primary"
                        onClick={() => {
                          if (!newAgentName.trim()) return;
                          onAddCustomAgent(newAgentName.trim(), 'Custom Agent', newAgentHarness);
                          setNewAgentName('');
                        }}
                      >
                        + Add Panel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Review & Launch */}
          {step === 4 && (
            <div className="onboarding-step-view animate-fade-in">
              <div className="step-hero-section">
                <div className="step-hero-icon-box">
                  <LayoutGrid size={48} className="text-almost-white" />
                </div>
                <h1 className="step-title">Ready to Launch Agento</h1>
                <p className="step-description">
                  You can change providers, OAuth sessions, or per-panel CLI harnesses anytime in Settings.
                </p>
              </div>

              <div className="step-content-panel">
                <div className="step4-summary-card">
                  <div className="summary-card-row">
                    <CheckCircle2 size={16} className="summary-check-icon" />
                    <span className="summary-label-col">Auth / Provider</span>
                    <span className="summary-value-col">
                      {isOAuthConnected
                        ? `${providerConfig?.type?.toUpperCase()} (OAuth · ${providerConfig?.accountLabel || 'Connected'})`
                        : `${providerType.toUpperCase()} (${baseUrl})`}
                    </span>
                  </div>

                  <div className="summary-card-row">
                    <CheckCircle2 size={16} className="summary-check-icon" />
                    <span className="summary-label-col">Operating Mode</span>
                    <span className="summary-value-col">
                      {selectedMode === 'team' ? 'Autonomous Team' : 'Independent Specialist'}
                    </span>
                  </div>

                  <div className="summary-card-row">
                    <CheckCircle2 size={16} className="summary-check-icon" />
                    <span className="summary-label-col">Active Panels</span>
                    <span className="summary-value-col">
                      {selectedSlots
                        .map((k) => `${k.charAt(0).toUpperCase() + k.slice(1)} [${harnessMap[k] || 'api'}]`)
                        .join(', ')}
                    </span>
                  </div>

                  <div className="summary-card-row">
                    <Bot size={16} className="summary-check-icon" />
                    <span className="summary-label-col">Shortcut</span>
                    <span className="summary-value-col">Cmd+Option+N / Ctrl+Alt+N</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Navigation Strip */}
        <div className="onboarding-bottom-bar">
          <button
            type="button"
            className={`btn-onboarding-nav btn-nav-back ${step === 1 ? 'is-disabled' : ''}`}
            onClick={() => step > 1 && setStep((s) => (s - 1) as any)}
            disabled={step === 1}
          >
            <ArrowLeft size={12} className="mr-1" />
            <span>Back</span>
          </button>

          <div className="onboarding-step-numbers">
            {[1, 2, 3, 4].map((s) => (
              <button
                key={s}
                type="button"
                className={`step-number-btn ${step === s ? 'is-active' : ''}`}
                onClick={() => setStep(s as any)}
              >
                {s}
              </button>
            ))}
          </div>

          {step < 4 ? (
            <button
              type="button"
              className="btn-onboarding-nav btn-nav-next"
              onClick={handleNextStep}
            >
              <span>Next</span>
              <ArrowRight size={12} className="ml-1" />
            </button>
          ) : (
            <button
              type="button"
              className="btn-onboarding-nav btn-nav-launch-agento"
              onClick={handleFinish}
            >
              <span>Launch Agento</span>
              <ArrowRight size={12} className="ml-1" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
