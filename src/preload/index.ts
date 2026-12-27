import { contextBridge, ipcRenderer } from "electron";
import {
  IPC,
  type SystemInfo,
  type ModelProviderConfig,
  type EmbeddingConfig,
  type HybridSearchHitDTO,
  type IndexBuildResultDTO,
  type AdvisorResultDTO,
  type PullModelResult,
  type KaliVmConfigDTO,
  type KaliVmStatusDTO,
  type WifiNetworkDTO,
} from "../shared/ipc.js";
import type { ChatMessage, AgentStepEvent, Target, Skill, ToolRecord, Project, Finding } from "../shared/types.js";
import type { AppSettings } from "../main/settings.js";
import type { ModelRecommendation } from "../main/modelAdvisor.js";
import type { ToolInstallStatus } from "../main/kaliTools.js";
import type { WifiAdapter } from "../main/wifiAdapters.js";
import type { CommandResult } from "../main/exec/types.js";

const api = {
  getSystemInfo: (): Promise<SystemInfo> => ipcRenderer.invoke(IPC.getSystemInfo),

  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke(IPC.getSettings),
  setProviderConfig: (config: ModelProviderConfig): Promise<AppSettings> =>
    ipcRenderer.invoke(IPC.setProviderConfig, config),
  setRequireApproval: (requireApproval: boolean): Promise<AppSettings> =>
    ipcRenderer.invoke(IPC.setRequireApproval, requireApproval),
  setWifiScopeGuard: (wifiScopeGuard: boolean): Promise<AppSettings> =>
    ipcRenderer.invoke(IPC.setWifiScopeGuard, wifiScopeGuard),
  setWifiInterface: (wifiInterface: string | undefined): Promise<AppSettings> =>
    ipcRenderer.invoke(IPC.setWifiInterface, wifiInterface),
  listBackendModels: (): Promise<string[]> => ipcRenderer.invoke(IPC.listBackendModels),

  ragSearch: (query: string): Promise<ToolRecord[]> => ipcRenderer.invoke(IPC.ragSearch, query),
  ragListCategories: (): Promise<string[]> => ipcRenderer.invoke(IPC.ragListCategories),

  sendAgentMessage: (history: ChatMessage[], targetId?: string): Promise<string> =>
    ipcRenderer.invoke(IPC.sendAgentMessage, history, targetId),
  onAgentStep: (cb: (event: AgentStepEvent) => void): (() => void) => {
    const listener = (_e: unknown, event: AgentStepEvent) => cb(event);
    ipcRenderer.on(IPC.agentStepEvent, listener);
    return () => ipcRenderer.removeListener(IPC.agentStepEvent, listener);
  },
  respondToApproval: (requestId: string, approved: boolean): Promise<boolean> =>
    ipcRenderer.invoke(IPC.agentRespondApproval, requestId, approved),

  listTargets: (): Promise<Target[]> => ipcRenderer.invoke(IPC.targetsList),
  upsertTarget: (t: Partial<Target> & { name: string; scopeType?: Target["scopeType"]; scope: string; notes: string }): Promise<Target> =>
    ipcRenderer.invoke(IPC.targetsUpsert, t),
  deleteTarget: (id: string): Promise<void> => ipcRenderer.invoke(IPC.targetsDelete, id),

  listFindings: (): Promise<Finding[]> => ipcRenderer.invoke(IPC.findingsList),
  upsertFinding: (
    f: Partial<Finding> & { targetId: string; title: string; detail: string },
  ): Promise<Finding> => ipcRenderer.invoke(IPC.findingsUpsert, f),
  deleteFinding: (id: string): Promise<void> => ipcRenderer.invoke(IPC.findingsDelete, id),

  listProjects: (): Promise<Project[]> => ipcRenderer.invoke(IPC.projectsList),
  upsertProject: (p: Partial<Project> & { name: string; description: string; targetIds: string[]; skillIds: string[] }): Promise<Project> =>
    ipcRenderer.invoke(IPC.projectsUpsert, p),
  deleteProject: (id: string): Promise<void> => ipcRenderer.invoke(IPC.projectsDelete, id),

  listSkills: (): Promise<Skill[]> => ipcRenderer.invoke(IPC.skillsList),
  readSkill: (id: string): Promise<Skill | null> => ipcRenderer.invoke(IPC.skillsRead, id),
  writeSkill: (id: string, instructions: string): Promise<void> =>
    ipcRenderer.invoke(IPC.skillsWrite, id, instructions),

  recommendModel: (): Promise<ModelRecommendation> => ipcRenderer.invoke(IPC.recommendModel),
  advisorRecommend: (): Promise<AdvisorResultDTO> => ipcRenderer.invoke(IPC.advisorRecommend),
  pullOllamaModel: (model: string): Promise<PullModelResult> => ipcRenderer.invoke(IPC.pullOllamaModel, model),
  scanTools: (): Promise<ToolInstallStatus[]> => ipcRenderer.invoke(IPC.scanTools),
  installTools: (packageNames: string[]): Promise<string> => ipcRenderer.invoke(IPC.installTools, packageNames),
  updateAllTools: (): Promise<string> => ipcRenderer.invoke(IPC.updateAllTools),
  listWifiAdapters: (): Promise<WifiAdapter[]> => ipcRenderer.invoke(IPC.listWifiAdapters),
  setMonitorMode: (iface: string, enable: boolean): Promise<string> => ipcRenderer.invoke(IPC.setMonitorMode, iface, enable),
  wifiScan: (iface: string, seconds?: number): Promise<WifiNetworkDTO[]> => ipcRenderer.invoke(IPC.wifiScan, iface, seconds),

  kaliVmGetConfig: (): Promise<KaliVmConfigDTO | null> => ipcRenderer.invoke(IPC.kaliVmGetConfig),
  kaliVmSetConfig: (config: { vmxPath: string; guestUsername: string; guestPassword?: string; vmrunPath?: string }): Promise<void> =>
    ipcRenderer.invoke(IPC.kaliVmSetConfig, config),
  kaliVmStart: (): Promise<KaliVmStatusDTO> => ipcRenderer.invoke(IPC.kaliVmStart),
  kaliVmStop: (): Promise<void> => ipcRenderer.invoke(IPC.kaliVmStop),
  kaliVmStatus: (): Promise<KaliVmStatusDTO> => ipcRenderer.invoke(IPC.kaliVmStatus),
  onKaliVmProgress: (listener: (message: string) => void): (() => void) => {
    const handler = (_e: unknown, message: string) => listener(message);
    ipcRenderer.on(IPC.kaliVmProgress, handler);
    return () => ipcRenderer.removeListener(IPC.kaliVmProgress, handler);
  },
  pickFile: (filters?: { name: string; extensions: string[] }[]): Promise<string | null> =>
    ipcRenderer.invoke(IPC.pickFile, filters),

  runRawCommand: (command: string, targetId?: string): Promise<CommandResult> =>
    ipcRenderer.invoke(IPC.runRawCommand, command, targetId),

  setEmbeddingConfig: (config: EmbeddingConfig): Promise<AppSettings> =>
    ipcRenderer.invoke(IPC.setEmbeddingConfig, config),
  listEmbeddingModels: (): Promise<string[]> => ipcRenderer.invoke(IPC.listEmbeddingModels),
  buildRagIndex: (): Promise<IndexBuildResultDTO> => ipcRenderer.invoke(IPC.buildRagIndex),
  hybridRagSearch: (query: string, category?: string): Promise<HybridSearchHitDTO[]> =>
    ipcRenderer.invoke(IPC.hybridRagSearch, query, category),
};

export type BlackoutApi = typeof api;

contextBridge.exposeInMainWorld("blackout", api);
