import { loadToolRecords } from "./index.js";
import { chunkToolRecords } from "./chunking.js";
import type { EmbeddingProvider } from "./embeddings/types.js";
import type { VectorStore, VectorRecord } from "./vectorStore/types.js";

export interface IndexBuildResult {
  totalChunks: number;
  embedded: number;
  skippedUnchanged: number;
  removedStale: number;
  durationMs: number;
}

/**
 * Incremental indexing (§6): only (re-)embeds chunks whose content hash
 * changed since the last build, and drops vector records for chunks that no
 * longer exist (a tool/command removed from the knowledge base). Safe to
 * call after every RAG knowledge-base edit — unchanged content costs
 * nothing but a hash comparison.
 */
export async function buildIndex(
  embedder: EmbeddingProvider,
  store: VectorStore,
  onProgress?: (done: number, total: number) => void,
): Promise<IndexBuildResult> {
  const start = Date.now();
  await store.load();

  const records = await loadToolRecords();
  const chunks = chunkToolRecords(records);
  const keepIds = new Set(chunks.map((c) => c.id));

  const toEmbed = chunks.filter((c) => store.getHash(c.id) !== c.hash);
  const skippedUnchanged = chunks.length - toEmbed.length;

  const BATCH = 32;
  let embedded = 0;
  for (let i = 0; i < toEmbed.length; i += BATCH) {
    const batch = toEmbed.slice(i, i + BATCH);
    const vectors = await embedder.embed(batch.map((c) => c.text));
    const vectorRecords: VectorRecord[] = batch.map((c, j) => ({
      id: c.id,
      vector: vectors[j],
      text: c.text,
      hash: c.hash,
      metadata: { toolName: c.toolName, category: c.category, kind: c.kind },
    }));
    store.upsert(vectorRecords);
    embedded += batch.length;
    onProgress?.(embedded, toEmbed.length);
  }

  const before = store.all().length;
  store.deleteWhereNotIn(keepIds);
  const removedStale = before - store.all().length;

  await store.save();

  return {
    totalChunks: chunks.length,
    embedded,
    skippedUnchanged,
    removedStale,
    durationMs: Date.now() - start,
  };
}
