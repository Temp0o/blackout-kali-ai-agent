import type { ChatMessage } from "../../shared/types.js";
import type { ModelProviderConfig } from "../../shared/ipc.js";
import { ProviderError, type ModelProvider } from "./types.js";

/** Local Ollama server — the default offline backend (§3). */
export class OllamaProvider implements ModelProvider {
  constructor(readonly config: ModelProviderConfig) {}

  async listModels(): Promise<string[]> {
    try {
      const res = await fetch(`${this.config.baseUrl}/api/tags`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { models?: { name: string }[] };
      return (data.models ?? []).map((m) => m.name);
    } catch (err) {
      throw new ProviderError(`Could not reach Ollama at ${this.config.baseUrl}`, err);
    }
  }

  async chat(messages: ChatMessage[], model: string): Promise<string> {
    try {
      const res = await fetch(`${this.config.baseUrl}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, messages, stream: false }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      const data = (await res.json()) as { message?: { content?: string } };
      return data.message?.content ?? "";
    } catch (err) {
      throw new ProviderError(`Ollama chat request failed (model "${model}")`, err);
    }
  }
}
