import type { ChatMessage } from "../../shared/types.js";
import type { ModelProviderConfig } from "../../shared/ipc.js";
import { ProviderError, type ModelProvider } from "./types.js";

/**
 * Any backend exposing an OpenAI-shaped `/v1` API: a remote hosted API when
 * online, or local servers that speak this protocol (llama.cpp's
 * `llama-server`, LM Studio). One implementation covers all of them (§3).
 */
export class OpenAICompatibleProvider implements ModelProvider {
  constructor(readonly config: ModelProviderConfig) {}

  private headers(): Record<string, string> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (this.config.apiKey) headers.Authorization = `Bearer ${this.config.apiKey}`;
    return headers;
  }

  async listModels(): Promise<string[]> {
    try {
      const res = await fetch(`${this.config.baseUrl}/v1/models`, { headers: this.headers() });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { data?: { id: string }[] };
      return (data.data ?? []).map((m) => m.id);
    } catch (err) {
      throw new ProviderError(`Could not reach ${this.config.label} at ${this.config.baseUrl}`, err);
    }
  }

  async chat(messages: ChatMessage[], model: string): Promise<string> {
    try {
      const res = await fetch(`${this.config.baseUrl}/v1/chat/completions`, {
        method: "POST",
        headers: this.headers(),
        body: JSON.stringify({ model, messages, stream: false }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      return data.choices?.[0]?.message?.content ?? "";
    } catch (err) {
      throw new ProviderError(`${this.config.label} chat request failed (model "${model}")`, err);
    }
  }
}
