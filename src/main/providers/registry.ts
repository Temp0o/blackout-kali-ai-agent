import type { ModelProviderConfig } from "../../shared/ipc.js";
import type { ModelProvider } from "./types.js";
import { OllamaProvider } from "./ollama.js";
import { OpenAICompatibleProvider } from "./openAICompatible.js";

/**
 * Builds the right ModelProvider for a config's `kind`. llama.cpp's
 * `llama-server` and LM Studio both already speak the OpenAI `/v1` shape, so
 * they reuse OpenAICompatibleProvider rather than needing their own classes —
 * this is where that would change if either diverges from that protocol.
 */
export function createProvider(config: ModelProviderConfig): ModelProvider {
  switch (config.kind) {
    case "ollama":
      return new OllamaProvider(config);
    case "llamacpp":
    case "lmstudio":
    case "openai-compatible":
      return new OpenAICompatibleProvider(config);
    default: {
      const exhaustive: never = config.kind;
      throw new Error(`Unknown provider kind: ${exhaustive}`);
    }
  }
}
