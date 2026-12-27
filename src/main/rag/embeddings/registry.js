import { OllamaEmbeddingProvider } from "./ollamaEmbeddings.js";
/** Builds the configured embedding backend (§6) — the one place that would
 * grow a branch if a non-Ollama local embedding backend is added later. */
export function createEmbeddingProvider(config) {
    switch (config.kind) {
        case "ollama":
            return new OllamaEmbeddingProvider(config.baseUrl, config.model);
        default: {
            const exhaustive = config.kind;
            throw new Error(`Unknown embedding backend: ${exhaustive}`);
        }
    }
}
