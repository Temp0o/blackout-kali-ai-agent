# Research scratchpad: terminal/PTY, agent-terminal projects, and reporting/scope tools

Research date: 2026-12-16. Verification method: GitHub repo pages + raw file fetches (package.json,
binding.gyp, npm tarball contents) via `ctx_execute`/curl, plus WebSearch for context not directly
checkable from source. Everything under "Verified from source" below was confirmed by pulling the
actual file; everything under "From search, not independently verified" is marked as such.

---

## 1. node-pty (microsoft/node-pty) — PRIORITY FINDING

**What it is:** The standard Node.js native addon for forking real pseudo-terminals (ConPTY on
Windows, forkpty/openpty on Unix). This is what VS Code's integrated terminal, Hyper, and most
Electron-based terminal apps use under xterm.js.

**License:** MIT (Christopher Jeffrey 2012-2015, Daniel Imms 2016, Microsoft Corporation 2018).
Verified from `LICENSE`/README copyright block. No copyleft concerns for bundling into Blackout.

**Verified from source (this is the actionable part):**

- Current stable release is **1.1.0** (not a beta — confirmed via `registry.npmjs.org/node-pty/1.1.0`
  and the `main` branch `package.json`).
- `package.json` dependencies: `"node-addon-api": "^7.1.0"` — node-pty has moved from the old
  NAN/V8-ABI-specific native binding model to **N-API (Node-API)**. N-API is ABI-stable across
  Node.js *and* Electron versions, which is the whole reason this is actionable for Blackout: a
  single compiled `.node` file keeps working across Electron upgrades without a rebuild, unlike
  V8-ABI-era native addons (the kind of addon that caused Blackout's `ssh2` optional crypto addon
  friction).
- `"install": "node scripts/prebuild.js || node-gyp rebuild"` — install only falls back to
  `node-gyp rebuild` (which needs Python + a C++ toolchain) if a matching prebuilt binary isn't
  found for the current `process.platform`-`process.arch`.
- I downloaded the actual `node-pty-1.1.0.tgz` tarball from the npm registry and listed its
  contents. It ships prebuilt binaries **inside the npm package itself** (not a separate
  prebuild-install download step) for:
  - `prebuilds/win32-x64/` — `pty.node`, `conpty.node`, `conpty_console_list.node`, `conpty.dll`,
    `winpty.dll`, `winpty-agent.exe`, `OpenConsole.exe` (+ `.pdb` symbol files)
  - `prebuilds/win32-arm64/` — same set
  - `prebuilds/darwin-x64/` and `prebuilds/darwin-arm64/` — `pty.node`, `spawn-helper`
  - **No `prebuilds/linux-*` directory exists.** Linux installs still fall through to
    `node-gyp rebuild`, which per the README needs `sudo apt install -y make python build-essential`
    (lightweight compared to the Windows toolchain, and consistent with how most Kali/Debian
    pentest boxes are already set up for building tools from source).
- Build requirements *only when a prebuild is missing* (confirmed from README, Windows section):
  Python, a C++ compiler, the Windows SDK ("Desktop C++ Apps" component), and Spectre-mitigated
  MSVC libraries. This is the exact toolchain this dev environment lacks (verified: no
  `Program Files\Microsoft Visual Studio` directory on this machine, Python 3.14 present but no MSVC).
  **This toolchain requirement does not apply to Windows x64/arm64 installs of node-pty 1.1.0**,
  because the prebuilt `.node` files are already in the package.
- `node-pty` requires **Node.js 16+ or Electron 19+** (README "Dependencies" section). Blackout
  runs Electron ^33.2.0 — comfortably satisfied.

**Answering the actual question — can node-pty be added without a native build toolchain here:**
**Yes, on Windows.** `npm install node-pty` on win32-x64 (or arm64) resolves to the bundled
prebuilt `pty.node`/`conpty.node` with no `node-gyp` invocation, no Visual Studio, no Windows SDK.
This is a materially different situation from `ssh2`'s optional native crypto addon, which (per
Blackout's own existing friction) does not ship a Windows prebuild in the same way and falls back
to compiling `cpu-features`/similar from source. Combined with Blackout's `electron-builder` config
already setting `"npmRebuild": false`, the N-API prebuild should load as-is in the packaged app —
`npmRebuild: false` is actually the *correct* setting for a pure-N-API dependency like this, since
there is nothing Electron-ABI-specific to rebuild.

