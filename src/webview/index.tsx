import React from 'react';
import { createRoot } from 'react-dom/client';
import './styles/main.css';
import { useWorkbenchState } from './hooks/useWorkbenchState';
import { ControlBar } from './components/ControlBar';
import { GridContainer } from './components/GridContainer';

import { OnboardingModal } from './components/OnboardingModal';
import { SettingsModal } from './components/SettingsModal';

const App: React.FC = () => {
  const {
    state,
    showOnboarding,
    setShowOnboarding,
    showSettings,
    setShowSettings,
    settings,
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
    setAgentModel,
    setAgentPermissions,
    setAgentHarness,
    customHarnesses,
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
    resetToFreshSessions,
    availableModels,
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
  } = useWorkbenchState();

  const hasConfiguredAuth = Boolean(
    providerConfig?.authMethod === 'oauth' ||
    (providerConfig?.apiKey && providerConfig.apiKey.length > 0) ||
    providerConfig?.type === 'ollama' ||
    providerConfig?.type === 'lmstudio' ||
    providerConfig?.type === 'omniroute'
  );
  const hasCliHarnessActive = state.agents.some((a) => a.harness && a.harness !== 'api');
  const isSetupIncomplete = !hasConfiguredAuth && !hasCliHarnessActive;

  return (
    <div className="workbench-app">
      <ControlBar
        currentLayout={state.layoutMode}
        onSelectLayout={setLayoutMode}
        sessionMode={state.sessionMode}
        teamConfig={state.teamConfig}
        onApplySessionMode={setSessionMode}
        availableAgents={state.agents}
        currentSlotKeys={state.panelSlots}
        remoteInfo={state.remoteInfo}
        onReload={reloadWorkbench}
        onOpenSettings={() => setShowSettings(true)}
        onOpenWalkthrough={() => setShowOnboarding(true)}
        onExportSession={() => exportSession()}
        onFindInSession={() => findInSession()}
        onDuplicateSession={() => duplicateSession()}
        onCopyRemoteUrl={copyRemoteUrl}
        onAddAgent={(key) => addAgentSlot(key)}
        onResetToFresh={resetToFreshSessions}
        onCloseWorkbench={closeWorkbench}
        isSetupIncomplete={isSetupIncomplete}
      />

      {isSetupIncomplete && !showOnboarding && (
        <div className="setup-recovery-banner" role="status">
          <div className="setup-recovery-text">
            <strong>Setup incomplete:</strong> Connect via GitHub / OpenRouter OAuth, an API key, or a local CLI harness (Claude Code, Codex, Gemini, Ollama) to start chatting.
          </div>
          <div className="setup-recovery-actions">
            <button type="button" className="btn-recovery primary" onClick={() => setShowOnboarding(true)}>
              Open Setup Wizard
            </button>
            <button type="button" className="btn-recovery" onClick={() => startOAuthLogin('github-models')}>
              Sign in with GitHub
            </button>
            <button type="button" className="btn-recovery" onClick={() => setShowSettings(true)}>
              Open Settings
            </button>
          </div>
        </div>
      )}

      <GridContainer
        layoutMode={state.layoutMode}
        sessionMode={state.sessionMode}
        teamConfig={state.teamConfig}
        agents={state.agents}
        slotKeys={state.panelSlots}
        availableModels={availableModels}
        mcpServers={mcpServers}
        onRefreshMcp={refreshMcpServers}
        systemScanReport={systemScanReport}
        workspaceContext={workspaceContext}
        onSwitchSlot={switchAgentSlot}
        onSendMessage={sendMessageToAgent}
        onBroadcastTeam={broadcastToTeam}
        onDeleteMessage={deleteMessage}
        onRetryMessage={retryMessage}
        onOpenWalkthrough={() => setShowOnboarding(true)}
        onOpenSettings={() => setShowSettings(true)}
        onSelectModel={setAgentModel}
        onSelectPermissions={setAgentPermissions}
        onForkSession={forkSession}
        onNewSession={newSession}
        onFindInSession={findInSession}
        onExportSession={exportSession}
        onDuplicateSession={duplicateSession}
        onClearSession={(agentId) => newSession(agentId)}
        onClosePanel={closeAgentPanel}
        onCloseSlot={closeSlotIndex}
        onReorderSlots={reorderSlots}
        onAddAgentClick={() => addAgentSlot('architect')}
      />

      {showOnboarding && (
        <OnboardingModal
          availableAgents={state.agents}
          currentSlots={state.panelSlots}
          initialMode={state.sessionMode}
          systemScanReport={systemScanReport}
          providerConfig={providerConfig}
          providerTestResult={providerTestResult}
          isTestingProvider={isTestingProvider}
          oauthResult={oauthResult}
          isOAuthPending={isOAuthPending}
          onStartOAuth={startOAuthLogin}
          onLaunchCliLogin={launchCliLogin}
          customHarnesses={customHarnesses}
          onAddCustomHarness={addCustomHarness}
          onAddCustomAgent={addCustomAgent}
          onTestProvider={testProviderConnection}
          onSaveProvider={saveProviderConfig}
          onComplete={completeOnboarding}
          onClose={() => setShowOnboarding(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          isOpen={showSettings}
          onClose={() => setShowSettings(false)}
          currentSettings={settings}
          onSaveSettings={updateSettings}
          onResetSettings={resetSettings}
          availableAgents={state.agents}
          systemScanReport={systemScanReport}
          diagnosticResults={diagnosticResults}
          onRunDiagnostics={runDiagnostics}
          providerConfig={providerConfig}
          providerTestResult={providerTestResult}
          isTestingProvider={isTestingProvider}
          oauthResult={oauthResult}
          isOAuthPending={isOAuthPending}
          onStartOAuth={startOAuthLogin}
          onSignOutProvider={signOutProvider}
          onLaunchCliLogin={launchCliLogin}
          onSetAgentHarness={setAgentHarness}
          customHarnesses={customHarnesses}
          onAddCustomHarness={addCustomHarness}
          onRemoveCustomHarness={removeCustomHarness}
          onAddCustomAgent={addCustomAgent}
          onTestProvider={testProviderConnection}
          onSaveProvider={saveProviderConfig}
        />
      )}
    </div>
  );
};

const rootEl = document.getElementById('root');
if (rootEl) {
  const root = createRoot(rootEl);
  root.render(<App />);
}
