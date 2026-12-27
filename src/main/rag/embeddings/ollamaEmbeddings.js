import { EmbeddingError } from "./types.js";
/**
 * Local, offline embedding backend via Ollama (§6) — no external API
 * dependency. Works with any embedding model the user has pulled (e.g.
 * `nomic-embed-text`, `mxbai-embed-large`, `all-minilm`); which one is a
 * Settings choice (src/main/settings.ts `embedding` field), never hardcoded
 * or auto-downloaded here.
 */
export class OllamaEmbeddingProvider {
    baseUrl;
    model;
    label;
    dimensions = null;
    constructor(baseUrl, model) {
        this.baseUrl = baseUrl;
        this.model = model;
        this.label = `Ollama: ${model}`;
    }
    async embed(texts) {
        if (texts.length === 0)
            return [];
        // Prefer the batch /api/embed endpoint (newer Ollama); fall back to the
        // older one-prompt-at-a-time /api/embeddings for older server versions.
        try {
            const res = await fetch(`${this.baseUrl}/api/embed`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ model: this.model, input: texts }),
            });
            if (res.ok) {
                const data = (await res.json());
                if (data.embeddings?.length) {
                    this.dimensions = data.embeddings[0]?.length ?? this.dimensions;
                    return data.embeddings;
                }
            }
        }
        catch {
            // fall through to the legacy endpoint below
        }
        const out = [];
        for (const text of texts) {
            try {
                const res = await fetch(`${this.baseUrl}/api/embeddings`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ model: this.model, prompt: text }),
                });
                if (!res.ok)
                    throw new Error(`HTTP ${res.status}: ${await res.text()}`);
                const data = (await res.json());
                if (!data.embedding)
                    throw new Error("No embedding in response");
                this.dimensions = data.embedding.length;
                out.push(data.embedding);
            }
            catch (err) {
                throw new EmbeddingError(`Ollama embedding request failed (model "${this.model}"). Is Ollama running and has this model been pulled (\`ollama pull ${this.model}\`)?`, err);
            }
        }
        return out;
    }
}
