/**
 * Shared IPC contract between the Electron main process and the renderer.
 * Keep this the single source of truth for channel names + payload shapes
 * so main/preload/renderer can't drift out of sync.
 */
export const IPC = {
    getSystemInfo: "system:get-info",
    getSettings: "settings:get",
    setProviderConfig: "settings:set-provider",
    setRequireApproval: "settings:set-require-approval",
    setWifiScopeGuard: "settings:set-wifi-scope-guard",
    setWifiInterface: "settings:set-wifi-interface",
    listBackendModels: "model:list",
    ragSearch: "rag:search",
    ragListCategories: "rag:list-categories",
    sendAgentMessage: "agent:send-message",
    agentStepEvent: "agent:step-event", // main -> renderer push
    agentRespondApproval: "agent:respond-approval", // renderer -> main, for an "approval-request" step event
    targetsList: "targets:list",
    targetsUpsert: "targets:upsert",
    targetsDelete: "targets:delete",
    findingsList: "findings:list",
    findingsUpsert: "findings:upsert",
    findingsDelete: "findings:delete",
    projectsList: "projects:list",
    projectsUpsert: "projects:upsert",
    projectsDelete: "projects:delete",
    skillsList: "skills:list",
    skillsRead: "skills:read",
    skillsWrite: "skills:write",
    recommendModel: "advisor:recommend-model",
    advisorRecommend: "advisor:recommend-detailed",
    pullOllamaModel: "model:pull",
    scanTools: "kali:scan-tools",
    installTools: "kali:install-tools",
    updateAllTools: "kali:update-all",
    listWifiAdapters: "wifi:list-adapters",
    setMonitorMode: "wifi:set-monitor-mode",
    wifiScan: "wifi:scan",
    kaliVmGetConfig: "kalivm:get-config",
    kaliVmSetConfig: "kalivm:set-config",
    kaliVmStart: "kalivm:start",
    kaliVmStop: "kalivm:stop",
    kaliVmStatus: "kalivm:status",
    kaliVmProgress: "kalivm:progress", // main -> renderer push, during start
    pickFile: "system:pick-file",
    runRawCommand: "exec:run-raw-command",
    setEmbeddingConfig: "settings:set-embedding",
    listEmbeddingModels: "embedding:list-models",
    buildRagIndex: "rag:build-index",
    hybridRagSearch: "rag:hybrid-search",
};
