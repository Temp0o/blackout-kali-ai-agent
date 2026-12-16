# Competitive analysis: overlapping open-source projects, and what Blackout took from them

This covers research into projects overlapping Blackout's goals (AI pentesting agents,
autonomous/multi-agent systems, Kali automation, local-LLM/RAG, terminal agents, target/evidence
management), done across three parallel research passes. Full per-project notes with source URLs
are kept in `docs/research/scratch-*.md` (not deleted, since they have detail this summary
compresses away); this document is the actionable synthesis and the record of what was actually
done as a result, not just found.

**Method note, stated honestly:** every license, star count, and code claim below was verified by
the research agents against the actual GitHub repo/API or an actual package registry — not taken
from a README's own claims or a blog post. Where a finding could not be verified (e.g. a repo was
unreachable or a claim in the press couldn't be checked against source), that's stated explicitly
rather than silently dropped. None of the projects below were cloned or vendored into Blackout —
reuse here means porting a *pattern* in Blackout's own TypeScript, with attribution noted in the
relevant file's comments, which is what every "implemented" item below actually did.

## Projects reviewed

| Project | License | What it is | Reuse verdict |
|---|---|---|---|
| **Pentest Copilot** (`bugbasesecurity/pentest-copilot`) | MIT, TS | Native-tool-calling pentest agent, Burp/Caido/Mythic integrations, 16 tools | **Pattern adopted** — approval/consent workflow (below) |
| **ARTEX** (`BaaRai/ARTEX`) | AGPL-3.0 | Pentest agent with an untrusted-output boundary, fail-loop detector, hierarchical step budgets | Idea-only (license), not yet implemented — see Next steps |
| **hackingBuddyGPT** (`ipa-lab/hackingBuddyGPT`) | MIT, Python | Academic agent-loop research harness, ground-truth task verification | Pattern identified, not yet implemented — see Next steps |
| **PentAGI** (`vxcontrol/pentagi`) | MIT, Go | 36k★, Docker-sandboxed multi-provider agent platform | README-level only; flagged for a follow-up source pass |
| **HexStrike AI** | MIT | MCP server over 150+ offensive tools | README-level only; closest analog to Blackout's Kali-RAG idea, flagged for follow-up |
| **CAI** (`aliasrobotics/cai`) | — | Cybersecurity AI agent framework | **Archived** (`archived: true`, 0 open issues) — not actively maintained, skip |
| **AutoPentest** (`JuliusHenke/autopentest`) | — | Automated pentest agent | Smaller/less active than the above; no unique pattern not already covered |
| **"Villager"** | unverified | Claimed in press to be an AI pentest tool reusing/misusing other projects' code | **Could not locate real source** (PyPI-only, no repo found); unverified malware-reuse allegations in press reporting — not touched, not a real finding either way |
| **sqlite-vec** (`asg017/sqlite-vec`) | Apache-2.0/MIT | SQLite vector-search extension | **Not adopted now** — see below |
| **quick-rag** (npm) | — | JS Ollama+BM25+vector hybrid RAG | **Dead** — all 33 published versions unpublished 2026-10-19; not installable |
| **node-pty** (`microsoft/node-pty`) | MIT | Native PTY bindings for Node | **Recommended, not yet wired in** — see Next steps |
| **xterm.js** (`xtermjs/xterm.js`) | MIT | Terminal UI component | Pairs with node-pty; same recommendation |
| **Faraday / Dradis CE / reNgine** | GPL-2.0/3.0 | Full pentest workflow platforms (target/evidence/reporting) | Design reference only (copyleft) — data-model ideas adopted, no code |

## What was actually implemented as a result

**Human-approval gate before every `execute_command`** (`src/main/agent/loop.ts`,
`AgentActivityPanel.tsx`, `SettingsPage.tsx` — committed separately). Directly modeled on Pentest
Copilot's `tool-approval.service.ts` consent-mode design (MIT, ported as a pattern, not copied
code, since the language/runtime differ in implementation but not in architecture): a pause-and-
wait-for-a-human-click mechanism, default on, configurable in Settings. This deliberately does
**not** include Pentest Copilot's `commandSafety.ts` regex danger-blocklist — that would reopen a
decision already made deliberately in this project (`tools.ts`'s own comment: "no allowlist or
destructive-command filter is layered on here by design... the model's own judgment is the
control, not an app-level policy engine"). The approval *workflow* and a content *filter* are
separable; only the former was built. Verified end-to-end against a real local model and the real
agent loop (approving ran the command for real; denying genuinely blocked it and the model handled
the denial gracefully) — not just typechecked.

## Decisions on the rest, with reasoning

**sqlite-vec: not worth adopting now.** It's a good, actively-maintained, prebuilt-binary-shipping
library — but adopting it would make it Blackout's *first* native dependency, needing
`electron-rebuild`/ABI handling that today's `package.json` (`"npmRebuild": false`, no native deps
beyond the optional `ssh2` crypto addon) doesn't need to deal with. At ~267 KB-scale records,
`JsonVectorStore`'s linear scan has no real performance problem to solve yet. Revisit if the corpus
grows roughly 10x or starts accumulating large per-session embeddings.

