import type { SystemInfo } from "../shared/ipc.js";

export interface ModelRecommendation {
  tier: string;
  reasoning: string;
  suggestedModels: string[];
}

/**
 * First-run hardware scan -> model recommendation (§2/§3). Deliberately
 * simple, rough-cut tiering on RAM as a proxy for what a local model can
 * comfortably run quantized; GPU/VRAM-aware tiering is a refinement once the
 * app can actually probe VRAM cross-platform (not reliably available from
 * Node without a native addon).
 */
export function recommendModel(info: Pick<SystemInfo, "totalMemGB" | "cpuCores">): ModelRecommendation {
  if (info.totalMemGB >= 64) {
    return {
      tier: "large (32B-70B class, quantized)",
      reasoning: `${info.totalMemGB} GB RAM and ${info.cpuCores} cores comfortably fit a large quantized model.`,
      suggestedModels: ["qwen2.5:32b", "llama3.1:70b-instruct-q4_K_M"],
    };
  }
  if (info.totalMemGB >= 32) {
    return {
      tier: "medium (13B-14B class, quantized)",
      reasoning: `${info.totalMemGB} GB RAM supports a mid-size quantized model with headroom for the app itself.`,
      suggestedModels: ["qwen2.5:14b", "deepseek-coder-v2:16b"],
    };
  }
  if (info.totalMemGB >= 16) {
    return {
      tier: "small (7B-8B class, quantized)",
      reasoning: `${info.totalMemGB} GB RAM fits a quantized 7B-8B model well.`,
      suggestedModels: ["llama3.1:8b", "qwen2.5:7b"],
    };
  }
  return {
    tier: "minimal local, or a remote API",
    reasoning: `${info.totalMemGB} GB RAM is tight for a useful local model alongside Kali tooling; a small quantized model will run but may be slow, and a remote API will be noticeably more capable when online.`,
    suggestedModels: ["qwen2.5:3b", "llama3.2:3b"],
  };
}
