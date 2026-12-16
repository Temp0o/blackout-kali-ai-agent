import type { EmbeddingProvider } from "./types.js";

const DIM = 256;

/**
 * NOT a semantic embedding model. A deterministic bag-of-hashed-tokens
 * vector, used only so the indexing/hybrid-search *pipeline* (chunking,
 * incremental hashing, vector store, BM25 fusion, reranking) can be
 * exercised and tested end-to-end in environments with no Ollama instance
 * available (§6) — this sandbox included. It will retrieve on token overlap,
 * not meaning, so it is explicitly excluded as a real Settings choice; it's
 * wired in only as the engine's own self-test fallback (see
 * scripts/eval-retrieval.mjs) and must never be presented to the user as an
 * embedding option.
 */
export class HashFallbackEmbeddingProvider implements EmbeddingProvider {
  readonly label = "local-hash (dev/test fallback only — not semantic)";
  readonly dimensions = DIM;

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((t) => hashEmbed(t));
  }
}

function hashEmbed(text: string): number[] {
  const vec = new Array(DIM).fill(0);
  const tokens = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  for (const token of tokens) {
    let h = 2166136261;
    for (let i = 0; i < token.length; i++) {
      h ^= token.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const idx = Math.abs(h) % DIM;
    vec[idx] += 1;
  }
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}
