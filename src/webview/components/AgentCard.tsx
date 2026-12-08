import React, { useState } from 'react';
import { AgentConfig, DiscoveredMcpServer, SessionMode, TeamConfig } from '../types/workbench';
import { AgentHeader } from './AgentHeader';
import { AgentChatView } from './AgentChatView';
import { AgentDrawer } from './AgentDrawer';

interface AgentCardProps {
  agent: AgentConfig;
  allAgents: { key: string; name: string; runtime: string }[];
  availableModels?: string[];
  mcpServers?: DiscoveredMcpServer[];
  onRefreshMcp?: () => void;
  systemScanReport?: any;
  workspaceContext?: { workspacePath: string; workspaceName: string } | null;
  sessionMode?: SessionMode;
  teamConfig?: TeamConfig;
  slotIndex?: number;
  totalSlots?: number;
  isFocused?: boolean;
  onFocus?: () => void;
  onSwitchAgent?: (newAgentKey: string) => void;
  onSendMessage: (text: string, attachments?: any[]) => void;
  onBroadcastTeam?: (text: string) => void;
  onDeleteMessage?: (messageId: string) => void;
  onRetryMessage?: (messageId: string) => void;
  onOpenWalkthrough?: () => void;
  onOpenSettings?: () => void;
  onSelectModel: (model: string) => void;
  onSelectPermissions: (mode: string) => void;
  onFork: () => void;
  onNewSession: () => void;
  onFindInSession?: (agentId: string) => void;
  onExportSession?: (agentId: string) => void;
  onDuplicateSession?: (agentId: string) => void;
  onClearSession?: (agentId: string) => void;
  onClosePanel?: (agentId: string) => void;
  onDragStart?: (slotIndex: number) => void;
  onDragEnd?: () => void;
}

export const AgentCard: React.FC<AgentCardProps> = ({
  agent,
  allAgents,
  availableModels,
  mcpServers,
  onRefreshMcp,
  systemScanReport,
  workspaceContext,
  sessionMode,
  teamConfig,
  slotIndex,
  totalSlots,
  isFocused,
  onFocus,
  onSwitchAgent,
  onSendMessage,
  onBroadcastTeam,
  onDeleteMessage,
  onRetryMessage,
  onOpenWalkthrough,
  onOpenSettings,
  onSelectModel,
  onSelectPermissions,
  onFork,
  onNewSession,
  onFindInSession,
  onExportSession,
  onDuplicateSession,
  onClearSession,
  onClosePanel,
  onDragStart,
  onDragEnd,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div
      className={`agent-card ${isFocused ? 'agent-card-focused' : ''}`}
      onClick={onFocus}
    >
      <AgentHeader
        agent={agent}
        allAgents={allAgents}
        sessionMode={sessionMode}
        teamConfig={teamConfig}
        slotIndex={slotIndex}
        totalSlots={totalSlots}
        onToggleDrawer={() => setDrawerOpen(true)}
        onSwitchAgent={onSwitchAgent}
        onFork={onFork}
        onNewSession={onNewSession}
        onFindInSession={onFindInSession}
        onExportSession={onExportSession}
        onDuplicateSession={onDuplicateSession}
        onClearSession={onClearSession}
        onClosePanel={onClosePanel}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
      />
      <AgentChatView
        agent={agent}
        allAgents={allAgents}
        availableModels={availableModels}
        mcpServers={mcpServers}
        sessionMode={sessionMode}
        teamConfig={teamConfig}
        onSendMessage={onSendMessage}
        onBroadcastTeam={onBroadcastTeam}
        onDeleteMessage={onDeleteMessage}
        onRetryMessage={onRetryMessage}
        onOpenWalkthrough={onOpenWalkthrough}
        onOpenSettings={onOpenSettings}
        onSelectModel={onSelectModel}
        onSelectPermissions={onSelectPermissions}
        onFork={onFork}
      />
      <AgentDrawer
        agent={agent}
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        mcpServers={mcpServers}
        onRefreshMcp={onRefreshMcp}
        systemScanReport={systemScanReport}
        workspaceContext={workspaceContext}
        onSelectSession={(sessionId) => {
          console.log('Selected session:', sessionId);
          setDrawerOpen(false);
        }}
        onOpenNativeApp={() => {
          console.log('Opening native app for', agent.name);
          setDrawerOpen(false);
        }}
      />
    </div>
  );
};
