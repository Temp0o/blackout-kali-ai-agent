# Blackout — Architecture & Build Plan

This document is the single source of truth for what Blackout is and how it's built. It replaces
all earlier drafts. Scope is taken directly from the project owner's spec; implementation details
below are this plan's interpretation of it.

## 1. What Blackout is

A desktop application that pairs a local (or remote) AI model with the Kali Linux tool ecosystem,
so a penetration tester can work through natural-language chat and agentic tool use instead of
memorizing command syntax. It is built for **ethical, authorized security testing** — the same
category of software as Metasploit, Burp Suite, or the aircrack-ng suite. No built-in usage
boundaries are layered on top of what the underlying AI model already enforces; this is a tool,
not a policy engine.

Core properties:

- **A real standalone desktop app, not a browser page.** Built on Electron: its own native window,
  taskbar presence, and app lifecycle — never something opened in Chrome or packaged as a plain
  website in a frame. **Windows is the primary development target** (built, packaged, and tested
  there first); Kali Linux support is architected in from the start (§5's execution-backend
  abstraction is what makes this possible) and brought to full parity once the Windows app is
  solid. See §10.
- **Offline-first, online-capable.** Works fully air-gapped once set up. Internet is used only for
  the initial setup scan, model downloads/updates, and tool installs/updates — never required for
  day-to-day use.
- **Model-agnostic.** Any local backend (Ollama, llama.cpp, LM Studio, vLLM) or remote API, switchable
  from the UI at any time. No hard dependency on one model or vendor.
- **Tool-aware.** A RAG knowledge base covers the tools on a full "Kali Linux Everything" install —
  what each tool does, when to use it, its commands, flags, and examples — so the agent can reason
  about and drive them, not just shell out blindly.
- **Agentic.** The model runs an agent loop: think → act (run a command / use a tool) → observe →
  continue, with a visible, expandable trace of what it's doing.
- **Cross-platform launcher, Kali-native execution.** Runs directly on Kali Linux, and on Windows
  via virtualization (WSL2 or a VM) driving a Kali instance.

## 2. First-run flow

1. **Install & launch.** Electron app starts.
2. **Environment detection.** Detect OS every launch:
   - Native Kali Linux → proceed to tool scan.
   - Kali Linux "Everything" but missing packages → list what's missing, let the user accept
     installing the missing pieces before continuing.
   - Not Kali (e.g. Windows) → detect available virtualization (WSL2 / Hyper-V / existing VM tooling),
     guide the user to provision or point at a Kali VM/WSL instance, then scan that target.
3. **Initial system scan — built, no internet required.**
   - `src/main/advisor/hardwareProbe.ts` collects CPU, RAM, GPU (best-effort: `nvidia-smi` first,
     then OS-level `Win32_VideoController`/`lspci`, both known to be approximate — Windows'
     `AdapterRAM` in particular is a documented under-reporter on some GPUs), and free disk.
   - `src/main/advisor/recommend.ts` produces **two independent** recommendations (chat model,
     embedding model) against a curated candidate catalog (`modelCatalog.ts`), each with its own
     selection logic: chat picks the largest model that fits comfortably in system RAM (VRAM
     affects the *speed* expectation in the reasoning text, never the fit decision — CPU/RAM
     offload always works, just slower, and a low-but-unreliable VRAM reading must never silently
     shrink the pick); embedding does **not** default to the biggest model — `nomic-embed-text` is
     the practical sweet spot unless memory is extremely tight (smaller) or there's comfortable
     headroom beyond the chat model's own footprint (bigger, higher-quality options). Each pick is
     compared against a runner-up with the reasoning spelled out, not just stated.
   - Already-installed models (checked via each configured backend's own model list) are reused
     and never re-suggested for download; nothing is auto-downloaded — pulling a recommended model
     needs an explicit click (Settings → "Pull via Ollama").
   - Re-run the probe/recommendation any time from Settings ("Reassess") — e.g. after
     plugging in a GPU or freeing up RAM — rather than only once at first run.
4. **Model acquisition.** User picks a model (recommended or their own choice) and it downloads
   through the chosen backend.
5. **Tool scan.** Enumerate installed Kali tools, diff against the full Kali-Everything tool list,
   and surface missing/outdated ones with one-click install/update (`apt`-driven, run with visible
   output).
6. **Launch services.** Auto-start whatever's needed for the chosen backend (Ollama server,
   llama.cpp server process, etc.) and the main UI.

