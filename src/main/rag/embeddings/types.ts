/**
 * Embedding provider abstraction (§6). Deliberately separate from the chat
 * ModelProvider interface (src/main/providers/types.ts) — a user may want a
 * small, fast embedding model even while chatting with a larger one, and
 * the two have different APIs (embed vs. chat). Keeping this its own
 * interface is what lets the embedding backend and the vector store
 * (../vectorStore/types.ts) each be swapped independently later.
 */
export interface EmbeddingProvider {
  readonly label: string;
  readonly dimensions: number | null; // null until the first real embed() call reveals it
  embed(texts: string[]): Promise<number[][]>;
}

export class EmbeddingError extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = "EmbeddingError";
  }
}
