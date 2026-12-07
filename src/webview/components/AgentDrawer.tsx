import React, { useState } from 'react';
import { AgentConfig, DiscoveredMcpServer } from '../types/workbench.js';
import { X, Folder, ChevronRight, ChevronDown, Clock, Calendar, Settings, ExternalLink, MessageSquare, Activity, Globe, Puzzle, LayoutGrid, CheckSquare, RefreshCw } from 'lucide-react';

interface AgentDrawerProps {
  agent: AgentConfig;
  isOpen: boolean;
  onClose: () => void;
  onSelectSession: (sessionId: string) => void;
  onOpenNativeApp: () => void;
  mcpServers?: DiscoveredMcpServer[];
  onRefreshMcp?: () => void;
  systemScanReport?: { clis?: { id: string; name: string; installed: boolean; path?: string }[]; gateways?: { id: string; name: string; url: string; active: boolean }[] } | null;
  workspaceContext?: { workspacePath: string; workspaceName: string } | null;
}

const DRAWER_TABS = [
  { id: 'sessions', label: 'Sessions', icon: MessageSquare },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'portals', label: 'Portals', icon: Globe },
  { id: 'plugins', label: 'CLIs', icon: Puzzle },
  { id: 'apps', label: 'Gateways', icon: LayoutGrid },
  { id: 'workboard', label: 'Workboard', icon: CheckSquare },
];

