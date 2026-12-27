import { promises as fs } from "node:fs";
import path from "node:path";
import { app } from "electron";
function indexPath() {
    const base = app?.isReady?.() ? app.getPath("userData") : path.resolve(process.cwd(), "local-data");
    return path.join(base, "rag-index", "vectors.json");
}
/**
 * Simple file-backed vector store: loads everything into memory and does a
 * linear cosine-similarity scan. Entirely adequate for a knowledge base of a
 * few hundred tools/chunks; revisit (e.g. sqlite-vec) only if the corpus
 * grows past what an in-memory scan can do interactively (§6).
 */
export class JsonVectorStore {
    records = new Map();
    loaded = false;
    async load() {
        if (this.loaded)
            return;
        try {
            const raw = await fs.readFile(indexPath(), "utf8");
            const parsed = JSON.parse(raw);
            for (const r of parsed)
                this.records.set(r.id, r);
        }
        catch {
            // No index yet — fine, starts empty until buildIndex() runs.
        }
        this.loaded = true;
    }
    async save() {
        const p = indexPath();
        await fs.mkdir(path.dirname(p), { recursive: true });
        await fs.writeFile(p, JSON.stringify([...this.records.values()]), "utf8");
    }
    all() {
        return [...this.records.values()];
    }
    upsert(records) {
        for (const r of records)
            this.records.set(r.id, r);
    }
    deleteWhereNotIn(keepIds) {
        for (const id of [...this.records.keys()]) {
            if (!keepIds.has(id))
                this.records.delete(id);
        }
    }
    getHash(id) {
        return this.records.get(id)?.hash;
    }
}
