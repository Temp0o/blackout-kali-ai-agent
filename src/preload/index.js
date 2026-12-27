import { contextBridge, ipcRenderer } from "electron";
import { IPC, } from "../shared/ipc.js";
const api = {
    getSystemInfo: () => ipcRenderer.invoke(IPC.getSystemInfo),
    getSettings: () => ipcRenderer.invoke(IPC.getSettings),
    setProviderConfig: (config) => ipcRenderer.invoke(IPC.setProviderConfig, config),
    setRequireApproval: (requireApproval) => ipcRenderer.invoke(IPC.setRequireApproval, requireApproval),
    setWifiScopeGuard: (wifiScopeGuard) => ipcRenderer.invoke(IPC.setWifiScopeGuard, wifiScopeGuard),
    setWifiInterface: (wifiInterface) => ipcRenderer.invoke(IPC.setWifiInterface, wifiInterface),
    listBackendModels: () => ipcRenderer.invoke(IPC.listBackendModels),
    ragSearch: (query) => ipcRenderer.invoke(IPC.ragSearch, query),
    ragListCategories: () => ipcRenderer.invoke(IPC.ragListCategories),
    sendAgentMessage: (history, targetId) => ipcRenderer.invoke(IPC.sendAgentMessage, history, targetId),
    onAgentStep: (cb) => {
        const listener = (_e, event) => cb(event);
        ipcRenderer.on(IPC.agentStepEvent, listener);
        return () => ipcRenderer.removeListener(IPC.agentStepEvent, listener);
    },
    respondToApproval: (requestId, approved) => ipcRenderer.invoke(IPC.agentRespondApproval, requestId, approved),
    listTargets: () => ipcRenderer.invoke(IPC.targetsList),
    upsertTarget: (t) => ipcRenderer.invoke(IPC.targetsUpsert, t),
    deleteTarget: (id) => ipcRenderer.invoke(IPC.targetsDelete, id),
    listFindings: () => ipcRenderer.invoke(IPC.findingsList),
    upsertFinding: (f) => ipcRenderer.invoke(IPC.findingsUpsert, f),
    deleteFinding: (id) => ipcRenderer.invoke(IPC.findingsDelete, id),
    listProjects: () => ipcRenderer.invoke(IPC.projectsList),
    upsertProject: (p) => ipcRenderer.invoke(IPC.projectsUpsert, p),
    deleteProject: (id) => ipcRenderer.invoke(IPC.projectsDelete, id),
    listSkills: () => ipcRenderer.invoke(IPC.skillsList),
    readSkill: (id) => ipcRenderer.invoke(IPC.skillsRead, id),
    writeSkill: (id, instructions) => ipcRenderer.invoke(IPC.skillsWrite, id, instructions),
    recommendModel: () => ipcRenderer.invoke(IPC.recommendModel),
    advisorRecommend: () => ipcRenderer.invoke(IPC.advisorRecommend),
    pullOllamaModel: (model) => ipcRenderer.invoke(IPC.pullOllamaModel, model),
    scanTools: () => ipcRenderer.invoke(IPC.scanTools),
    installTools: (packageNames) => ipcRenderer.invoke(IPC.installTools, packageNames),
    updateAllTools: () => ipcRenderer.invoke(IPC.updateAllTools),
    listWifiAdapters: () => ipcRenderer.invoke(IPC.listWifiAdapters),
    setMonitorMode: (iface, enable) => ipcRenderer.invoke(IPC.setMonitorMode, iface, enable),
    wifiScan: (iface, seconds) => ipcRenderer.invoke(IPC.wifiScan, iface, seconds),
    kaliVmGetConfig: () => ipcRenderer.invoke(IPC.kaliVmGetConfig),
    kaliVmSetConfig: (config) => ipcRenderer.invoke(IPC.kaliVmSetConfig, config),
    kaliVmStart: () => ipcRenderer.invoke(IPC.kaliVmStart),
    kaliVmStop: () => ipcRenderer.invoke(IPC.kaliVmStop),
    kaliVmStatus: () => ipcRenderer.invoke(IPC.kaliVmStatus),
    onKaliVmProgress: (listener) => {
        const handler = (_e, message) => listener(message);
        ipcRenderer.on(IPC.kaliVmProgress, handler);
        return () => ipcRenderer.removeListener(IPC.kaliVmProgress, handler);
    },
    pickFile: (filters) => ipcRenderer.invoke(IPC.pickFile, filters),
    runRawCommand: (command, targetId) => ipcRenderer.invoke(IPC.runRawCommand, command, targetId),
    setEmbeddingConfig: (config) => ipcRenderer.invoke(IPC.setEmbeddingConfig, config),
    listEmbeddingModels: () => ipcRenderer.invoke(IPC.listEmbeddingModels),
    buildRagIndex: () => ipcRenderer.invoke(IPC.buildRagIndex),
    hybridRagSearch: (query, category) => ipcRenderer.invoke(IPC.hybridRagSearch, query, category),
};
contextBridge.exposeInMainWorld("blackout", api);
