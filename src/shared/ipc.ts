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

export interface AgentStepEvent {
  runId: string;
  kind: "thinking" | "tool-call" | "tool-result" | "question" | "done" | "error";
  summary: string;
  detail?: string;
  timestamp: number;
}

export const IPC = {
  getSystemInfo: "system:get-info",
  listModels: "model:list",
  setActiveModel: "model:set-active",
  agentStep: "agent:step-event",
} as const;
