import type { ToolRecord } from "../../shared/types.js";
import { loadToolRecords } from "./index.js";
import { Bm25Index } from "./bm25.js";
import type { VectorStore } from "./vectorStore/types.js";
import type { EmbeddingProvider } from "./embeddings/types.js";

export interface HybridSearchHit {
  tool: ToolRecord;
  chunkText: string;
  kind: "overview" | "command";
  score: number;
  vectorScore: number;
  keywordScore: number;
}

export interface HybridSearchOptions {
  limit?: number;
  category?: string;
  /** Weight of vector similarity vs. BM25 in the fused score, 0..1 (§6). */
  vectorWeight?: number;
}

function cosineSim(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0,
    na = 0,
    nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom === 0 ? 0 : dot / denom;
}

/** min-max normalize a score map to [0,1] so BM25 and cosine-similarity scales can be fused fairly. */
function normalize(scores: Map<string, number>): Map<string, number> {
  const values = [...scores.values()];
  if (values.length === 0) return scores;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  return new Map([...scores.entries()].map(([k, v]) => [k, (v - min) / range]));
}

/**
 * Hybrid retrieval (§6): fuses BM25 keyword scoring with embedding cosine
 * similarity, then applies a small deterministic rerank (exact tool-name
 * mention gets a boost) on top of the fused score. Falls back gracefully —
 * if the vector index is empty (never built, or the embedder is
 * unreachable), this degrades to BM25-only rather than returning nothing.
 */
export async function hybridSearch(
  query: string,
  store: VectorStore,
  embedder: EmbeddingProvider | null,
  opts: HybridSearchOptions = {},
): Promise<HybridSearchHit[]> {
  // Tuned against a real nomic-embed-text index, not assumed (docs/RETRIEVAL.md):
  // 0.6 measured 9/12 on a paraphrase-query eval set vs. 0.85's 11/12, with
  // exact-tool-name lookups unaffected at every weight tested (the rerank
  // boost below covers those independently of this weight).
  const { limit = 8, category, vectorWeight = 0.85 } = opts;

  await store.load();
  let vectorRecords = store.all();
  if (category) vectorRecords = vectorRecords.filter((r) => r.metadata.category === category);

  const bm25 = new Bm25Index(vectorRecords.map((r) => ({ id: r.id, text: r.text })));
  const keywordScoresRaw = bm25.scoreAll(query);
  const keywordScores = normalize(keywordScoresRaw);

  let vectorScores = new Map<string, number>();
  if (embedder && vectorRecords.length > 0) {
    try {
      const [queryVector] = await embedder.embed([query]);
      const raw = new Map<string, number>();
      for (const r of vectorRecords) raw.set(r.id, cosineSim(queryVector, r.vector));
      vectorScores = normalize(raw);
    } catch {
      // Embedder unreachable (e.g. Ollama not running) — proceed BM25-only.
    }
  }

  const haveVectors = vectorScores.size > 0;
  const effectiveVectorWeight = haveVectors ? vectorWeight : 0;
  const effectiveKeywordWeight = 1 - effectiveVectorWeight;

  const records = await loadToolRecords();
  const byName = new Map(records.map((r) => [r.name, r]));
  const queryLower = query.toLowerCase();

  const fused = vectorRecords.map((r) => {
    const v = vectorScores.get(r.id) ?? 0;
    const k = keywordScores.get(r.id) ?? 0;
    let score = effectiveVectorWeight * v + effectiveKeywordWeight * k;
    // Deterministic rerank step: an exact tool-name mention in the query is
    // a very strong relevance signal that embedding/BM25 scores alone can
    // under-weight for short queries.
    if (queryLower.includes(r.metadata.toolName.toLowerCase())) score += 0.25;
    return { r, score, v, k };
  });

  fused.sort((a, b) => b.score - a.score);

  const hits: HybridSearchHit[] = [];
  for (const f of fused) {
    if (f.score <= 0) continue;
    const tool = byName.get(f.r.metadata.toolName);
    if (!tool) continue;
    hits.push({
      tool,
      chunkText: f.r.text,
      kind: f.r.metadata.kind,
      score: f.score,
      vectorScore: f.v,
      keywordScore: f.k,
    });
    if (hits.length >= limit) break;
  }
  return hits;
}