export const AgentDrawer: React.FC<AgentDrawerProps> = ({
  agent,
  isOpen,
  onClose,
  onSelectSession,
  onOpenNativeApp,
  mcpServers = [],
  onRefreshMcp,
  systemScanReport,
  workspaceContext,
}) => {
  const [activeTab, setActiveTab] = useState('sessions');

  if (!isOpen) return null;

  const activityEvents = (agent.messages || [])
    .filter((m) => (m.toolCalls && m.toolCalls.length > 0) || m.sender === 'system')
    .slice(-10)
    .reverse();

  return (
    <div className="agent-drawer-overlay" onClick={onClose}>
      <div className="agent-drawer-panel" onClick={(e) => e.stopPropagation()}>
        {/* Drawer Header */}
        <div className="drawer-header">
          <div className="drawer-title-group">
            <span className="drawer-agent-name">{agent.name}</span>
            <span className="drawer-subtext">Native Workspace Hub</span>
          </div>
          <button className="icon-button" onClick={onClose} title="Close Panel">
            <X size={15} />
          </button>
        </div>

        {/* Category Tabs (Figma sidebar-content 2090:11585) */}
        <div className="drawer-nav-tabs">
          {DRAWER_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`drawer-tab-btn ${isActive ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={12} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="drawer-body">
          {activeTab === 'sessions' && (
            <>
              {/* Active Session Section */}
              <div className="drawer-section">
                <div className="section-title">
                  <Clock size={12} />
                  <span>Active Session</span>
                </div>
                <div className="session-list">
                  <div
                    className="session-item active"
                    onClick={() => onSelectSession(agent.sessionId)}
                  >
                    <MessageSquare size={11} color="#38bdf8" />
                    <span className="session-item-name">{agent.sessionName}</span>
                    <span className="session-item-tag">Active</span>
                  </div>
                </div>
              </div>

              {/* Workspace Context */}
              <div className="drawer-section">
                <div className="section-title">
                  <Folder size={12} />
                  <span>Open Workspace</span>
                </div>
                <div className="project-list">
                  <div className="project-row">
                    <div className="project-row-left">
                      <Folder size={12} color="#94a3b8" />
                      <span className="project-name">
                        {workspaceContext?.workspaceName || agent.gitStatus?.workspace || 'No Workspace Open'}
                      </span>
                    </div>
                    <span className="project-count">{agent.gitStatus?.branch || 'main'}</span>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'activity' && (
            <div className="drawer-section">
              <div className="section-title">
                <Activity size={12} />
                <span>Live Activity & Tool Calls</span>
              </div>
              <div className="activity-feed">
                {activityEvents.length === 0 ? (
                  <div className="activity-item">
                    <div className="activity-bullet" />
                    <div className="activity-text">
                      <span className="activity-action">No tool calls or delegations yet</span>
                      <span className="activity-time">Send a message or @mention an agent to begin</span>
                    </div>
                  </div>
                ) : (
                  activityEvents.map((m) => (
                    <div key={m.id} className="activity-item">
                      <div className="activity-bullet" />
                      <div className="activity-text">
                        <span className="activity-action">
                          {m.toolCalls && m.toolCalls.length > 0
                            ? m.toolCalls.map((t) => `${t.name}: ${t.summary || t.status}`).join(' · ')
                            : m.content}
                        </span>
                        <span className="activity-time">{m.timestamp}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'portals' && (
            <div className="drawer-section">
              <div className="section-title" style={{ justifyContent: 'space-between' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Globe size={12} />
                  <span>Connected Portals & MCPs ({mcpServers.length})</span>
                </span>
                {onRefreshMcp && (
                  <button
                    type="button"
                    className="drawer-refresh-btn"
                    onClick={onRefreshMcp}
                    title="Refresh MCP server discovery"
                  >
                    <RefreshCw size={11} />
                  </button>
                )}
              </div>
              <div className="portal-list">
                {mcpServers.length === 0 ? (
                  <div className="portal-item">
                    <span className="portal-dot" />
                    <div className="portal-info">
                      <span className="portal-name">No MCP servers detected</span>
                      <span className="portal-desc">
                        Add servers in ~/.cursor/mcp.json, ~/.vscode/mcp.json, or .mcp.json
                      </span>
                    </div>
                  </div>
                ) : (
                  mcpServers.map((srv) => (
                    <div key={srv.name} className={`portal-item ${srv.enabled ? 'active' : ''}`}>
                      <span className={`portal-dot ${srv.enabled ? 'online' : ''}`} />
                      <div className="portal-info">
                        <span className="portal-name">{srv.name}</span>
                        <span className="portal-desc">
                          {srv.description || `${srv.transport} · ${srv.source}`}
                        </span>
                      </div>
                      <span className="portal-status-badge">
                        {srv.isCapabilityBroker ? 'Broker' : srv.enabled ? 'Configured' : 'Disabled'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'plugins' && (
            <div className="drawer-section">
              <div className="section-title">
                <Puzzle size={12} />
                <span>Detected Local CLIs</span>
              </div>
              <div className="plugin-list">
                {(systemScanReport?.clis || []).map((cli) => (
                  <div key={cli.id} className="plugin-item">
                    <Puzzle size={12} color={cli.installed ? '#38bdf8' : '#64748b'} />
                    <span className="plugin-name">{cli.name}</span>
                    <span className="plugin-tag">{cli.installed ? 'Installed' : 'Not Found'}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'apps' && (
            <div className="drawer-section">
              <div className="section-title">
                <LayoutGrid size={12} />
                <span>Local Model Gateways</span>
              </div>
              <div className="app-cards-grid">
                {(systemScanReport?.gateways || []).map((gw) => (
                  <div key={gw.id} className="app-card" onClick={onOpenNativeApp}>
                    <span className="app-title">{gw.name}</span>
                    <span className="app-desc">{gw.active ? `Online · ${gw.url}` : `Offline · ${gw.url}`}</span>
                    <ExternalLink size={10} color={gw.active ? '#22c55e' : '#64748b'} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'workboard' && (
            <div className="drawer-section">
              <div className="section-title">
                <CheckSquare size={12} />
                <span>Team Delegations</span>
              </div>
              <div className="workboard-tasks">
                <div className="workboard-card">
                  <span className="workboard-task-title">Use @agent mentions or Team Mode</span>
                  <span className="workboard-meta">
                    Type @developer or enable Team Mode in the top bar to delegate subtasks across panels.
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Fixed Bottom Settings Bar */}
        <div className="drawer-footer" onClick={onOpenNativeApp} title="Open in Native Application / Browser">
          <div className="footer-left">
            <Settings size={13} color="#94a3b8" />
            <span className="footer-label">Settings & Native App</span>
          </div>
          <ExternalLink size={12} color="#38bdf8" />
        </div>
      </div>
    </div>
  );
};