Re-run OS/tool detection on every subsequent launch (cheap check, not the full internet scan).

## 3. Model layer

- Pluggable **provider** abstraction: `LocalOllamaProvider`, `LlamaCppProvider`, `LMStudioProvider`,
  `OpenAICompatibleProvider` (for any remote API with an OpenAI-shaped endpoint), extensible to more.
- UI: a model switcher (chat header + Settings) listing installed/available models per backend,
  with one-click switching, no restart required.
- Settings persist per-provider connection info (host/port, API key if remote) and the last
  selected model.
- Hardware/model advisor logic lives here too, reused by first-run and by a "check for a better
  model" action the user can trigger later.

## 4. Air-gapped mode

- A mode toggle (on by default after first setup, or explicit) that:
  - Disables all outbound network calls except to the local model backend and the Kali
    target (local or SSH).
  - Disables web search / any "fetch from internet" tool.
  - Is enforced in the networking layer (e.g. a main-process egress allowlist / OS-level firewall
    rule on the Kali side), not just hidden UI — a toggle that only hides buttons isn't enough.
- When online, the same toggle can be flipped off to allow update checks, model downloads, and
  web-search-augmented chat.

## 5. Agent & tool execution

- **Agent loop**: plan → act → observe → continue, driven by the selected model using tool-calling
  (or a ReAct-style text protocol for models without native tool-calling).
- **Execution backends**:
  - Native: direct process execution on the local Kali host.
  - Remote: SSH bridge (key or password) to a Kali VM/box, with an interactive PTY channel for
    tools that need a live terminal (not just one-shot command + output).
- **Headless Kali is the primary target, by design, not by omission.** Both backends are plain
  command execution (`runCommand`/SSH `exec`) with no dependency on a display server, desktop
  session, or Kali's "Everything" metapackage — a minimal headless Kali install with the relevant
  category's tools is the intended setup; install more as specific tasks need them. Every RAG tool
  record carries an `interfaceType` (`rag/SCHEMA.md`) so the agent and the UI both know, per tool,
  whether it's headless-usable: `cli` (the default — most of the 267-tool knowledge base), a GUI
  tool with a CLI alternative to use instead (`wireshark` → `tshark`), a GUI tool that still
  exposes a headless/network-reachable mode (`gophish`'s admin web UI, `ghidra`'s
  `analyzeHeadless`), or genuinely `gui-only` (kept in the knowledge base so the agent can explain
  the tool and the limitation, rather than silently dropping it). This is a classification of
  *how the agent can drive the tool*, independent of whether it's actually installed on the
  connected box — see the Tools tab / tool-scan status for that.
- **Terminal access**: the agent can open and drive a real terminal session natively; the user can
  also open their own terminal pane and take over/observe at any time.
- **Targets**: a dedicated "Targets" tab to track hosts/networks/scope items the user is working
  against, with notes and links to the chats/results involving each one.
- **USB Wi-Fi adapters**: detect attached wireless adapters (native Kali: `iw`/`ip link`; via
  VM/WSL: USB passthrough) and expose them as selectable interfaces for Wi-Fi tasks — both as a
  structured UI (adapter picker) and via in-chat slash commands (e.g. `/wifi scan`, `/wifi monitor
  <iface>`) so either surface works.
- **Questions back to the user**: the agent can pop a small modal/dialog mid-task to ask a
  clarifying question (target confirmation, which interface to use, destructive-step confirmation
  if the model itself decides to ask) — modeled on Claude Code's own permission/question prompts.

