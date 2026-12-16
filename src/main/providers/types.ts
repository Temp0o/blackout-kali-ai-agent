import type { ChatMessage } from "../../shared/types.js";
import type { ModelProviderConfig } from "../../shared/ipc.js";

/**
 * Model backend abstraction (§3). Every provider — local or remote — speaks
 * this same interface, so the agent core and UI never special-case a given
 * backend. Deliberately plain chat completion, not provider-native tool
 * calling: the agent loop (src/main/agent/loop.ts) drives tool use itself
 * with a ReAct-style text protocol, which works identically across every
 * backend and model, including ones with no native tool-calling support.
 */
export interface ModelProvider {
  readonly config: ModelProviderConfig;
  /** Lists models this backend currently has available/installed. */
  listModels(): Promise<string[]>;
  /** One non-streaming chat completion. */
  chat(messages: ChatMessage[], model: string): Promise<string>;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}
