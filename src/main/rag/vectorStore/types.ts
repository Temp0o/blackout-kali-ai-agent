export interface VectorRecord {
  id: string;
  vector: number[];
  text: string;
  hash: string;
  metadata: {
    toolName: string;
    category: string;
    kind: "overview" | "command";
  };
}

/**
 * Vector storage abstraction (§6). A plain file-backed store today
 * (JsonVectorStore) — swapping in sqlite-vec or another engine later means
 * implementing this interface, not touching the indexer or hybrid search.
 */
export interface VectorStore {
  load(): Promise<void>;
  save(): Promise<void>;
  all(): VectorRecord[];
  upsert(records: VectorRecord[]): void;
  deleteWhereNotIn(keepIds: Set<string>): void;
  getHash(id: string): string | undefined;
}
