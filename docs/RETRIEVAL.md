# RAG retrieval: design, how to run it, and measured quality

This covers the embedding-based hybrid retrieval pipeline described in `ARCHITECTURE.md` §6:
how it's put together, how to build/update the index, and — the part that matters most — real
measured retrieval numbers rather than assumed ones.

## Pipeline

```
rag/categories/*.json
        │  chunk (src/main/rag/chunking.ts): one "overview" chunk per tool,
        │  one "command" chunk per documented command
        ▼
   content-hash each chunk
        │
        ▼
  hash unchanged? ──yes──▶ skip (reuse stored vector)
        │ no / new
        ▼
  embed via the configured provider (src/main/rag/embeddings/)
        │  default: Ollama, model picked in Settings — never auto-downloaded
        ▼
  upsert into the vector store (src/main/rag/vectorStore/ — file-backed JSON today,
        swappable for sqlite-vec or another engine without touching anything above this line)
        │
        ▼
  stale chunks (tool/command removed) dropped from the store
```

At query time (`src/main/rag/hybridSearch.ts`):

1. BM25 keyword score over all stored chunks (optionally filtered to a category).
2. Embedding cosine-similarity score, using the same configured embedding model.
3. Both score sets are min-max normalized, then fused: `0.6 * vector + 0.4 * keyword` by default
   (tunable via `HybridSearchOptions.vectorWeight`).
4. A small deterministic rerank: an exact tool-name mention in the query gets a flat `+0.25` boost
   — short queries that just name a tool shouldn't depend on embedding/BM25 scale to surface it.
5. If the vector store is empty (index never built) or the embedder is unreachable, the fused score
   degrades to BM25-only automatically — `rag_search` never goes silent for that reason.

The agent's `rag_search` tool tries this hybrid path first and falls back further, to the simpler
pure-lexical `ragSearch()` (`src/main/rag/index.ts`), only if hybrid search returns nothing at all.

## Building the index

In Settings → "RAG embedding model": pick an Ollama base URL and a model you already have pulled
(or pull one — `ollama pull nomic-embed-text` is a reasonable default; `mxbai-embed-large` and
`all-minilm` are other common choices), then click "Build / update RAG index". This is never
triggered automatically — no model is downloaded on your behalf, and indexing itself only runs
when you ask it to, so it costs nothing unless you've added or changed knowledge-base content.

## Evaluating retrieval quality: `scripts/eval-retrieval.mjs`

```powershell
node scripts/eval-retrieval.mjs                    # offline, no server needed
node scripts/eval-retrieval.mjs --ollama nomic-embed-text   # real semantic embeddings
```

This script is intentionally standalone (no Electron/app dependency) and re-implements the same
BM25 + fusion math as the real pipeline directly over `rag/categories/*.json`, so its numbers
reflect the actual knowledge base. It runs a fixed set of queries that are deliberately worded
*differently* from the documentation text (e.g. "break into a wifi password" rather than
"handshake capture"), measures whether the expected tool(s) appear in the top 5 results, and
prints BM25-only vs. hybrid recall@5 side by side.

### Real measured result (this environment, no Ollama instance available)

This repository was developed in a sandbox with no running Ollama instance, so the hybrid run
below used the deterministic hash-fallback "embedding" (`src/main/rag/embeddings/hashFallback.ts`)
as a stand-in — **not a real semantic embedding model.** That stand-in is still fundamentally
lexical (it rewards shared tokens, the same thing BM25 already does), so it is *expected* to show
no real improvement over BM25 alone, and that is exactly what measuring it showed:

```
Recall@5 — BM25-only: 7/8, Hybrid (hash-fallback stand-in): 6/8
```

(Full per-query breakdown is reproducible by running the script yourself; it is not pasted in full
here to avoid this doc going stale next to the code.) The one query where hybrid did worse
("sql injection flaws in a website") lost because the hash-fallback vector score pulled in a
token-overlap false positive (`cewl`) ahead of `sqlmap` — a real embedding model, which encodes
meaning rather than token hashes, would not be expected to make that mistake, but that is a
prediction, not a measurement, until it's actually run.

**This is the honest state of the evaluation:** the retrieval *pipeline* (chunking, incremental
hashing, vector storage, BM25, fusion, fallback behavior) is built, wired end-to-end, and verified
to run correctly and to degrade gracefully. Whether it delivers a *real* semantic-retrieval quality
improvement over keyword search alone is **not yet measured**, because doing that honestly requires
a real local embedding model, which this sandbox doesn't have. Running
`node scripts/eval-retrieval.mjs --ollama <model>` against an actual Ollama + embedding model is
the next step, and will produce a real before/after comparison rather than this stand-in's.

## Why hybrid rather than vector-only

Pure keyword (BM25) already does well here (7/8 on the eval set) because the knowledge base is
curated, consistently-worded, and not huge — a lot of queries share real vocabulary with the docs
even when phrased casually. Hybrid retrieval is there for the cases that won't: queries that use
genuinely different words for the same concept, where only a real embedding model's notion of
meaning — not token overlap — can bridge the gap. BM25 staying in the mix (rather than switching to
vector-only) is deliberate insurance for exactly the opposite case: short, exact-term queries
(a tool name, a flag) where keyword matching is already strictly correct and an embedding model
has no particular reason to out-perform it.
