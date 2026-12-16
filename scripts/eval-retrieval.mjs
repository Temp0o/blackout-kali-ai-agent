#!/usr/bin/env node
/**
 * Standalone retrieval-quality evaluation for the RAG pipeline (§6).
 * Deliberately has no Electron/Ollama dependency so it runs anywhere with
 * plain Node — it re-implements the same BM25 and fusion logic as
 * src/main/rag/{bm25,hybridSearch}.ts over the real rag/categories/*.json
 * content, so the numbers below reflect the actual knowledge base.
 *
 * IMPORTANT HONESTY NOTE, read before trusting any number this prints:
 * There is no Ollama instance in the environment this script was developed
 * and run in, so this file's own run below uses a deterministic
 * bag-of-hashed-tokens "embedding" (see src/main/rag/embeddings/hashFallback.ts)
 * as a stand-in — NOT a real semantic embedding model. That stand-in is
 * still fundamentally lexical (it rewards shared tokens, just like BM25), so
 * it is expected to show little or no improvement over BM25 alone on
 * queries that deliberately use different wording than the docs. That is
 * the correct, honest result for a non-semantic stand-in — it is not a
 * measurement of what a real embedding model (e.g. nomic-embed-text via
 * Ollama) would do. Re-run this script with --ollama <model> once a real
 * local embedding model is available to get a meaningful before/after
 * comparison; usage is printed with --help.
 *
 * Usage:
 *   node scripts/eval-retrieval.mjs                 # hash-fallback stand-in (offline, always runs)
 *   node scripts/eval-retrieval.mjs --ollama <model> # real semantic embeddings via a running Ollama
 */

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ragDir = path.resolve(__dirname, "..", "rag", "categories");

const args = process.argv.slice(2);
if (args.includes("--help")) {
  console.log(
    "Usage: node scripts/eval-retrieval.mjs [--ollama <model>] [--ollama-url <url>]\n" +
      "  No flags: uses the non-semantic hash-fallback stand-in (always runs, no server needed).\n" +
      "  --ollama <model>: uses a real embedding model via a running local Ollama server.",
  );
  process.exit(0);
}
const ollamaModel = args.includes("--ollama") ? args[args.indexOf("--ollama") + 1] : null;
const ollamaUrl = args.includes("--ollama-url") ? args[args.indexOf("--ollama-url") + 1] : "http://127.0.0.1:11434";

// ---------- load knowledge base ----------
function loadToolRecords() {
  const records = [];
  for (const file of readdirSync(ragDir).filter((f) => f.endsWith(".json"))) {
    records.push(...JSON.parse(readFileSync(path.join(ragDir, file), "utf8")));
  }
  return records;
}

function chunkToolRecords(records) {
  const chunks = [];
  for (const r of records) {
    chunks.push({
      id: `${r.name}::overview`,
      toolName: r.name,
      text: `${r.name} (${r.category}): ${r.summary}\nUse cases: ${r.useCases.join("; ")}`,
    });
    r.commands.forEach((c, i) => {
      chunks.push({
        id: `${r.name}::command::${i}`,
        toolName: r.name,
        text: `${r.name} command: ${c.cmd}\n${c.explanation}\nExample: ${c.example}`,
      });
    });
  }
  return chunks;
}

// ---------- BM25 (mirrors src/main/rag/bm25.ts) ----------
const K1 = 1.5,
  B = 0.75;
function tokenize(text) {
  return text.toLowerCase().match(/[a-z0-9.]+/g) ?? [];
}
function buildBm25(chunks) {
  const docTokens = new Map();
  const df = new Map();
  let totalLen = 0;
  for (const c of chunks) {
    const tokens = tokenize(c.text);
    docTokens.set(c.id, tokens);
    totalLen += tokens.length;
    for (const term of new Set(tokens)) df.set(term, (df.get(term) ?? 0) + 1);
  }
  const avgLen = totalLen / chunks.length;
  const docCount = chunks.length;
  const idf = (term) => {
    const d = df.get(term) ?? 0;
    return Math.log(1 + (docCount - d + 0.5) / (d + 0.5));
  };
  return function scoreAll(query) {
    const qTerms = tokenize(query);
    const scores = new Map();
    for (const [id, tokens] of docTokens) {
      const len = tokens.length || 1;
      let score = 0;
      for (const term of qTerms) {
        const tf = tokens.filter((t) => t === term).length;
        if (tf === 0) continue;
        score += idf(term) * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + B * (len / avgLen))));
      }
      if (score > 0) scores.set(id, score);
    }
    return scores;
  };
}

// ---------- hash-fallback "embedding" (mirrors hashFallback.ts) ----------
const DIM = 256;
function hashEmbed(text) {
  const vec = new Array(DIM).fill(0);
  for (const token of tokenize(text)) {
    let h = 2166136261;
    for (let i = 0; i < token.length; i++) {
      h ^= token.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    vec[Math.abs(h) % DIM] += 1;
  }
  const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0)) || 1;
  return vec.map((v) => v / norm);
}

