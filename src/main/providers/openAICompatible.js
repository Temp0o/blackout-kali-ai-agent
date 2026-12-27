import { ProviderError } from "./types.js";
/**
 * Any backend exposing an OpenAI-shaped `/v1` API: a remote hosted API when
 * online, or local servers that speak this protocol (llama.cpp's
 * `llama-server`, LM Studio). One implementation covers all of them (§3).
 */
export class OpenAICompatibleProvider {
    config;
    constructor(config) {
        this.config = config;
    }
    headers() {
        const headers = { "Content-Type": "application/json" };
        if (this.config.apiKey)
            headers.Authorization = `Bearer ${this.config.apiKey}`;
        return headers;
    }
    async listModels() {
        try {
            const res = await fetch(`${this.config.baseUrl}/v1/models`, { headers: this.headers() });
            if (!res.ok)
                throw new Error(`HTTP ${res.status}`);
            const data = (await res.json());
            return (data.data ?? []).map((m) => m.id);
        }
        catch (err) {
            throw new ProviderError(`Could not reach ${this.config.label} at ${this.config.baseUrl}`, err);
        }
    }
    async chat(messages, model) {
        try {
            const res = await fetch(`${this.config.baseUrl}/v1/chat/completions`, {
                method: "POST",
                headers: this.headers(),
                body: JSON.stringify({ model, messages, stream: false }),
            });
            if (!res.ok)
                throw new Error(`HTTP ${res.status}: ${await res.text()}`);
            const data = (await res.json());
            return data.choices?.[0]?.message?.content ?? "";
        }
        catch (err) {
            throw new ProviderError(`${this.config.label} chat request failed (model "${model}")`, err);
        }
    }
}
