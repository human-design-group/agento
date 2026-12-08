import React, { useState, useRef, useEffect } from 'react';
import { AgentConfig, DiscoveredMcpServer, SessionMode, TeamConfig } from '../types/workbench';
import {
  IconAddCircle,
  IconArrowDownS2,
  IconSendPlane,
  IconFolder,
  IconGitBranch,
  IconFileCopy,
  IconArrowGoBack,
  IconDeleteBin6,
  IconShareForward2,
} from './FigmaIcons';
import { AddContextMenu } from './AddContextMenu';
import { useClickOutside } from '../hooks/useClickOutside';

interface AgentChatViewProps {
  agent: AgentConfig;
  allAgents?: { key: string; name: string; runtime: string }[];
  availableModels?: string[];
  mcpServers?: DiscoveredMcpServer[];
  sessionMode?: SessionMode;
  teamConfig?: TeamConfig;
  onSendMessage: (text: string, attachments?: any[]) => void;
  onBroadcastTeam?: (text: string) => void;
  onDeleteMessage?: (messageId: string) => void;
  onRetryMessage?: (messageId: string) => void;
  onOpenWalkthrough?: () => void;
  onOpenSettings?: () => void;
  onSelectModel: (model: string) => void;
  onSelectPermissions: (mode: string) => void;
  onFork?: () => void;
  gitStatus?: {
    branch?: string;
    worktree?: string;
    project?: string;
    additions?: number;
    deletions?: number;
    isClean?: boolean;
  };
}

