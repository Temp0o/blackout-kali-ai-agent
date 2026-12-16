# Research: Kali-automation / LLM-agent / local-RAG landscape (for Blackout)

Date: 2026-12-16
Scope: survey of overlapping/competing open-source projects to inform real implementation
decisions for Blackout's Kali tool knowledge base (hybrid BM25 + embedding RAG, Ollama for
local embeddings, `JsonVectorStore` today) and the Kali-automation/agent space generally.

Verification method: GitHub REST API (`api.github.com`) for license/stars/last-push, raw
READMEs via `raw.githubusercontent.com`, npm registry metadata via `registry.npmjs.org`, and
the `alexgarcia.xyz/sqlite-vec` docs site. All dates below reflect "today" = 2026-12-16 per the
sandbox clock. No repo was cloned or executed; this is metadata + README-level inspection, not
a full code read, so treat internal-architecture claims as README-reported, not independently
confirmed against source.

---

## 1. Kali-as-MCP-server projects

Several independent projects expose Kali tools to an LLM over MCP. None of these are official
Kali/OffSec products (one explicitly disclaims affiliation).

| Project | License | Stars | Last push | Notes |
|---|---|---|---|---|
| [k3nn3dy-ai/kali-mcp](https://github.com/k3nn3dy-ai/kali-mcp) | none declared | 26 | 2026-03-07 | Dockerized MCP server on Kali, SSE transport, ~35 tools. |
| [cyberillo/kali-mcp-server](https://github.com/cyberillo/kali-mcp-server) | MIT | 12 | 2026-12-02 | Python MCP server, Docker-provisioned (nmap, sqlmap, tcpdump, metasploit, etc). Actively pushed. |
| [weirdmachine64/kali-docker-mcp](https://github.com/weirdmachine64/kali-docker-mcp) | Apache-2.0 | 18 | 2025-11-01 | Minimal — exposes only `run_kali_command` + a job-status tool. Explicitly not affiliated with OffSec/Kali. |
| zebbern-kali-mcp (PyPI) | — | — | — | Claims 145+ tools via Docker; not verified beyond PyPI listing. |
| `kali-server-mcp` (official Kali package, kali.org/tools) | — | — | updated 2025-09-02 | This is the closest thing to an "official" entry — a Kali API server on port 5000. Worth checking directly if Blackout wants a blessed reference for what Kali itself considers a sane MCP tool surface. |

**Takeaway for Blackout:** these are all "LLM talks to a container running Kali over MCP"
patterns — conceptually similar to Blackout's local/SSH execution backends, but none appear to
ship a curated, RAG-searchable knowledge base of tool semantics (flags, output formats, when to
use what) the way Blackout's 267-tool KB does. The tool-count arms race (35 → 145+) without a
retrieval layer on top suggests Blackout's RAG-over-tool-knowledge approach is differentiated,
not redundant. Nothing here is a pull-in dependency — at most these are architecture reference
points for the MCP tool-surface shape (one tool per Kali binary + a generic `run_command`
escape hatch), which Blackout's local/SSH execution backends already cover more deliberately
(no single project stood out as worth adopting code from — license and maintenance signal is
weak across the board, stars in the 10s–20s, several with no declared license).

## 2. "Pentest copilot" / agent frameworks

| Project | License | Stars | Last push | What it does |
|---|---|---|---|---|
| [GreyDGL/PentestGPT](https://github.com/GreyDGL/PentestGPT) | MIT | 16,933 | 2026-07-14 | Published at USENIX Security 2024. v1.0 "agentic upgrade": multi-stage pipeline (recon → exploit → walkthrough for CTF; asset discovery → vuln ID → report for pentests), drives Claude Code or Codex as the execution backend for the autonomous mode. A separate "legacy" interactive mode supports OpenAI/Anthropic/Gemini/DeepSeek/xAI/Qwen/Moonshot **and local Ollama**. Session persistence (save/resume). |
| [GH05TCREW/pentestagent](https://github.com/GH05TCREW/pentestagent) | MIT | 3,387 | 2026-12-07 | AI agent framework for black-box testing (bug bounty/red-team/pentest). TUI with assisted-chat, autonomous-agent, and multi-agent-crew modes. Docker Kali build profile (`docker compose --profile kali build`); agent uses nmap/msfconsole/sqlmap etc. directly via a terminal tool. Actively maintained (pushed within the last 2 weeks). |
| [projectdiscovery/nuclei](https://github.com/projectdiscovery/nuclei) | MIT | 33,833 | 2026-12-16 (today) | Not an LLM project — a YAML-DSL vulnerability scanner. Extremely active, huge community template library. |
| ptai (PyPI) | — | — | — | Autonomous pentest agent CLI, caps spend per engagement at $10 by default — a nice UX idea (cost-of-engagement guardrail) worth considering for Blackout's own agent loop. |

**Architecture note (unverified beyond README):** PentestGPT's "legacy" mode is the one
structurally closest to Blackout (multi-provider LLM incl. local Ollama, interactive, tool
execution), but its README gives no indication it uses a RAG/vector knowledge base over tool
semantics — it appears to rely on the underlying LLM's own knowledge of tool usage plus
structured staged prompting, not retrieval. That's a meaningful architectural difference from
Blackout and a point in favor of Blackout's approach being non-redundant, not a reason to adopt
their code.

**Nuclei's template pattern (reusable idea, not code):** fetched a live nuclei-templates
example (`CVE-2023-0669.yaml`). Structure worth borrowing conceptually for Blackout's Kali tool
KB entries:
- `id` + `info` block (`name`, `author`, `severity`, `description`, `remediation`, `reference[]`,
  `classification` (CVSS/CWE/CVE ids), `metadata` (vendor/product/shodan-query/fofa-query),
  `tags[]`) — i.e., every check/tool entry carries structured provenance and classification
  metadata, not just free text.
- The actual probe/request logic is a separate typed block (`http:`, with `matchers-condition`
  and typed `matchers` — `word`/`status`/etc.) cleanly separated from the descriptive metadata.

This maps well onto what a Kali tool KB record *should* look like if Blackout wants richer
structured fields (CVE/CWE tags, severity, reference links) alongside the existing BM25/embedding
text — but nuclei's actual Go matcher engine and DSL are not something to pull in; it solves a
different problem (active template-driven scanning vs. a tool-knowledge retrieval corpus). The
one borrowable technique: enforce a structured-metadata schema (tags, classification fields) on
each KB entry now, even before touching retrieval, since it costs little and pays off in filtering
and in Tool-detail provenance surfacing (which commit 6a61c14 already started doing for RAG v2
provenance fields).

## 3. Local RAG / Ollama hybrid-retrieval patterns

- **quick-rag (emredeveloper/quick-rag, npm)** — closest textual match to "Ollama + BM25 +
  vector hybrid in JS," README describes BM25 sparse retrieval (pure JS, zero deps) fused with
  vector search via **RRF (Reciprocal Rank Fusion)**, reranking with multi-signal scoring
  (keyword/semantic/coverage), an LRU/embedding/query cache layer, and a `SmartRetriever`.
  **Verification finding, important:** querying the npm registry directly
  (`registry.npmjs.org/quick-rag`) shows the **entire package was unpublished on
  2026-10-19** — all 33 published versions (0.7.0 through 2.5.3) show under an `"unpublished"`
  key with no currently installable version. **Do not add this as a dependency** — it is not
  installable from npm right now, and an unpublished-then-maybe-republished package is a bad
  supply-chain bet regardless. The *idea* worth stealing (and apparently already standard in
  Blackout's own hybrid implementation per commit 6258a17) is RRF fusion of BM25 + vector scores
  rather than a weighted-sum blend — RRF is rank-based and needs no score normalization between
  BM25 and cosine-similarity scales, which is a common correctness bug in hand-rolled hybrid
  search. Worth double-checking Blackout's own fusion function uses RRF (or an equivalent
  rank-based combination) rather than naively averaging raw BM25 and cosine scores, since those
  are on incomparable scales.
- Several DEV.to/tutorial-grade "Ollama + nomic-embed-text + Node" walkthroughs exist but are
  single-file demos, not libraries — nothing there rises to "worth adopting," they're the same
  level of complexity Blackout's own pipeline already exceeds.
- LlamaIndex.ts / LangChain.js Ollama integrations were not deep-dived (out of scope per the
  instruction to focus on techniques, not frameworks) — Blackout's pipeline is custom and
  working, and pulling in a framework of that size for one retrieval step would be a net
  regression in control/debuggability, not an improvement.

## 4. sqlite-vec — the specific question: swap in for `JsonVectorStore`?

Repo: [asg017/sqlite-vec](https://github.com/asg017/sqlite-vec). Verified directly via GitHub
API + npm registry + the project's own docs site (`alexgarcia.xyz/sqlite-vec`):

- **License:** dual Apache-2.0 / MIT (both `LICENSE-APACHE` and `LICENSE-MIT` present in repo
  root) — no licensing obstacle.
- **Maintenance:** very active — 8,302 stars, last push 2026-05-18, regular alpha releases
  (`v0.1.10-alpha.4` as of 2026-05-18). A Mozilla Builders-sponsored project (also Fly.io, Turso,
  SQLite Cloud backing) — strong credibility signal.
- **Stability caveat, stated by the project itself:** README explicitly flags
  `> [!IMPORTANT] sqlite-vec is a pre-v1, so expect breaking changes!` The npm `latest` dist-tag
  is `0.1.9` (published 2026-03-31) — pre-1.0, by the maintainer's own framing, even though the
  underlying repo has moved on to 0.1.10-alpha releases not yet promoted to `latest` on npm.
- **Node.js support, concretely:**
  - `npm install sqlite-vec` — ships as **prebuilt native binaries via optionalDependencies**:
    `sqlite-vec-linux-x64`, `sqlite-vec-linux-arm64`, `sqlite-vec-darwin-x64`,
    `sqlite-vec-darwin-arm64`, `sqlite-vec-windows-x64`. **No compile step, no node-gyp** for
    the extension itself — confirmed from the npm registry's `optionalDependencies` field on the
    live package.
  - Usage: `sqliteVec.load(db)` where `db` is a connection from **`better-sqlite3`**,
    **`node:sqlite`** (Node 23.5+ built-in), **`node-sqlite3`**, or Deno/Bun equivalents. It's a
    loadable SQLite extension, not a standalone database driver — you still need one of those
    driver packages.
  - A separately-maintained fork, `@photostructure/sqlite-vec`, adds prebuilt binaries for
    Alpine/musl and Windows ARM64 and drops the non-Node bindings — relevant only if Blackout
    ever targets musl-based Linux or Windows ARM64 packaging; not needed for the stated
    Windows-first + Kali-Linux-native targets.

**The real blocker for Blackout specifically is Electron, not sqlite-vec:** Blackout's
`package.json` has zero native-module dependencies today (`ssh2`, `react`, `react-dom` are the
only runtime deps — `ssh2`'s native crypto bits are optional/pure-JS fallback). Adding
`better-sqlite3` (the realistic driver choice, since `node:sqlite` requires Node 23.5+ and
Electron 33 bundles a Node line well before that — confirmed only by Electron's known
Chromium/Node pairing, not re-verified here against the exact Electron 33 Node version, so treat
this as a caveat to confirm, not a settled fact) means:
1. A **native node module that must be rebuilt against Electron's ABI** (via
   `electron-rebuild`/`@electron/rebuild` or equivalent), not just `npm install`.
2. `electron-builder` packaging must correctly stage the platform-specific prebuilt binary for
   each of Blackout's two build targets (`win`: nsis/portable, `linux`: AppImage/deb) — i.e. two
   more native artifacts to get right in `files`/`asarUnpack`, where today there are none.
3. `npm rebuild` is currently disabled in the build config (`"npmRebuild": false`) — introducing
   a native module reopens a question that's currently moot.

## Recommendation: is swapping `JsonVectorStore` for sqlite-vec worth doing now?

**No, not now.** Reasoning:

1. **The current store's own doc comment is correct and still true.** `jsonVectorStore.ts`
   says explicitly: "revisit (e.g. sqlite-vec) only if the corpus grows past what an in-memory
   scan can do interactively." The KB is ~267 tools (per commit 4ea3f69) — a linear
   cosine-similarity scan over a few hundred short vectors is sub-millisecond in practice. There
   is no performance problem to solve yet.
2. **sqlite-vec is a credible, well-licensed, well-maintained choice *when* the move is needed**
   — Apache-2.0/MIT, prebuilt Windows/Linux binaries via optionalDependencies, genuine
   Mozilla-backed maintenance, clean `better-sqlite3`/`node:sqlite` integration. If/when the KB
   grows by an order of magnitude (thousands of chunks, or per-engagement/per-target embeddings
   accumulating over time rather than a fixed tool catalog), it's the right next step, not a
   framework-shaped overcorrection.
3. **But adopting it now imports real cost for no present benefit:** it would be Blackout's
   first native dependency, which changes the packaging story (`npmRebuild`, `electron-builder`
   native-binary staging) and the per-platform testing surface (Windows + Kali/Linux) for a
   problem the current `JsonVectorStore` doesn't have. Pre-1.0 status is a secondary but real
   concern — breaking changes in the extension's SQL surface are explicitly expected by its own
   maintainer, so pinning and testing discipline would be needed.
4. **Trigger condition to revisit:** when the KB's chunk count grows roughly 10x+ (thousands of
   records), when Blackout starts storing per-session/per-target embeddings that accumulate
   without bound (rather than a fixed, rebuilt-from-source tool catalog), or when cold-start
   `load()`-into-memory time becomes user-visible — any of those is the signal to revisit, and
   sqlite-vec should be the first thing tried when that day comes.

---

## Other notes / verification gaps

- I did not clone or execute any of these repos — assessment is from GitHub metadata, README
  text, and the sqlite-vec docs site. Internal-architecture claims for PentestGPT/pentestagent
  (e.g. "no RAG layer") are inferred from README silence on the topic, not confirmed by reading
  their source — flag this if a future decision leans heavily on that specific claim.
- Did not verify Electron 33's exact bundled Node.js version against the `node:sqlite` module's
  minimum (23.5.0) — flagged above as a caveat, not a verified fact. Worth a 2-minute check
  (`electron --version` in this repo's installed `electron` package, cross-referenced against
  electronjs.org's Node-version table) before any future sqlite-vec implementation work.
- `k3nn3dy-ai/kali-mcp` and the zebbern-kali-mcp PyPI package were evaluated from search-result
  descriptions and one GitHub API call each — not README-read in full.
- No "Kali Linux + LLM agent" project found that pairs an agent with its own curated,
  RAG-searchable tool-knowledge base the way Blackout does; this is the strongest differentiation
  signal found, but absence-of-evidence from a non-exhaustive search isn't proof none exists.