**Agent loop reliability findings (actually tested against real local models, not assumed).**
Ran `runAgent` end-to-end against real Ollama models with the real `rag_search`/`execute_command`
tools wired in. `qwen3.5:9b` worked correctly first try: it called `rag_search`, got back real
hybrid-retrieved documentation, and produced a correct final nmap command in ~12.6s. Switching to
`gpt-oss:20b` (a reasoning/"harmony"-format model) surfaced two real bugs, both now fixed in
`src/main/agent/loop.ts`:
1. **Empty replies.** gpt-oss sometimes puts its entire turn into Ollama's separate `thinking`
   field and returns a literal empty string as `message.content` — our loop was treating that as
   a real (blank) final answer. Fixed with a bounded retry (nudge the model once or twice to
   respond on the visible channel) before giving up with a clear "this model may not be reliable
   for this protocol" message instead of silence.
2. **Unhandled backend failure.** The same model, under sustained use, degenerated into incoherent
   repetition that Ollama's own chat-template parser then rejected with an HTTP 500 — and that
   error propagated straight out of `runAgent` uncaught, which would have crashed the IPC call
   backing the chat UI over one bad model turn. Fixed by wrapping the chat call in a try/catch
   that returns a clear error string instead of throwing.
Both fixes were verified by reproducing the original failures against the real model and
confirming the fixed code no longer crashes or returns a blank answer. This is also a genuine,
measured finding about model choice: not every locally-installed model is equally reliable for
this ReAct text protocol — a model that supports Ollama's native tool-calling API might be a more
robust fit for agentic use than this free-text protocol for models like gpt-oss; that's a real
follow-up worth doing, not yet implemented.

## 6. RAG knowledge base (the hard part — built with parallel cheap-agent research)

Goal: comprehensive, accurate coverage of the Kali "Everything" toolset — what a tool is, what it's
commonly used for, its real commands/flags, and runnable examples, stored so the agent can retrieve
the right slice for a given task.

Build strategy:
- **Collection** (many cheap/fast subagents in parallel, one per tool category — recon, wireless,
  web app, password attacks, exploitation, forensics, reverse engineering, etc.): gather tool
  names, descriptions, man-page/`--help` summaries, and canonical usage examples into structured
  JSON/Markdown records.
- **Organization**: normalize into a consistent schema per tool (name, category, summary, common
  use cases, commands with flags + explanation + example, related tools).
- **Indexing: hybrid retrieval, built and shipped.** Each tool record is chunked (one overview
  chunk + one chunk per command), embedded with a local Ollama embedding model the user picks in
  Settings (never auto-downloaded), and stored in a file-backed vector store
  (`src/main/rag/vectorStore/` — swappable for sqlite-vec or another engine later without touching
  the indexer or search code). Retrieval fuses that embedding cosine-similarity score with a plain
  BM25 keyword score (`src/main/rag/bm25.ts`), then applies a small deterministic rerank (an exact
  tool-name mention in the query gets boosted). Re-indexing is incremental: a chunk's content hash
  is compared against what's stored, so only new/changed chunks are (re-)embedded and unchanged
  ones cost nothing but a hash comparison; chunks for removed tools are dropped. If no index has
  been built yet, or the embedding backend is unreachable, `rag_search` falls back to a pure
  lexical search over the same knowledge base rather than returning nothing. See
  `docs/RETRIEVAL.md` for the retrieval-quality evaluation methodology and real measured results.
- **Live re-indexing on a real Kali box**: once running on an actual system, an indexer enumerates
  actually-installed tools and can extract/refresh entries from live `--help`/`man` output, without
  ever clobbering the curated/pinned entries built during initial collection.
- **Heavier reasoning work** (agent design, tool-calling protocol, execution safety, UI/UX
  integration) is reserved for the more capable agent, built on top of the RAG foundation once it
  exists.

## 7. Tools tab (UI)

