import { promises as fs } from "node:fs";
import path from "node:path";
import type { ToolRecord } from "../../shared/types.js";

/**
 * Loads the RAG knowledge base (rag/categories/*.json) and provides simple
 * offline lexical retrieval over it. This intentionally avoids depending on
 * an embedding model so it works before any model backend is configured —
 * see docs/ARCHITECTURE.md §6 for the planned upgrade to a local vector
 * index (e.g. sqlite-vec) once the foundation is stable. Re-indexing against
 * a live Kali install's actually-installed tools is a separate, later pass
 * that must never overwrite these curated records.
 */

let cache: ToolRecord[] | null = null;

function ragDir(): string {
  // Packaged builds ship rag/ next to the app; dev runs resolve from cwd.
  return path.resolve(process.cwd(), "rag", "categories");
}

export async function loadToolRecords(): Promise<ToolRecord[]> {
  if (cache) return cache;
  const dir = ragDir();
  let files: string[] = [];
  try {
    files = (await fs.readdir(dir)).filter((f) => f.endsWith(".json"));
  } catch {
    cache = [];
    return cache;
  }
  const records: ToolRecord[] = [];
  for (const file of files) {
    try {
      const raw = await fs.readFile(path.join(dir, file), "utf8");
      const parsed = JSON.parse(raw) as ToolRecord[];
      if (Array.isArray(parsed)) records.push(...parsed);
    } catch (err) {
      console.error(`[rag] failed to load ${file}:`, err);
    }
  }
  cache = records;
  return records;
}

export async function listCategories(): Promise<string[]> {
  const records = await loadToolRecords();
  return [...new Set(records.map((r) => r.category))].sort();
}

function score(record: ToolRecord, terms: string[]): number {
  const haystacks = [
    { text: record.name.toLowerCase(), weight: 5 },
    { text: record.summary.toLowerCase(), weight: 2 },
    { text: record.useCases.join(" ").toLowerCase(), weight: 2 },
    { text: record.commands.map((c) => `${c.cmd} ${c.explanation}`).join(" ").toLowerCase(), weight: 1 },
    { text: record.related.join(" ").toLowerCase(), weight: 1 },
  ];
  let total = 0;
  for (const term of terms) {
    for (const h of haystacks) {
      if (h.text.includes(term)) total += h.weight;
    }
  }
  return total;
}

/** Lexical retrieval: scores every record against the query's terms. Good
 * enough for a curated few-hundred-tool base; revisit if/when the base grows
 * past what a linear scan can do interactively. */
export async function ragSearch(query: string, limit = 8): Promise<ToolRecord[]> {
  const records = await loadToolRecords();
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9.]+/)
    .filter((t) => t.length > 1);
  if (terms.length === 0) return records.slice(0, limit);

  return records
    .map((r) => ({ r, s: score(r, terms) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s)
    .slice(0, limit)
    .map((x) => x.r);
}

/** Invalidate the in-memory cache, e.g. after a live re-index. */
export function invalidateRagCache(): void {
  cache = null;
}