**Caveats / residual risk (not fully verified, flag before relying on this):**
- I did not actually `npm install node-pty` inside the Blackout Electron app and launch it — I
  verified the package contents and install script logic from source, not a live run. Recommend a
  quick spike: add the dependency, `npm install`, confirm no `node-gyp` output, then `require('node-pty')`
  from the Electron **main process** (node-pty must run there, not in a sandboxed/contextIsolated
  renderer — this is unaffected by Blackout's `contextIsolation`/`sandbox: true` renderer settings
  since those don't apply to the main process).
- Electron's own docs (general native-module guidance, not node-pty-specific) still recommend
  verifying any native addon against the exact Electron version in use; N-API removes the *ABI*
  mismatch risk but not all possible issues (e.g. a prebuild built against a newer glibc/MSVC
  runtime than the target machine has — unlikely on Windows with a bundled DLL, but worth a smoke
  test on the actual target OS build).
- For Kali/Linux targets, if Blackout ever wants a *local* PTY on the Linux build (as opposed to
  using the existing SSH execution backend's shell channel to a remote Kali box), that path still
  needs `build-essential`+`python` on the Linux build machine/CI, not just end-user machines, since
  Linux has no npm-bundled prebuild today.

Sources:
- https://github.com/microsoft/node-pty
- https://raw.githubusercontent.com/microsoft/node-pty/main/package.json
- https://raw.githubusercontent.com/microsoft/node-pty/main/binding.gyp
- https://raw.githubusercontent.com/microsoft/node-pty/main/scripts/prebuild.js
- https://registry.npmjs.org/node-pty/1.1.0 (tarball contents inspected directly)

### Forks considered and why upstream now wins

- `@homebridge/node-pty-prebuilt-multiarch` (fork of node-pty, ships prebuilds for more
  platform/arch combos) — **from search, not independently verified**: its own README reportedly
  says it only provides prebuilds up to Electron 17-28 and explicitly does *not* supply Electron 28+
  prebuilds "due to build issues." Given Blackout is on Electron 33, this fork looks stale relative
  to upstream node-pty 1.1.0's N-API approach. Not recommended.
- `@lydell/node-pty` — a from-scratch-rewritten fork that never calls `node-gyp` and only installs
  the prebuild for the current platform (smaller install footprint). Only 34 GitHub stars, 7 forks
  (verified from the repo page) — much smaller community/review surface than upstream. Given
  upstream `microsoft/node-pty` 1.1.0 already solved the prebuild problem natively, there's no
  reason to take on a lower-trust fork.
- **Recommendation: use `microsoft/node-pty` directly, pinned to `^1.1.0` or later** (confirm the
  N-API/prebuild approach holds in whatever version is current when implemented — this was a
  recent-ish change, so older 1.0.x/0.x releases of node-pty may not have shipped the same
  prebuild layout).

---

## 2. xterm.js (xtermjs/xterm.js)

**What it is:** The de facto standard terminal emulator UI widget for the web/Electron, pairs with
node-pty (or any stream, including an `ssh2` `shell()` channel) for the actual process.

**License:** MIT. Verified from repo page license block ("Resources: Readme / MIT license", and the
full copyright header crediting the xterm.js authors, SourceLair, and Christopher Jeffrey).

**Maintenance signal:** 21.4k stars, large contributor base, used as the terminal implementation in
VS Code itself (verified claim is accurate per general knowledge and repeated in multiple READMEs
pairing it with node-pty). Actively releasing (README references current beta channel tracking
`master`, used by VS Code near-head).

**Electron compatibility:** README states directly: "Xterm.js also works seamlessly in Electron
apps and may even work on earlier versions of the browsers." This is a renderer-side library (pure
DOM/canvas/WebGL rendering, no native addon), so Blackout's `contextIsolation`/`sandbox: true`
renderer hardening should not conflict with it — xterm.js doesn't need Node integration in the
renderer at all; only the PTY data stream (coming from the main process via IPC) does. I could not
find a source that tested xterm.js specifically against `sandbox: true` + `contextIsolation: true`
together (**not independently verified** beyond the general architectural reasoning above), but
nothing in its design implies it would need Node APIs in the renderer.

**Reusable pattern:** xterm.js + node-pty + IPC (PTY lives in main process, writes/reads are
proxied to the renderer's `Terminal` instance over `ipcRenderer`/`ipcMain`) is the standard,
widely-documented pattern and is the one to copy for turning Blackout's Terminal tab from
request/response into a true PTY. The existing `ssh2` dependency's `shell()` channel can be piped
into the *same* xterm.js widget for the SSH case (one UI component, two possible backends: local
node-pty vs. remote ssh2 shell channel) — this maps cleanly onto Blackout's existing "pluggable
local/SSH execution backend" design.

Sources:
- https://github.com/xtermjs/xterm.js

---

## 3. AI terminal agent / agentic shell projects

Search-only, not deep-dived (lower priority per the brief). None of these looked like a drop-in
dependency for Blackout — they're either full product surfaces or thin CLIs — but they're useful
prior art for the "agent drives a real PTY" pattern Blackout's agent would need if it moves from
request/response command execution to a true interactive shell.

- **WinkTerm** (`Cznorth/winkterm`) — MIT, Python. Agent output is written directly into the same
  PTY stream the user sees, rather than a separate side panel. Direct prior art for "agent shares
  the user's real terminal session."
- **agent-tty** (`coder/agent-tty`) — Apache-2.0, built on node-pty, gives an agent a real terminal
  session from Node/TypeScript. Worth reading its source if Blackout wants a minimal reference
  implementation of "agent + node-pty" in the same language/runtime as Blackout.
- **agent-terminal** (`jasonkneen/agent-terminal`) — MIT, npm library on node-pty + an MCP server
  for driving CLI apps. Same relevance as agent-tty, different author.
- **Terminai** (`emosenkis/terminai`) — transparent wrapper/overlay pattern (separate PTY-backed
  overlay for the agent CLI rather than injecting into the user's shell). Different architecture
  than WinkTerm; worth knowing as the alternative pattern (overlay vs. shared-stream).
- **gptme** — general terminal-using agent, not Electron/TS, lower relevance.
- OpenHands/OpenDevin did not surface in search results for its terminal-tool implementation
  specifically — **not verified**, would need a dedicated follow-up search of their repo if this
  becomes a real reference point.

None of these are something to add as a dependency; they're reference implementations. If Blackout
implements "agent runs commands against a real PTY instead of request/response," the most relevant
pattern is WinkTerm's (agent writes into the live PTY stream the user is already watching) since
Blackout's agent already shares a target/session context with the human operator.

Sources:
- https://github.com/Cznorth/winkterm (via dev.to summary, not directly fetched)
- https://github.com/coder/agent-tty
- https://github.com/jasonkneen/agent-terminal
- https://github.com/emosenkis/terminai

---

## 4. Faraday (infobyte/faraday)

**What it is:** Open-source collaborative pentest/vulnerability-management platform.

**License:** GPL-3.0 (verified via GitHub repo metadata/listing). **This matters**: GPL-3.0 is
copyleft. Blackout should not vendor Faraday code directly unless Blackout itself is (or becomes)
GPL-3.0-compatible for that portion — treat Faraday purely as a design reference, not a source of
copy-pasteable code.

**Data model (from search, not independently verified against source — I did not pull Faraday's
actual model files):**
- Top-level grouping is a **Workspace** — one workspace per engagement/pentest, containing all
  assets and findings for that engagement.
- Vulnerability objects accumulate structured metadata over time: CVSS score, CWE, and CVE as a
  relationship (not a free-text field) — i.e., CVE is modeled as a linked reference, not a string.
  This is a reasonable idea for Blackout's Targets tab if/when it starts tracking findings: don't
  store CVE as a plain text field, store it as a reference so dedup/cross-referencing works.
- A custom vulnerability-scoring layer exists to re-rank findings "as a hacker would" rather than
  pure CVSS — interesting but out of scope for Blackout's current simple Targets tab; not worth
  adopting now.

**Not worth adopting:** Faraday is a full client/server/database platform (workspaces, teams, REST
API, plugin ecosystem for 80+ tool importers). That's a different product tier than Blackout's
single-user desktop app. Don't borrow the multi-user/workspace sharing model; do borrow the
"CVE-as-reference, not string" and "workspace = one engagement's scope" ideas if/when Blackout adds
findings tracking.

Sources:
- https://github.com/infobyte/faraday

---

## 5. Dradis Community Edition (dradis/dradis-ce)

**What it is:** Automated pentest reporting tool — aggregates findings/evidence into a report.

**License:** GPL-2.0 (verified via repo metadata and the project's own license page). Same caveat
as Faraday: reference only, don't vendor code without a license-compatible plan.

**Data model (from search, not independently verified against source):**
- Core objects appear to be **Nodes** (host/target-like entities), **Issues** (findings),
  **Evidence** (artifacts tied to an issue+node pair), and **Notes**. This is inferred from the CSV
  importer's column set ("Issues, Nodes, Evidence, and Notes") and a changelog entry about evidence
  being tied to a "node address" allowing multiple evidence entries per test-id+node-address pair.
- Evidence can carry code snippets, request fragments, and screenshots (per marketing copy) — this
  is the clearest concrete idea worth adopting: Blackout's missing "evidence/reporting-collection"
  feature could model evidence as **(target_id, finding_id, artifact_type, content_or_path,
  captured_at)** where `artifact_type` is an enum (screenshot / command-output / request-response /
  note), attached to both a Target and (optionally) a specific agent run/command. This directly
  maps onto data Blackout's Terminal tab and agent already produce (command output) — the gap is
  just a persistence layer and a UI to tag/organize that output as evidence per target.

**Not worth adopting:** Dradis's reporting-template engine (Word/HTML export templating) is a
mature, separate subsystem — don't attempt to replicate it; if Blackout wants exports, a much
simpler markdown/HTML export of evidence+findings per target is more proportionate to its current
scope.

Sources:
- https://github.com/dradis/dradis-ce
- https://dradis.com/ce/license.html

---

## 6. reNgine (yogeshojha/rengine)

**What it is:** Automated recon framework for web applications (subdomain enum, scope-aware
crawling, vulnerability scanning pipeline).

**License:** GPL-3.0 (from search, consistent across multiple listings and forks; not independently
confirmed against the LICENSE file content itself — **flag this as a search-only confirmation**).
Same copyleft caveat as Faraday.

**Data model (from search, not independently verified against source):**
- Targets can be grouped under an **Organization** — i.e., a tenant/grouping concept above
  individual targets. Could map to how Blackout might eventually group targets by
  engagement/client if it outgrows a flat target list.
- Scope support includes **regex patterns for out-of-scope subdomains** — a genuinely useful,
  concrete, small idea: Blackout's Targets tab could add an "out-of-scope" field (plain string or
  regex list) per engagement so the agent's execution backend can refuse/flag commands against
  explicitly out-of-scope hosts before running them. This is cheap to implement and directly
  relevant to Blackout being an *authorized* pentest tool — a scope guardrail is a safety feature,
  not just a UX nicety.
- A query language for filtering recon data ("natural-language-like AND/OR/NOT operators") exists
  but is a much bigger feature than Blackout needs right now.

**Not worth adopting:** reNgine is a full scanning pipeline (Celery workers, many integrated recon
tools, a Django backend) — wrong architecture entirely for an Electron desktop app. Only the
scope/out-of-scope-regex *idea* is portable, not any code.

Sources:
- https://github.com/yogeshojha/rengine (not directly fetched; summarized from search results
  across multiple mirrors/forks — treat the license and regex-scope claims as search-level
  confidence, not source-verified)

---

## Summary table

| Project | License | Verified how | Concrete takeaway for Blackout |
|---|---|---|---|
| node-pty | MIT | Source (package.json, binding.gyp, npm tarball) | **Add directly.** v1.1.0 ships win32-x64/arm64 + darwin prebuilds via N-API; no VS toolchain needed on Windows. Linux still needs build-essential+python (lighter than Windows). |
| xterm.js | MIT | Source (repo page) | Pair with node-pty via IPC; renderer-side only, no Node integration needed, compatible with sandboxed renderer architecture. |
| WinkTerm / agent-tty / agent-terminal / Terminai | MIT/Apache-2.0 | Search only | Reference implementations for "agent drives a real PTY," not dependencies. |
| Faraday | GPL-3.0 | Source (repo metadata) + search (data model) | Reference only (copyleft). Borrow: CVE-as-reference not string; workspace-per-engagement framing. |
| Dradis CE | GPL-2.0 | Source (repo metadata) + search (data model) | Reference only (copyleft). Borrow: evidence = (target, finding, artifact_type, content, timestamp) model — fills Blackout's missing evidence feature. |
| reNgine | GPL-3.0 (search only) | Search only | Reference only (copyleft, wrong architecture). Borrow: out-of-scope regex guardrail per target. |

## Open verification gaps (be upfront about these)

1. node-pty's prebuild approach was verified by inspecting the actual 1.1.0 tarball, but no live
   `npm install && require('node-pty')` was run inside Blackout's actual Electron main process in
   this session — that's the next concrete step before treating this as fully resolved.
2. xterm.js's compatibility with Blackout's exact `contextIsolation: true` + `sandbox: true`
   renderer config is architecturally sound but not tested against Blackout's actual preload/IPC
   setup.
3. Faraday/Dradis/reNgine data-model descriptions came from search summaries of READMEs/changelogs/
   marketing pages, not from reading their actual model source files — treat the "borrow" ideas as
   directionally right but verify field names/structure against source before implementing if exact
   fidelity matters (it mostly doesn't, since Blackout would only be taking the *concept*, not code).
4. reNgine's GPL-3.0 license and regex-scope feature were not confirmed against primary source
   (LICENSE file / actual scope-handling code) — only search-result paraphrase.