**node-pty: recommended, worth doing, not yet done.** Blackout's Terminal tab currently runs one
command at a time with no persistent shell/PTY, a known limitation. node-pty turned out to be a
better fit than first assumed: current upstream has moved to N-API (ABI-stable, no Electron-version-
specific rebuild) and ships prebuilt `win32-x64` binaries inside the npm package itself, so it
would *not* hit the native-build-toolchain friction `ssh2` did in this environment (verified by
downloading and inspecting the actual npm tarball, not just reading claims about it). Paired with
`xterm.js` (MIT, renderer-only, compatible with Blackout's `contextIsolation`+`sandbox: true`
hardening) this is a real path to a true interactive terminal. **Not implemented this pass** —
scope (main-process PTY lifecycle + IPC streaming + a new terminal UI component) is bigger than a
single incremental commit, and the verification above was package-level, not a live
`require('node-pty')` run inside Blackout's own Electron main process. That live check is the
concrete next step before writing any of the surrounding code.

**Dradis/reNgine data-model ideas, not their code (GPL):** Dradis's evidence shape — `(target,
finding, artifact_type, content, timestamp)` — maps cleanly onto Blackout's currently-missing
evidence/reporting feature (today there's only a `reporting-tools` RAG category, no structured
evidence store). reNgine's per-target out-of-scope regex is a cheap, high-value scoping guardrail
Blackout's Targets tab doesn't have yet. Neither implemented this pass; both are concrete,
scoped next steps rather than vague inspiration.

**Fusion method check (prompted by the RAG research pass):** `hybridSearch.ts` does min-max-
normalized weighted-score blending, not Reciprocal Rank Fusion (RRF) — a reasonable alternative the
research flagged as worth confirming. Checked directly: Blackout's own real measurement (see
`docs/RETRIEVAL.md`) already shows this scheme beating BM25-only (8/8 vs 6/8 on the eval set) with
real embeddings, so this is a validated-working design choice, not an unexamined gap — RRF remains
a reasonable thing to A/B if the eval set grows, not an urgent change.

## Also implemented this pass

**ARTEX's fail-loop detector, reimplemented from scratch in `loop.ts` (AGPL — idea only, no code
reuse: this is an independent implementation of the concept, not a port).** `MAX_STEPS = 8`
previously stopped a good run and a stuck-in-a-loop run identically. Added a per-(tool, args)
consecutive-failure counter: the exact same action throwing the exact same kind of failure 3 times
in a row now stops the run immediately with a clear "try something else" message, rather than
silently burning through the remaining step budget. Verified against the real loop code (not just
typechecked) with a deliberately-always-throwing fake tool: confirmed it stops at exactly 3
repeats with the expected message, and a non-repeating or successful action resets the counter.
Scope note: this catches a tool actually *throwing* (e.g. a backend/connection failure), not a
command that runs and returns a non-zero exit code as ordinary output — `execute_command` reports
exit codes as data, not exceptions, so a repeating-but-"successful" failing command (e.g. `exit
code: 1` every time) isn't covered by this specific mechanism yet.

## Next steps flagged, not yet done (so they aren't silently lost)

1. **hackingBuddyGPT's ground-truth verification pattern (MIT).** Nothing in `loop.ts`/`tools.ts`
   today checks a model's `FINAL:` claim (e.g. "command succeeded", "got root") against the actual
   captured exec-backend output/exit code — it's trusted as narration. A verification wrapper that
   checks real signals before treating a consequential claim as true is directly portable.
   (Note: the related `requestApproval`/approval-gate work this pass did not replace this — they
   address different failure modes, approval before action vs. verification after it.)
3. **A live `require('node-pty')` smoke test inside Blackout's actual Electron main process**,
   confirming the prebuilt-binary claim holds in this app specifically, before committing to the
   PTY/xterm.js terminal rework.
4. **A source-level (not just README) pass on PentAGI and HexStrike AI** — both MIT, both large,
   both flagged by their respective research passes as having the broadest feature overlap with
   Blackout's own direction, and neither has been read past metadata/README yet.
5. **Evidence/reporting data model** (Dradis-inspired) and **per-target out-of-scope regex**
   (reNgine-inspired) for the Targets tab — concrete, scoped, not yet started.