- Browsable, categorized list of all known tools (from the RAG base), not a flat alphabetical dump.
- Tool detail view: description, typical use cases, command reference with explained flags and
  example invocations, related/alternative tools.
- Visual presentation: cards/sections per category, search + filter, not a plain list.
- Install/update state shown per tool (installed / missing / outdated), with one-click action.

## 8. Skills system

- Agent can synthesize new **skills** from real task experience (a successful multi-step workflow
  gets distilled into a reusable, named skill it can invoke again).
- User can import their own skills (files) and edit any skill, including the premade ones.
- Ship with a small set of **premade, directly-editable Wi-Fi skills** (e.g. handshake capture +
  crack workflow, rogue-AP/evil-twin setup walkthrough, WPS-attack workflow) as both a usability
  feature and a template for writing new ones.
- Skills are plain files (prompt/instructions + optional helper scripts) the user can open and
  change directly, not opaque.

## 9. UI/UX

- Visual language: professional, clean, minimalist, **graphite** theme (dark neutral grays, sparse
  accent color, no gradients/skeuomorphism).
- Primary surfaces: Chats, Projects (group related chats/targets/goals), Tools, Targets, Settings.
- **Agent activity view**: a live, expandable panel/tab showing the agent's current step —
  "thinking", "running `nmap -sV ...`", "waiting for your confirmation" — with a short animation
  state, and full history of the run on expand.
- Chat-first interaction, with the Tools/Targets tabs as structured companions to it, not
  replacements for it.

## 10. Platform support

- **Windows: primary development target.** Blackout ships as a standalone installed/portable
  desktop app on Windows (electron-builder → NSIS installer + portable .exe), built and smoke-
  tested there first in this project's day-to-day development. On Windows, the agent's
  `execute_command` tool runs against whatever execution backend is configured — a remote Kali
  box/VM over SSH, or (once set up) a local WSL2 Kali instance reachable the same way over
  SSH-on-localhost. The point of the execution-backend abstraction (§5) is exactly this: Windows
  support never means a different code path through the agent, just a different backend instance.
- **Kali Linux: native target, brought to parity afterward.** Once running directly on Kali, the
  `LocalExecutionBackend` is used instead of SSH, tool scanning/installing runs against the real
  system (`apt`), and the same packaging pipeline (electron-builder → AppImage/.deb) ships it as
  a native desktop app there too.
- OS/environment detection re-runs on every launch, not just install, so moving the app or the
  Kali target doesn't leave it in a stale state (§2).

## 11. Build phases

1. **Foundation** — Electron + React + TypeScript skeleton; settings/storage; model provider
   abstraction with at least one working local backend (Ollama) and one remote (OpenAI-compatible);
   graphite UI shell with the primary tabs stubbed in.
2. **RAG knowledge base** — parallel cheap-agent collection → normalized schema → local vector
   index → retrieval API the agent layer can call. (§6)
3. **Agent core** — agent loop, tool-calling protocol, execution backends (native + SSH/PTY),
   activity-trace UI, in-chat question dialogs.
4. **Kali integration** — OS/tool detection and scan, one-click install/update, Tools tab UI wired
   to the RAG base, Targets tab, USB Wi-Fi adapter detection + slash commands.
5. **Skills system** — skill format, built-in editable skills (incl. premade Wi-Fi skills), skill
   synthesis from agent runs, import/export.
6. **Air-gapped enforcement & hardware/model advisor** — network egress allowlist, hardware scan →
   model recommendation, installed-model comparison/upgrade suggestions.
7. **Windows/virtualization path** — WSL2/VM detection and guided setup, execution backend reuse.
8. **Polish & docs** — README/docs refresh, GitHub Releases maintained with real changelogs.

Phases are sequential but not strictly blocking — foundation and the RAG base (phases 1–2) can and
should run in parallel, since RAG collection doesn't depend on the app shell being finished.
Windows packaging (part of phase 1, via electron-builder) and the Windows side of phase 7 are
pulled forward and treated as first-class throughout, not deferred to the end — see §10.