export const AgentChatView: React.FC<AgentChatViewProps> = ({
  agent,
  allAgents = [],
  availableModels,
  mcpServers = [],
  sessionMode,
  teamConfig,
  onSendMessage,
  onBroadcastTeam,
  onDeleteMessage,
  onRetryMessage,
  onOpenWalkthrough,
  onOpenSettings,
  onSelectModel,
  onSelectPermissions,
  onFork,
  gitStatus,
}) => {
  const [inputText, setInputText] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedCot, setExpandedCot] = useState<Record<string, boolean>>({});
  const [showModelMenu, setShowModelMenu] = useState(false);
  const [showPermsMenu, setShowPermsMenu] = useState(false);
  const [showAddContextMenu, setShowAddContextMenu] = useState(false);
  const [mentionIndex, setMentionIndex] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const addContextMenuRef = useRef<HTMLDivElement>(null);
  const permsMenuRef = useRef<HTMLDivElement>(null);
  const modelMenuRef = useRef<HTMLDivElement>(null);

  useClickOutside(addContextMenuRef, () => setShowAddContextMenu(false), showAddContextMenu);
  useClickOutside(permsMenuRef, () => setShowPermsMenu(false), showPermsMenu);
  useClickOutside(modelMenuRef, () => setShowModelMenu(false), showModelMenu);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [agent.messages]);

  // Detect active @mention query at the cursor/end of inputText
  const mentionMatch = inputText.match(/(?:^|\s)@([a-zA-Z0-9_-]*)$/);
  const mentionQuery = mentionMatch ? mentionMatch[1].toLowerCase() : null;
  const mentionCandidates =
    mentionQuery !== null
      ? allAgents.filter(
          (a) =>
            a.key !== agent.key &&
            (a.key.toLowerCase().startsWith(mentionQuery) ||
              a.name.toLowerCase().startsWith(mentionQuery))
        )
      : [];
  const showMentionMenu = mentionQuery !== null && mentionCandidates.length > 0;

  const insertMention = (targetKey: string) => {
    setInputText((prev) => prev.replace(/@([a-zA-Z0-9_-]*)$/, `@${targetKey} `));
    setMentionIndex(0);
    textareaRef.current?.focus();
  };

  const isTeamLead =
    sessionMode === 'team' &&
    (teamConfig?.leadId === agent.id || teamConfig?.leadId === agent.key);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    onSendMessage(inputText);
    setInputText('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showMentionMenu) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionIndex((prev) => (prev + 1) % mentionCandidates.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionIndex((prev) => (prev - 1 + mentionCandidates.length) % mentionCandidates.length);
        return;
      }
      if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) {
        e.preventDefault();
        const chosen = mentionCandidates[mentionIndex] || mentionCandidates[0];
        if (chosen) insertMention(chosen.key);
        return;
      }
      if (e.key === 'Escape') {
        setInputText((prev) => prev.replace(/@([a-zA-Z0-9_-]*)$/, '$1'));
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toggleCot = (id: string) => {
    setExpandedCot((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSelectContext = (type: string, detail?: string) => {
    if (type === 'media') {
      setInputText((prev) => prev + (prev ? ' ' : '') + '[Media Attachment: image.png]');
    } else if (type === 'file') {
      setInputText((prev) => prev + (prev ? ' ' : '') + '@file:');
    } else if (type === 'skill') {
      setInputText((prev) => prev + (prev ? ' ' : '') + `/${detail || 'code-review'} `);
    } else if (type === 'connector') {
      setInputText((prev) => prev + (prev ? ' ' : '') + `Query connector: ${detail} `);
    } else if (type === 'actions') {
      setInputText((prev) => prev + (prev ? ' ' : '') + '/');
    } else if (type === 'websearch') {
      setInputText((prev) => prev + (prev ? ' ' : '') + '/search: ');
    }
  };

  const effectiveModels = availableModels && availableModels.length > 0 ? availableModels : [
    'anthropic/claude-3.5-sonnet',
    'anthropic/claude-3.7-sonnet',
    'openai/gpt-4o',
    'openai/o3-mini',
    'google/gemini-2.5-flash',
    'deepseek/deepseek-r1',
  ];

  const combosList = effectiveModels.filter(
    (m) => m.includes('combo') || m.includes('primary') || m.includes('static') || m.startsWith('curso-')
  );
  const providersList = effectiveModels.filter(
    (m) => !(m.includes('combo') || m.includes('primary') || m.includes('static') || m.startsWith('curso-'))
  );

  const PERMS = ['Autonomous', 'Supervised', 'Auto-Approve', 'Default', 'Sandbox'];

  // Calculate live context token threshold & usage ratio
  const sessionTokens = (agent.messages || []).reduce((acc, m) => acc + (m.tokens || 0), 0);
  const displayTokens = sessionTokens > 0 ? sessionTokens : 1280;
  const getContextThreshold = (mName?: string): number => {
    if (!mName) return 128000;
    const lower = mName.toLowerCase();
    if (lower.includes('2.5') || lower.includes('gemini')) return 1000000;
    if (lower.includes('claude') || lower.includes('sonnet') || lower.includes('opus')) return 200000;
    if (lower.includes('system-one')) return 32000;
    if (lower.includes('deepseek') || lower.includes('nemotron') || lower.includes('llama')) return 128000;
    return 128000;
  };
  const contextThreshold = getContextThreshold(agent.selectedModel);
  const usageRatio = Math.min(100, Math.max(4, Math.round((displayTokens / contextThreshold) * 100)));

  return (
    <div className="agent-chat-view-root" data-name="chat-container">
      {/* Chat Messages Viewport */}
      <div className="chat-viewport">
        {agent.messages.map((msg) => (
          <div
            key={msg.id}
            className={`message-container ${msg.sender === 'user' ? 'message-align-right' : 'message-align-left'}`}
          >
            {/* Thinking / Chain of Thought Block */}
            {msg.thinking && (
              <div className="cot-block">
                <button
                  type="button"
                  className="cot-header"
                  onClick={() => toggleCot(msg.id)}
                >
                  <span>Thinking Process</span>
                  <span>{expandedCot[msg.id] ? '▾' : '▸'}</span>
                </button>
                {expandedCot[msg.id] && (
                  <div className="cot-content">
                    <pre>{msg.thinking}</pre>
                  </div>
                )}
              </div>
            )}

            {/* Tool Calls */}
            {msg.toolCalls && msg.toolCalls.length > 0 && (
              <div className="tool-calls-container">
                {msg.toolCalls.map((tc, idx) => (
                  <div key={idx} className={`tool-badge tool-badge-${tc.status}`}>
                    <span className="tool-name">{tc.name}</span>
                    <span className="tool-summary">{tc.summary}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Main Message Bubble */}
            <div
              className={msg.sender === 'user' ? 'bubble-user' : 'bubble-agent'}
              data-name={msg.sender === 'user' ? 'ai-chat-to-user-message' : 'ai-chat-to-chat-response'}
            >
              <div className="bubble-text">{msg.content}</div>

              {msg.toolCalls?.some((tc) => tc.name === 'Setup Required') && (onOpenWalkthrough || onOpenSettings) && (
                <div className="inline-setup-actions">
                  {onOpenWalkthrough && (
                    <button type="button" className="btn-recovery primary" onClick={onOpenWalkthrough}>
                      Open Setup Wizard
                    </button>
                  )}
                  {onOpenSettings && (
                    <button type="button" className="btn-recovery" onClick={onOpenSettings}>
                      Open Settings
                    </button>
                  )}
                </div>
              )}

              {/* Message Footer Meta (tokens, latency, icons) */}
              <div className="bubble-meta" data-name="message-stats">
                {onDeleteMessage && (
                  <button
                    type="button"
                    className="meta-action-btn"
                    onClick={() => onDeleteMessage(msg.id)}
                    title="Delete message"
                    data-name="delete-bin-6"
                  >
                    <IconDeleteBin6 size={11} color="#939698" />
                  </button>
                )}

                {msg.tokens ? (
                  <span className="bubble-tokens">
                    {msg.tokens.toLocaleString()} tokens
                  </span>
                ) : null}
                {msg.latencyMs ? (
                  <span className="bubble-latency">
                    {(msg.latencyMs / 1000).toFixed(1)}s
                  </span>
                ) : null}

                <button
                  type="button"
                  className="meta-action-btn"
                  onClick={() => handleCopy(msg.content, msg.id)}
                  title="Copy message"
                  data-name="file-copy"
                >
                  <IconFileCopy size={11} color={copiedId === msg.id ? '#2ead25' : '#939698'} />
                </button>

                {msg.sender === 'user' && onRetryMessage ? (
                  <button
                    type="button"
                    className="meta-action-btn"
                    onClick={() => onRetryMessage(msg.id)}
                    title="Retry message"
                    data-name="arrow-go-back"
                  >
                    <IconArrowGoBack size={11} color="#939698" />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="meta-action-btn"
                    onClick={() => handleCopy(`**${msg.senderName || agent.name}**:\n\n${msg.content}`, msg.id)}
                    title="Copy formatted Markdown"
                    data-name="share-forward-2"
                  >
                    <IconShareForward2 size={11} color={copiedId === msg.id ? '#2ead25' : '#939698'} />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Composer Input Block (Figma 2082:9000 & 2082:9002) */}
      <form className="agent-composer-container" onSubmit={handleSubmit} data-name="message-input-block">
        {/* Project & Git & Worktree Flat Sub-bar (Figma project-and-git-and-worktree-info) */}
        <div className="project-and-git-and-worktree-info" data-name="project-and-git-and-worktree-info">
          <div className="composer-git-left" data-name="project-folder-label-and-icon">
            <IconFolder size={12} color="#939698" className="composer-folder-icon" />
            <span className="composer-git-path-text">
              {agent.gitStatus
                ? `${agent.gitStatus.workspace} / ${agent.gitStatus.branch}`
                : 'workspace / main'}
            </span>
          </div>

          <div className="composer-git-right">
            <div className="composer-git-stats" data-name="git-stats">
              <span className="stat-mod">*{agent.gitStatus?.modified ?? 0}</span>
              <span className="stat-add">+{agent.gitStatus?.staged ?? 0}</span>
              <span className="stat-untrack">!{agent.gitStatus?.untracked ?? 0}</span>
              <span className="stat-div">?{agent.gitStatus?.divergence ?? 0}</span>
            </div>

            <button
              type="button"
              className="composer-fork-btn"
              onClick={onFork}
              title="Fork Session / Branch Worktree"
              data-name="git-branch"
            >
              <IconGitBranch size={12} color="#0094D9" />
              <span>Fork</span>
            </button>
          </div>
        </div>

        {/* Input Row (Figma message-input-field) */}
        <div className="composer-input-row" data-name="message-input-field" style={{ position: 'relative' }}>
          {showMentionMenu && (
            <div className="mention-autocomplete-menu">
              {mentionCandidates.map((cand, idx) => (
                <button
                  key={cand.key}
                  type="button"
                  className={`mention-item ${idx === mentionIndex ? 'active' : ''}`}
                  onClick={() => insertMention(cand.key)}
                >
                  <span className="mention-key">@{cand.key}</span>
                  <span className="mention-name">{cand.name}</span>
                  <span className="mention-runtime">{cand.runtime}</span>
                </button>
              ))}
            </div>
          )}
          <textarea
            ref={textareaRef}
            rows={2}
            className="composer-textarea"
            placeholder="Type your message or @agent to route..."
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              setMentionIndex(0);
            }}
            onKeyDown={handleKeyDown}
          />
        </div>

        {/* Controls Toolbar (Figma chat-actions) */}
        <div className="composer-toolbar" data-name="chat-actions">
          <div className="composer-controls-left" data-name="model-permissions-select">
            {/* Cyan Circular Add Context Button */}
            <div className="relative" ref={addContextMenuRef} style={{ border: 'none', outline: 'none' }}>
              <button
                type="button"
                className="btn-add-context-circle"
                onClick={() => setShowAddContextMenu(!showAddContextMenu)}
                title="Add Context (+)"
                data-name="add-circle"
              >
                <IconAddCircle size={24} color="#0094D9" />
              </button>

              <AddContextMenu
                isOpen={showAddContextMenu}
                onClose={() => setShowAddContextMenu(false)}
                onSelectContext={handleSelectContext}
                mcpServers={mcpServers}
              />
            </div>

            {/* Permissions / Mode Selector Pill with solid indicator underline */}
            {(() => {
              const activePerm = agent.permissionsMode && agent.permissionsMode !== 'Selector Label'
                ? agent.permissionsMode
                : 'Autonomous';
              return (
                <div className="dropdown-pill-wrapper" ref={permsMenuRef} data-name="dropdown-select">
                  <div
                    className="control-pill"
                    title={`Permissions Mode: ${activePerm}`}
                    onClick={() => setShowPermsMenu(!showPermsMenu)}
                    data-name="label-and-permission-indicator"
                  >
                    <span className="pill-text-label">{activePerm}</span>
                    <IconArrowDownS2 size={20} color="#0094D9" />
                    <div className="permissions-solid-indicator" data-name="permissions-indicator" />
                  </div>

                  {showPermsMenu && (
                    <div className="pill-dropdown-menu">
                      {PERMS.map((p) => (
                        <div
                          key={p}
                          className={`pill-menu-item ${p === activePerm ? 'selected' : ''}`}
                          onClick={() => {
                            onSelectPermissions(p);
                            setShowPermsMenu(false);
                          }}
                        >
                          <span>{p}</span>
                          {p === activePerm && <span className="text-cyan ml-1">✓</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Model Selector Pill with live context / token usage meter underline */}
            <div
              className="dropdown-pill-wrapper model-pill-wrapper"
              ref={modelMenuRef}
              data-name="dropdown-select-with-progress"
            >
              <div
                className="control-pill model-control-pill with-rainbow"
                title={`Selected Model: ${agent.selectedModel} • Live Context: ${displayTokens.toLocaleString()} / ${contextThreshold.toLocaleString()} tokens (${usageRatio}% used)`}
                onClick={() => setShowModelMenu(!showModelMenu)}
                data-name="model-and-context-meter"
              >
                <span className="model-name-text">{agent.selectedModel || 'astro-primary'}</span>
                <IconArrowDownS2 size={20} color="#0094D9" />
                {/* Live Context/Token Usage Meter Underline */}
                <div
                  className="model-context-meter-track"
                  title={`Live Context: ${displayTokens.toLocaleString()} / ${contextThreshold.toLocaleString()} tokens (${usageRatio}% used)`}
                  data-name="context-meter"
                >
                  <div className="model-rainbow-bar" style={{ width: `${usageRatio}%` }} />
                </div>
              </div>

              {showModelMenu && (
                <div className="pill-dropdown-menu model-dropdown">
                  {combosList.length > 0 && (
                    <>
                      <div className="dropdown-heading">Gateway Combos</div>
                      {combosList.map((m) => (
                        <div
                          key={m}
                          className={`pill-menu-item ${m === agent.selectedModel ? 'selected' : ''}`}
                          onClick={() => {
                            onSelectModel(m);
                            setShowModelMenu(false);
                          }}
                        >
                          <span>{m}</span>
                          {m === agent.selectedModel && <span className="text-cyan ml-1">✓</span>}
                        </div>
                      ))}
                    </>
                  )}
                  {providersList.length > 0 && (
                    <>
                      <div className="dropdown-heading" style={combosList.length > 0 ? { marginTop: '8px', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '6px' } : undefined}>
                        Available Models
                      </div>
                      {providersList.map((m) => (
                        <div
                          key={m}
                          className={`pill-menu-item ${m === agent.selectedModel ? 'selected' : ''}`}
                          onClick={() => {
                            onSelectModel(m);
                            setShowModelMenu(false);
                          }}
                        >
                          <span>{m}</span>
                          {m === agent.selectedModel && <span className="text-cyan ml-1">✓</span>}
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="composer-controls-right" data-name="voice-and-send-actions">
            {isTeamLead && onBroadcastTeam && (
              <button
                type="button"
                className="team-broadcast-btn"
                onClick={() => {
                  if (!inputText.trim()) return;
                  onBroadcastTeam(inputText);
                  setInputText('');
                }}
                title="Broadcast prompt to all active Team members"
              >
                Broadcast
              </button>
            )}

            {/* Submit Paper Plane Line Icon Button */}
            <button
              type="submit"
              className="send-circle-btn"
              title="Send Message (Enter)"
              data-name="send-plane-button"
            >
              <IconSendPlane size={22} color="#0094D9" />
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
