#!/usr/bin/env node
/**
 * Maintainability check for the RAG knowledge base (§5): flags tool names
 * that appear in more than one category file (a maintenance bug per
 * rag/SCHEMA.md — every tool belongs to exactly one category file), plus a
 * quick summary of "unverified"/missing-confidence and stale entries so
 * growth doesn't quietly outrun upkeep.
 *
 * Usage: node scripts/check-rag-duplicates.mjs
 * Exits non-zero if duplicates are found (safe to wire into CI later).
 */

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ragDir = path.resolve(__dirname, "..", "rag", "categories");

const byName = new Map(); // name -> [{file, category}]
let total = 0;
let unverifiedOrUnset = 0;
let withSource = 0;
let noLastVerified = 0;

for (const file of readdirSync(ragDir).filter((f) => f.endsWith(".json"))) {
  const records = JSON.parse(readFileSync(path.join(ragDir, file), "utf8"));
  for (const r of records) {
    total++;
    if (r.category !== file.replace(/\.json$/, "")) {
      console.warn(`WARNING: ${file} — "${r.name}" has category "${r.category}", expected "${file.replace(/\.json$/, "")}"`);
    }
    const entry = byName.get(r.name) ?? [];
    entry.push({ file, category: r.category });
    byName.set(r.name, entry);

    if (r.confidence !== "verified") unverifiedOrUnset++;
    if (r.sourceUrls?.length) withSource++;
    if (!r.lastVerified) noLastVerified++;
  }
}

const duplicates = [...byName.entries()].filter(([, locs]) => locs.length > 1);

console.log(`Scanned ${total} tool records across ${readdirSync(ragDir).filter((f) => f.endsWith(".json")).length} category files.`);
console.log(`With sourceUrls: ${withSource}/${total}. No lastVerified date: ${noLastVerified}/${total}. Not marked "verified": ${unverifiedOrUnset}/${total}.`);
console.log();

if (duplicates.length === 0) {
  console.log("No duplicate tool names across category files.");
  process.exit(0);
}

console.log(`${duplicates.length} duplicate tool name(s) found:`);
for (const [name, locs] of duplicates) {
  console.log(`  "${name}": ${locs.map((l) => l.file).join(", ")}`);
}
process.exit(1);
