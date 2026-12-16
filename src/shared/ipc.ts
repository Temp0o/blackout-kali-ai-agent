/**
 * Shared IPC contract between the Electron main process and the renderer.
 * Keep this the single source of truth for channel names + payload shapes
 * so main/preload/renderer can't drift out of sync.
 */

export interface SystemInfo {
  platform: NodeJS.Platform;
  isKali: boolean;
  arch: string;
  cpuModel: string;
  cpuCores: number;
  totalMemGB: number;
  gpu?: string;
}

export type ModelBackendKind = "ollama" | "llamacpp" | "lmstudio" | "openai-compatible";

export interface ModelProviderConfig {
  kind: ModelBackendKind;
  label: string;
  baseUrl: string;
  apiKey?: string;
  selectedModel?: string;
}

/** Local, offline-first embedding backend config for the RAG pipeline (§6). */
export interface EmbeddingConfig {
  kind: "ollama";
  baseUrl: string;
  model: string;
}

export interface HybridSearchHitDTO {
  toolName: string;
  category: string;
  kind: "overview" | "command";
  chunkText: string;
  score: number;
  vectorScore: number;
  keywordScore: number;
}

export interface IndexBuildResultDTO {
  totalChunks: number;
  embedded: number;
  skippedUnchanged: number;
  removedStale: number;
  durationMs: number;
  usedVectorSearch: boolean;
  error?: string;
}

export const IPC = {
  getSystemInfo: "system:get-info",
  getSettings: "settings:get",
  setProviderConfig: "settings:set-provider",
  listBackendModels: "model:list",

  ragSearch: "rag:search",
  ragListCategories: "rag:list-categories",

  sendAgentMessage: "agent:send-message",
  agentStepEvent: "agent:step-event", // main -> renderer push

  targetsList: "targets:list",
  targetsUpsert: "targets:upsert",
  targetsDelete: "targets:delete",

  skillsList: "skills:list",
  skillsRead: "skills:read",
  skillsWrite: "skills:write",

  recommendModel: "advisor:recommend-model",
  scanTools: "kali:scan-tools",
  installTools: "kali:install-tools",
  updateAllTools: "kali:update-all",
  listWifiAdapters: "wifi:list-adapters",

  runRawCommand: "exec:run-raw-command",

  setEmbeddingConfig: "settings:set-embedding",
  listEmbeddingModels: "embedding:list-models",
  buildRagIndex: "rag:build-index",
  hybridRagSearch: "rag:hybrid-search",
} as const;
