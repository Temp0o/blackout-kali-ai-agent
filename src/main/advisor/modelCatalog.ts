/**
 * Curated candidate catalogs for the advisor (§1). Figures are approximate,
 * practical working numbers (Q4_K_M-class quantization for chat models,
 * the model's own published footprint for embedding models) — good enough
 * to rank candidates against available RAM/VRAM, not claimed as exact.
 * Extend these lists as better/newer models become the practical default;
 * nothing here is auto-downloaded (§1) — this just informs what to suggest.
 */

export interface ChatModelCandidate {
  ollamaTag: string;
  paramsB: number;
  approxRamGB: number; // running footprint at a practical quantization
  approxDownloadGB: number;
  contextTokens: number;
  notes: string;
}

export const CHAT_MODEL_CATALOG: ChatModelCandidate[] = [
  { ollamaTag: "qwen2.5:3b", paramsB: 3, approxRamGB: 2.5, approxDownloadGB: 2.0, contextTokens: 32768, notes: "Smallest practical general-purpose model; usable on CPU-only machines." },
  { ollamaTag: "llama3.2:3b", paramsB: 3, approxRamGB: 2.5, approxDownloadGB: 2.0, contextTokens: 128000, notes: "Similar footprint to qwen2.5:3b, long context." },
  { ollamaTag: "qwen2.5:7b", paramsB: 7, approxRamGB: 5.5, approxDownloadGB: 4.7, contextTokens: 32768, notes: "Good general reasoning/tool-use quality for its size; the usual sweet spot on 16GB RAM machines." },
  { ollamaTag: "llama3.1:8b", paramsB: 8, approxRamGB: 6, approxDownloadGB: 4.9, contextTokens: 128000, notes: "Comparable to qwen2.5:7b; slightly better long-context behavior." },
  { ollamaTag: "qwen2.5:14b", paramsB: 14, approxRamGB: 10, approxDownloadGB: 9.0, contextTokens: 32768, notes: "Noticeably better reasoning than the 7-8B tier; needs real headroom beyond just fitting." },
  { ollamaTag: "qwen2.5:32b", paramsB: 32, approxRamGB: 20, approxDownloadGB: 19.0, contextTokens: 32768, notes: "Strong general + coding ability; wants a GPU with ~20GB+ VRAM to be fast, usable but slow on CPU." },
  { ollamaTag: "llama3.1:70b-instruct-q4_K_M", paramsB: 70, approxRamGB: 42, approxDownloadGB: 40.0, contextTokens: 128000, notes: "High-end tier; needs a workstation GPU (or a lot of patience on CPU)." },
];

export interface EmbeddingModelCandidate {
  ollamaTag: string;
  dimensions: number;
  contextTokens: number;
  approxRamGB: number;
  approxDownloadGB: number;
  qualityNotes: string;
}

export const EMBEDDING_MODEL_CATALOG: EmbeddingModelCandidate[] = [
  { ollamaTag: "all-minilm", dimensions: 384, contextTokens: 256, approxRamGB: 0.15, approxDownloadGB: 0.05, qualityNotes: "Tiny and very fast; noticeably lower semantic quality than the others — fine on very constrained hardware, a real quality compromise otherwise." },
  { ollamaTag: "nomic-embed-text", dimensions: 768, contextTokens: 8192, approxRamGB: 0.3, approxDownloadGB: 0.27, qualityNotes: "Best practical default: strong retrieval quality, long context (handles a whole chunk easily), small footprint. Recommended unless hardware is extremely constrained or top-tier accuracy is worth the extra cost below." },
  { ollamaTag: "mxbai-embed-large", dimensions: 1024, contextTokens: 512, approxRamGB: 0.7, approxDownloadGB: 0.67, qualityNotes: "Higher embedding quality than nomic-embed-text on most retrieval benchmarks, larger vectors (more storage/compute per chunk), shorter context window." },
  { ollamaTag: "bge-m3", dimensions: 1024, contextTokens: 8192, approxRamGB: 1.2, approxDownloadGB: 1.2, qualityNotes: "Multilingual, long-context, high quality — the most capable option here, but the heaviest; only worth it with comfortable RAM headroom beyond the chat model." },
];
