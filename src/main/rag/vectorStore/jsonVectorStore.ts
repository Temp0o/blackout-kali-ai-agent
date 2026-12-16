import { promises as fs } from "node:fs";
import path from "node:path";
import { app } from "electron";
import type { VectorRecord, VectorStore } from "./types.js";

function indexPath(): string {
  const base = app?.isReady?.() ? app.getPath("userData") : path.resolve(process.cwd(), "local-data");
  return path.join(base, "rag-index", "vectors.json");
}

/**
 * Simple file-backed vector store: loads everything into memory and does a
 * linear cosine-similarity scan. Entirely adequate for a knowledge base of a
 * few hundred tools/chunks; revisit (e.g. sqlite-vec) only if the corpus
 * grows past what an in-memory scan can do interactively (§6).
 */
export class JsonVectorStore implements VectorStore {
  private records = new Map<string, VectorRecord>();
  private loaded = false;

  async load(): Promise<void> {
    if (this.loaded) return;
    try {
      const raw = await fs.readFile(indexPath(), "utf8");
      const parsed = JSON.parse(raw) as VectorRecord[];
      for (const r of parsed) this.records.set(r.id, r);
    } catch {
      // No index yet — fine, starts empty until buildIndex() runs.
    }
    this.loaded = true;
  }

  async save(): Promise<void> {
    const p = indexPath();
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, JSON.stringify([...this.records.values()]), "utf8");
  }

  all(): VectorRecord[] {
    return [...this.records.values()];
  }

  upsert(records: VectorRecord[]): void {
    for (const r of records) this.records.set(r.id, r);
  }

  deleteWhereNotIn(keepIds: Set<string>): void {
    for (const id of [...this.records.keys()]) {
      if (!keepIds.has(id)) this.records.delete(id);
    }
  }

  getHash(id: string): string | undefined {
    return this.records.get(id)?.hash;
  }
}