async function ollamaEmbed(text) {
  const res = await fetch(`${ollamaUrl}/api/embed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model: ollamaModel, input: [text] }),
  });
  if (!res.ok) throw new Error(`Ollama embed failed: HTTP ${res.status}`);
  const data = await res.json();
  return data.embeddings[0];
}

function cosine(a, b) {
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

function normalize(scores) {
  const values = [...scores.values()];
  if (values.length === 0) return scores;
  const min = Math.min(...values),
    max = Math.max(...values);
  const range = max - min || 1;
  return new Map([...scores.entries()].map(([k, v]) => [k, (v - min) / range]));
}

function topTools(scoreMap, chunks, limit) {
  const byTool = new Map();
  for (const [id, score] of scoreMap) {
    const chunk = chunks.find((c) => c.id === id);
    const prev = byTool.get(chunk.toolName) ?? 0;
    byTool.set(chunk.toolName, Math.max(prev, score));
  }
  return [...byTool.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([name]) => name);
}

// ---------- eval set: deliberately worded differently than the docs ----------
const EVAL_QUERIES = [
  { query: "break into a wifi password", expect: ["aircrack-ng", "wifite", "hashcat"] },
  { query: "find which ports are open on a server", expect: ["nmap", "masscan", "rustscan"] },
  { query: "look for sql injection flaws in a website", expect: ["sqlmap"] },
  { query: "capture network traffic between two computers", expect: ["wireshark", "tshark", "tcpdump"] },
  { query: "guess someone's ssh login", expect: ["hydra", "medusa", "patator"] },
  { query: "check a website for known vulnerabilities", expect: ["nikto", "nuclei", "wpscan"] },
  { query: "put a wifi card into monitor mode", expect: ["airmon-ng"] },
  { query: "look up a known exploit by CVE number", expect: ["searchsploit", "metasploit-framework"] },
];

async function main() {
  const records = loadToolRecords();
  const chunks = chunkToolRecords(records);
  const bm25ScoreAll = buildBm25(chunks);

  const embed = ollamaModel ? ollamaEmbed : async (t) => hashEmbed(t);
  const mode = ollamaModel ? `Ollama model "${ollamaModel}"` : "hash-fallback stand-in (NOT semantic)";
  console.log(`Embedding mode: ${mode}\n`);

  // Pre-embed every chunk once.
  const chunkVectors = new Map();
  for (const c of chunks) chunkVectors.set(c.id, await embed(c.text));

  let bm25Hits = 0,
    hybridHits = 0;
  const rows = [];

  for (const { query, expect } of EVAL_QUERIES) {
    const bm25Raw = bm25ScoreAll(query);
    const bm25Norm = normalize(bm25Raw);
    const bm25Top = topTools(bm25Norm, chunks, 5);

    const qVec = await embed(query);
    const vecRaw = new Map(chunks.map((c) => [c.id, cosine(qVec, chunkVectors.get(c.id))]));
    const vecNorm = normalize(vecRaw);

    const fused = new Map();
    for (const c of chunks) {
      const v = vecNorm.get(c.id) ?? 0;
      const k = bm25Norm.get(c.id) ?? 0;
      // Matches src/main/rag/hybridSearch.ts's tuned default (see docs/RETRIEVAL.md).
      fused.set(c.id, 0.85 * v + 0.15 * k);
    }
    const hybridTop = topTools(fused, chunks, 5);

    const bm25Hit = bm25Top.some((t) => expect.includes(t));
    const hybridHit = hybridTop.some((t) => expect.includes(t));
    if (bm25Hit) bm25Hits++;
    if (hybridHit) hybridHits++;

    rows.push({ query, expect: expect.join("/"), bm25Top: bm25Top.join(", "), bm25Hit, hybridTop: hybridTop.join(", "), hybridHit });
  }

  for (const r of rows) {
    console.log(`Query: "${r.query}"  (expect one of: ${r.expect})`);
    console.log(`  BM25-only  top5: ${r.bm25Top}  ${r.bm25Hit ? "✅ hit" : "❌ miss"}`);
    console.log(`  Hybrid     top5: ${r.hybridTop}  ${r.hybridHit ? "✅ hit" : "❌ miss"}`);
    console.log();
  }

  console.log(`Recall@5 — BM25-only: ${bm25Hits}/${EVAL_QUERIES.length}, Hybrid: ${hybridHits}/${EVAL_QUERIES.length}`);
  if (!ollamaModel) {
    console.log(
      "\nNote: hybrid used the non-semantic hash-fallback stand-in, so parity (or no\n" +
        "improvement) over BM25 here is the expected, honest result — it is not a\n" +
        "measurement of real semantic retrieval quality. Re-run with --ollama <model>\n" +
        "against a real embedding model for that comparison.",
    );
  }
}

main();
