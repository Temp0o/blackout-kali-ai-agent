# Competing / overlapping AI-pentesting agent frameworks — research scratch notes

Scope: real source inspection (GitHub API trees, raw file fetches) of AI-powered
pentesting / offensive-security agent frameworks, for reuse/adapt/skip decisions in
Blackout. All star counts, license SPDX ids, `pushed_at`, `created_at`, etc. below were
read live from the GitHub REST API on 2026-12-16, not from marketing pages — except
where a project is explicitly marked unverified. Note `pushed_at` is bumped by a push to
*any* branch of the repo, not necessarily the default branch, so treat it as a loose
"still touched recently" signal, not proof of feature activity on `main`/`master`.

**Blackout baseline, for comparison** (`src/main/agent/loop.ts`, `src/main/agent/tools.ts`,
commit `a7d4037`): a single-file ReAct **text protocol** loop — the system prompt tells the
model to emit exactly one `ACTION: <tool> <args>` / `QUESTION:` / `FINAL:` line per turn,
parsed with regexes; `MAX_STEPS = 8` hard cap; no native tool-calling; no stagnation/fail-loop
detection; no dangerous-command pattern matching; no approval/consent gate; no prompt-injection
framing of tool output before it goes back into context. Blackout's own repo has **no LICENSE
file** at the root — treat it as all-rights-reserved today, which matters for every license
comparison below.

---

## 1. ARTEX (`BaaRai/ARTEX`)

- **Verified real**, not a hallucination — confirmed via `GET /repos/BaaRai/ARTEX`:
  created 2026-10-08, last push 2026-12-16 (today), 43,984 stars, 15,825 forks, 184 open
  issues, language Go, **license AGPL-3.0** (full GNU AGPLv3 text present in `LICENSE`).
  https://github.com/BaaRai/ARTEX
- **Provenance / which "ARTEX" is the real one:** the repo description reads *"Community
  continuation of Autumn-27/ARTEX, AGPL-3.0."* Go imports inside the source
  (`github.com/Autumn-27/norma`, `github.com/Autumn-27/artex/intercept`) confirm it depends on
  an agent-core SDK, "norma" — verified as a real, separate, public repo:
  `GET /repos/Autumn-27/norma` returns `default_branch: main`, `spdx_id: Apache-2.0`,
  `pushed_at: 2026-12-09` (active). `GET /repos/Autumn-27/ARTEX` itself returns `404 Not Found` —
  the original repo the description claims BaaRai continues from **no longer exists publicly**
  (renamed, deleted, or made private); this could not be independently confirmed, only the
  claim-and-gap is reported here. A GitHub search for "ARTEX" turns up many unrelated same-named
  repos (`RuoJi6/ARTEX` 4,005★, `Hinln/ARTEX` 2,002★, etc.) — these were **not inspected at all**
  (not even their descriptions compared), so "noise vs. alternative" is this document's assumption,
  not a verified finding. BaaRai/ARTEX is used here only because it matches the user's description
  (AI pentesting agent named "ARTEX") and has by far the most stars/activity of anything found
  under that name.
- **What it actually does** (from README + direct source reads of `agent/*.go`, `guard/*.go`,
  `llmpolicy/*.go`):
  - Self-hosted, single Go binary with an embedded Next.js UI, PostgreSQL backend. Model-agnostic:
    Anthropic, OpenAI-compatible endpoints, Bedrock (`agent/bedrock_gateway.go`), local Ollama.
  - **Dual-graph architecture**: an "asset graph" (shared, canonical `root_domain / subdomain /
    ip / service / app / endpoint` records) and a per-task "exploration graph" (`goal / intent /
    fact / finding / hint` nodes linked by `spawns / derived_from / yields / proves` edges), tied
    together by an `exploration_anchors(node_id, asset_id)` join table. This is a genuinely
    different design from a flat chat transcript: it gives automatic coverage tracking (which
    assets were ever touched by which intent) for free, and lets findings carry a lineage chain
    back to the goal that produced them.
  - **Planner → worker split**: a planner decomposes a goal into "intents"; workers execute
    intents with real tools and write results back into the graphs. Multiple workers can run
    concurrently with LLM-provider rotation (round-robin A/B/A/B across two configured profiles,
    documented in the README's "Multi-provider workers" section).
  - **Evidence-backed findings**: a recording MITM proxy + browser extension capture real
    request/response traffic; findings must cite the exact evidence that proves them.
- **Concrete, implementable safety/reliability ideas** (read directly from source, not just
  described):
  - `agent/untrusted_boundary.go` itself is a **thin env-var toggle only** —
    `ARTEX_UNTRUSTED_BOUNDARY=0/false/off/no` disables it, anything else leaves it on. Its own
    comment attributes the actual nonce-framing mechanism to the upstream "norma" SDK:
    `agentcore.Options.UntrustedOutputBoundary` (tool results framed between nonce-tagged
    markers) — i.e. the real implementation is **not in the ARTEX repo at all**, it's in
    `Autumn-27/norma` (confirmed public, Apache-2.0, active). I did not read norma's source, so
    the framing mechanism described here is known only from this one code comment, not from
    reading the actual framing code. Independent corroboration: `agent/failloop.go`'s own
    comments reference "the per-call UNTRUSTED_OUTPUT nonce" when explaining how it strips fences
    before hashing output for loop-detection, confirming the mechanism is real and in active use
    by ARTEX's own code, even though its implementation lives upstream. **Applicable idea for
    Blackout** (reimplement from the concept, not from code neither of us has read): frame
    exec-backend/tool output with a fixed, clearly-delimited marker before appending it to
    `ChatMessage[]` history, so it can't be mistaken for a new system/user instruction.
  - `agent/failloop.go` (read in full, ~190 lines): detects when the same tool is called with the
    same canonicalized input and returns output hashing to the same signature `N` times in a row
    (default 3, `ARTEX_FAILLOOP_REPEAT` env override, range 2–100), via a `pending` map
    (tool-use-ID → call signature) and a `fails` map (tool+input+error-hash → count). A later
    *success* on the same (tool, input) signature clears all its accumulated failure counts
    (treats it as intermittent, not deterministic). Budget-wrap-up refusals are explicitly
    excluded from counting (a `WorkerBudgetWrapup` hook refusal isn't a real tool failure). Once
    the threshold is hit it raises a typed `FailLoopError` that the engine turns into an operator
    handoff instead of grinding forever. **Applicable to Blackout**: `MAX_STEPS = 8` stops good
    and bad runs identically; a fail-loop detector lets productive runs continue while killing
    stuck ones early and reporting *why* it stopped.
  - `agent/budget.go`: hierarchical token/turn budgets (task → intent → planner round), a
    child's effective budget is `min(own, parent remaining-above-reserve)`, with a reserved
    "wrap-up" margin (5% of budget or a token/turn floor) so a budget-exhausted run gets one
    final forced wrap-up round instead of being cut off mid-sentence.
  - `guard/guard.go`: a `PreToolUse`/`PostToolUse` hook-based `Guard`. Its own package comment is
    a useful README-vs-source discrepancy worth flagging explicitly: *"The RoE authorization-scope
    mechanism was removed; a replacement may be added later... Destructive/exfil gating is no
    longer hard-coded here — it lives in the DB intercept rules (seeded as ordinary [built-in]
    rules, so users can disable or delete them)."* So the README's "scope rules" framing is partly
    stale — the specific "RoE" scope mechanism it may be describing was removed from this file.
    That said, `guard/argv_test.go` (read in full) exercises a still-present, separate **target
    gate** that independently blocks/allows based on a `TargetDenied`/`TargetResult` decision, run
    *after* the DB intercept rules regardless of an argv-level allow — so some form of
    target-scope enforcement clearly still exists in the current code, just apparently not the
    specific "RoE" mechanism the comment says was removed. I can't reconcile this fully without
    reading the `intercept` package itself, which I did not do.
  - The DB-backed "intercept rules" do support an **argv match type**, confirmed directly in
    `argv_test.go`: a rule can have `MatchType: "argv"` with a JSON-array `Pattern` (e.g.
    `["curl"]`) that matches the tool's parsed argument vector rather than a regex over the raw
    command string, and rules are evaluated in priority order with explicit deny-over-allow
    semantics. This is more robust against quoting/escaping tricks than a plain regex-over-string
    filter (such as pentest-copilot's `commandSafety.ts`, below) — worth borrowing the "match
    parsed argv, not raw string" idea specifically.
- **Tool-calling approach**: not confirmed to be native function-calling specifically (Go,
  provider-agnostic across Anthropic/OpenAI/Ollama) — the source shows a structured
  `toolcatalog.go` / `tools.go` tool-dispatch layer rather than a free-text ReAct protocol, but I
  did not trace the exact wire format sent to each provider.
- **Reuse implications**: **AGPL-3.0** is a strong copyleft license. Literally copying ARTEX Go
  code into Blackout (TypeScript/Electron) isn't realistic anyway (wrong language), but even
  porting substantial logic 1:1 close enough to count as a derivative work would pull Blackout
  (currently unlicensed, i.e. all-rights-reserved) toward an AGPL obligation on distribution.
  **Treat as idea-source only, never code-copy source.** The specific mechanisms above
  (nonce-framed untrusted boundary, fail-loop detector, hierarchical budgets, hook-based guard
  with audit log) are generic enough to reimplement cleanly from scratch in TypeScript without
  copying ARTEX's code.
- **Activity/quality signal**: pushed today, 184 open issues (active triage), CI workflow
  confirmed present (`.github/workflows/ci.yml`, plus `bot.yml` and `release.yml`), very large and
  dense `_test.go` file set next to
  every feature file (e.g. `failloop.go` + `failloop_test.go`, `budget.go` + `budget_test.go`,
  `guard.go` + `guard_test.go`) — strong signal of real test discipline, not just a demo repo.
- **Not worth adopting**: the whole platform itself (wrong stack — Go backend + Next.js UI,
  Docker-compose multi-container deployment, PostgreSQL — is a different architecture class than
  Blackout's single Electron app); AGPL license; it is very recent (created Oct 2026) and already
  enormous in scope (`agent/` alone has 200+ files) — a lot of surface area to audit if adopting
  more than isolated ideas.

## 2. PentestGPT (`GreyDGL/PentestGPT`)

- Verified: created 2023-02-27, last push 2026-07-14, 16,933 stars, 3,024 forks, 113 open
  issues, Python, **license MIT**. Published at USENIX Security 2024.
  https://github.com/GreyDGL/PentestGPT
- **What it actually does now (v1.0, "Agentic Upgrade")**: it no longer implements its own
  reasoning/generation/parsing loop (that was the 2023 paper's three-module design). The current
  README describes it as a **thin orchestrator that delegates the actual agent loop to the
  Claude Code CLI or the Codex CLI** — it drives one of those two existing coding-agent CLIs
  through a multi-stage pipeline (recon → exploit → walkthrough for CTF; asset discovery →
  vulnerability ID → report for pentest mode), tracks a "Pentesting Task Tree" in a legacy
  interactive mode, and persists/resumes sessions. The legacy interactive mode
  (`pentestgpt-legacy`) supports a wider provider set (OpenAI, Anthropic, Gemini, DeepSeek, xAI,
  Qwen, Moonshot, Ollama).
- **Tool-calling approach**: none of its own in the agentic pipeline — it shells out to
  `claude` / `codex` CLIs, which have their own native tool-calling loops. This is the opposite of
  what Blackout needs (Blackout wants to *be* the agent loop, driving its own tool layer over a
  local/remote LLM and local/SSH exec backends, not wrap another vendor's CLI agent).
- **Concrete reusable idea**: the **Pentesting Task Tree (PTT)** concept from the legacy
  mode — representing a pentest as a tree of tasks/sub-tasks with explicit state (not yet
  inspected in source, only documented) is a reasonable structured-planning primitive, conceptually
  similar to ARTEX's exploration graph but simpler (tree vs. two linked graphs).
- **License**: MIT — fully reusable with attribution if any of its legacy-mode Python were ever
  copied, but given the delegation-to-CLI architecture there's little code here that maps onto
  Blackout's "own the loop" design.
- **Activity/quality**: active (pushed within the last 6 months), `make test`/`make check`
  targets, CI referenced. Good signal.
- **Not worth adopting**: the core v1.0 architecture (wrapping Claude Code/Codex CLIs) is a
  fundamentally different product shape than Blackout's own in-process agent loop over
  pluggable model backends; low reuse value beyond the PTT idea.

## 3. hackingBuddyGPT (`ipa-lab/hackingBuddyGPT`)

- Verified: created 2023-08-02, last push 2026-10-24, 1,378 stars, 240 forks, 5 open issues,
  Python, **license MIT**. Maintained by TU Wien's IPA-Lab; GitHub Accelerator 2024 project.
  https://github.com/ipa-lab/hackingBuddyGPT
- **What it actually does**: a research framework, not a turnkey product — "helping ethical
  hackers use LLMs in 50 lines of code or less." Ships target connectors (SSH, local shell,
  WinRM/psexec-style) as `Capability` classes, and multiple parallel implementations of the *same*
  privilege-escalation task to let researchers compare agent-loop designs head-to-head:
  - `MinimalPrivEscLinux`: the "classic" loop — re-templates the **entire history into one prompt
    each round** and regex-parses a bare shell command out of the reply. This is structurally the
    same family as Blackout's current `ACTION:`-line text protocol, just even more minimal.
  - `MinimalToolCallPrivEscLinux` (read directly, `priv_esc/minimal_linux_privesc_tool_calling.py`):
    the **tool-calling twin** of the above — keeps a real accumulated chat history
    (`self._prompt_history`) and drives the target through native function calling
    (`function_call_capability`) instead of text parsing.
  - `PrivEscLinux` / `PrivEscWindows`: full strategy-based agents with optional RAG
    (`--rag_path`), chain-of-thought (`--enable_cot`), and state tracking.
  - `ExPrivEscLinuxLSE`: a use-case that **calls another use-case** — runs `lse.sh` enumeration
    first, turns its output into hints, then dispatches `PrivEscLinux` per hint. Concrete example
    of a composable/delegating multi-step agent built from smaller agents.
  - `AdvancedWebTesting`: a top-level agent with *no direct target access* that delegates all work
    to bounded sub-agents via a sub-agent capability — a clean, minimal multi-agent delegation
    pattern worth studying even though the implementation wasn't traced further.
- **Ground-truth-verified task completion** (read directly, `capabilities/submit_flag.py` +
  `usecases/priv_esc/minimal_linux_privesc_tool_calling.py`): `SubmitFlag.__call__` rejects any
  flag not in a pre-supplied `valid_flags` set — the model cannot talk its way to a "solved" state
  with a hallucinated or conceding answer; success requires producing literal matching evidence.
  The privesc tool-calling use-case goes further: a `_RootWatchingRunCommand` wrapper re-runs the
  **same ground-truth detector used by the strategy-based agents** (`check_command_success`) over
  every command's *actual captured output* plus the live SSH session's UID, and only fires
  `on_root()` when real evidence of root was observed — independent of whatever the model claims
  in its `task_solved` tool call. **Directly applicable to Blackout**: today nothing in
  `loop.ts`/`tools.ts` validates a `FINAL:` claim against any independent signal; a
  "verify-before-trusting-self-report" pattern (checking exec-backend output/exit codes/UID
  against an objective test rather than trusting the model's own narration) is a cheap, concrete
  reliability win for any "task complete" / "root achieved" signal Blackout's agent emits.
- **License**: MIT — directly portable with attribution. The actual *code* is Python so nothing
  copies verbatim into TypeScript, but the design (parallel minimal/tool-calling/strategy variants
  of the same task, ground-truth verification wrapper around tool output) is cleanly implementable.
- **Activity/quality**: active, CI badge (`python-app.yml` workflow), Python 3.13+, uv-based
  install, published docs site (`docs.hackingbuddy.ai`), reproducible benchmark companion repo
  (`benchmark-privesc-linux`). Strong research-quality signal — this is the most "academically
  rigorous" of the frameworks reviewed.
- **Not worth adopting wholesale**: it's a research harness for running/comparing experiments, not
  a shipped product UI; no Electron/desktop concerns at all. Good for individual agent-loop/tool
  ideas, not for architecture.

## 4. PentAGI (`vxcontrol/pentagi`)

- Verified: created 2025-01-06, last push 2026-12-08, **36,353 stars**, 6,000 forks, 98 open
  issues, Go, **license MIT**. https://github.com/vxcontrol/pentagi
- **What it does** (from README only — source not read): "Penetration testing Artificial
  General Intelligence" — an open-source, self-hosted **multi-agent system**: you describe a
  target/goal in plain language, a team of specialized agents plans the work and runs 20+
  professional tools (nmap, Metasploit, sqlmap, etc.) inside an isolated Docker sandbox. Supports
  10+ cloud LLM providers plus an OpenAI-compatible gateway and local Ollama/vLLM. Results go into
  PostgreSQL+pgvector, with an optional Neo4j knowledge graph for hosts/services/findings, and
  Langfuse integration for LLM observability. Describes "Advanced Agent Supervision."
- **License confirmed**: raw-fetched `LICENSE` directly — standard MIT text,
  `Copyright (c) 2025 PentAGI Development Team`. Matches the GitHub API's `spdx_id: MIT`.
- **Reuse implications**: MIT, so in principle fully portable with attribution. Highest star count
  of anything reviewed (36k) and pushed as recently as 2026-12-08, strongly suggesting it's worth a
  deeper follow-up pass (reading `pkg/`/`internal/` for its "agent supervision" implementation)
  before any adoption decision — **this pass only covered the README**, which is a real gap: of
  everything in this document, PentAGI is the highest-value target for a second, source-level research
  pass given its size, license, and apparent feature overlap (multi-provider LLM config, Docker
  sandboxing of tool execution, knowledge-graph-backed memory) with Blackout's own goals.
- **Activity/quality**: very active (pushed within the week), Trendshift-featured, Discord +
  Telegram communities, extensive documented provider list (Azure, Bedrock, DeepSeek, GLM, Kimi,
  Qwen, MiniMax, Mistral, xAI) in the README's table of contents — this breadth of
  provider-plumbing code alone could be a useful reference for Blackout's own provider abstraction.

## 5. Pentest Copilot (`bugbasesecurity/pentest-copilot`)

- Verified: created 2025-03-08, last push 2026-08-14, 1,591 stars, 303 forks, 30 open issues,
  **TypeScript**, **license MIT**. https://github.com/bugbasesecurity/pentest-copilot
- **Closest stack match to Blackout** (TypeScript backend, Node, MIT) — read source directly, not
  just README:
  - **Native tool-calling confirmed from `package.json`**: `@anthropic-ai/sdk` 0.78.0, `openai`
    4.104.0, plus `@langfuse/openai` and `@arizeai/openinference-instrumentation-anthropic` for
    observability. `backend/src/services/agent.service.ts` imports `ToolCallData`, `ReasoningMode`
    and `parseToolArguments` from its LLM-provider wrapper and tool-arguments utility — this is a
    genuine structured tool-call loop (provider-native function calling with streaming, SSE events
    to the UI), not a text-protocol ReAct loop like Blackout's current one. **This is the clearest
    "native tool-calling" exemplar found in this whole survey**, in the same language/runtime
    family as Blackout — *but* with a caveat Blackout's own code already addresses deliberately:
    `loop.ts`'s docstring says the text protocol was chosen specifically so the same loop "works
    the same way across every backend... and across models that do or don't support native tool
    calls," i.e. to support local/offline models that lack function-calling. Pentest Copilot's
    README lists OpenAI/Anthropic/Google/Mistral/any-OpenAI-compatible-endpoint as providers, but
    I did not verify how (or whether) it degrades for a model with no native tool-calling support
    — that's a real gap in this research, not a settled point. The actionable version of this idea
    for Blackout is therefore **"use native tool-calling when the configured provider/model
    supports it, fall back to the existing text protocol otherwise,"** not "replace the text
    protocol outright."
  - **16 agent tools** (per README, confirmed by directory listing of
    `backend/src/tools/handlers/`): `run-bash`, `run-python-script`, `run-install-tool`,
    `spawn-shell`/`read-shell`/`write-to-shell`/`close-shell`/`list-shells` (persistent shell
    session management — more sophisticated than Blackout's apparent single-shot exec), Burp Suite
    integration (`burp-proxy-history`, `burp-intruder`, `burp-collaborator`), Caido integration,
    Mythic C2 integration (`mythic-callbacks`, `mythic-payload`, `mythic-pivot`, etc.),
    `spawn-subagent`/`spawn-swarm`/`wait-for-racers` (concurrent sub-agent parallelism, matching
    the README's "spawn background agents... directory brute-force + subdomain enum at the same
    time" claim), `google-search`, `magnitude-browser` (real browser automation via the Magnitude
    project), `view-image`.
  - **Dangerous-command safety check, read in full** (`backend/src/utils/commandSafety.ts`): a
    curated regex blocklist — recursive `rm -rf /` / `rm -rf $HOME`, `dd ... of=/dev/*`, `mkfs`,
    redirect-to-block-device, the classic `:(){ :|:& };:` fork bomb, `shutdown`/`poweroff`/`halt`/
    `reboot`/`init 0`, blanket `chmod 777|000 /`, recursive `chown` on `/`, and a couple of
    device-overwrite idioms. It normalizes `--recursive`/`--force` to `-r`/`-f` before matching.
    This is **exactly the kind of gate Blackout currently has none of** (confirmed: no
    danger/approve/scope keyword anywhere in `src/main/agent/tools.ts` or `loop.ts`) and is small,
    self-contained, MIT-licensed TypeScript — trivially portable almost verbatim.
  - **Approval/consent framework, read in full** (`backend/src/services/tool-approval.service.ts`):
    `decideToolConsent()` combines three execution modes (`requires_consent` = approve every
    action; `auto` = run unless a safety boundary triggers; an "approve for me" mode that asks a
    separate LLM-based safety evaluator and **fails closed to manual approval if that evaluator is
    unavailable**) with a per-tool `requiresConsent` flag and the regex safety check above as two
    independent ways to force a human-in-the-loop boundary. `ApprovalRejectionTracker.record()`
    (read in full) returns `true` once 3 consecutive denials or 10 denials in the last 50 actions
    have occurred — I read only the tracker class itself, not the call site that consumes this
    boolean, so "escalates / stops autonomous execution" is an inference about intent, not a
    confirmed effect. The mechanism itself (a denial-rate circuit breaker) is nonetheless a
    simple, concrete "the user keeps saying no, stop assuming yes" pattern worth copying into
    Blackout's design regardless of exactly how pentest-copilot wires its output.
  - Up to **25 iterations per turn** per the README (vs. Blackout's `MAX_STEPS = 8`), consistent
    with a more capable/longer-horizon agent loop than Blackout's current one.
- **License**: MIT. Both `commandSafety.ts` and the approval-mode state machine in
  `tool-approval.service.ts` are small, legally clean, directly portable (port the logic/structure
  to Blackout's TS codebase, keep an attribution note) — this is the most actionable single find
  in the whole survey for Blackout specifically.
- **Activity/quality**: pushed within the last several months, 30 open issues (moderate upkeep),
  `.cursor/rules/tool-registration-checklist.mdc` present — suggests the maintainers use an AI
  coding assistant with an enforced checklist for adding new tools, a process idea worth noting
  even if not code.
- **Not worth adopting wholesale**: full platform is MongoDB + Redis + Express backend with a
  separate frontend, Docker-compose deployment, VNC-streamed browser, Mythic C2 integration — much
  broader scope (red-team/C2 features) than Blackout's authorized-pentest/Kali-RAG focus. Adopt the
  safety/approval *patterns*, not the platform.

## 6. CAI — Cybersecurity AI (`aliasrobotics/cai`)

- Verified: created 2025-03-31, last push 2026-08-22, 9,898 stars, 1,614 forks, **0 open
  issues**, Python, **`archived: true`**, default branch renamed to `archive`.
  https://github.com/aliasrobotics/cai
- **Status: archived/discontinued**, confirmed by reading the archive-branch README directly: *"This
  repository is archived... CAI is no longer under active development... No further releases, bug
  fixes, security patches or support will be provided."* Everything has been folded into a
  successor commercial product, "Cybersecurity Superintelligence (CSI)," which is not open source.
  0 open issues is consistent with archival (issues likely locked/closed, not a sign of low usage).
- **License, read in full** (`LICENSE` + `LICENSE-MIT`): a **split license**. Code under
  `src/cai/agents` is MIT (ported from `openai/openai-agents-python`, copyright OpenAI 2025, not
  Alias Robotics' own work). Everything else "authored by Alias Robotics S.L." is **proprietary,
  "licensed for research purposes only"** (full terms of that clause not read past the first
  sentence — would need a further read of the rest of `LICENSE` §2 before relying on any specific
  permission). This is consistent with the README's own license badge, which reads
  "MIT + Proprietary" rather than a single SPDX id.
  **Reuse implication for Blackout: do not copy CAI's own code.** It is "research purposes only,"
  which is not compatible with shipping a product; only the narrow OpenAI-authored MIT slice
  (agents SDK glue, not CAI's actual cybersecurity logic) would be clean, and that's upstream
  OpenAI code anyway, better sourced directly from `openai/openai-agents-python` than through CAI.
- **What it was**: a lightweight, open framework for building AI-driven offensive/defensive
  security automation; claimed in its (now-archived) README and an arXiv paper to have been
  adopted by 50,000+ security professionals, 5,000+ GitHub stars at the time of the paper, 18
  published papers and 30+ CVEs attributed to it, and competition wins. Had a paid "CAI PRO"
  professional edition alongside the open community edition even before archival.
- **Verdict**: **skip** for Blackout. Dead project, license terms are explicitly research-only
  (legally risky to lean on even for "ideas" if those ideas are non-obvious implementations unique
  to CAI's proprietary code, though general architectural concepts are fine to learn from and
  re-derive independently), and its intellectual lineage has moved to a closed commercial product.

## 7. AutoPentest (`JuliusHenke/autopentest`)

- Verified: created 2024-06-06, last push 2026-09-05, 76 stars, 11 forks, 0 open issues, Python.
  License: GitHub API reports `NOASSERTION`; **no `LICENSE` file was found at the repo root**
  (raw fetch of `LICENSE` returned 404) — so the license is effectively **unclear/unconfirmed**,
  despite the README saying "By using this software, you agree to the terms of the license."
  Treat as **no usable open-source license until proven otherwise**; do not reuse any code from
  this repo without first locating an actual license grant.
  https://github.com/JuliusHenke/autopentest
- **What it does**: an academic research prototype (companion to an arXiv paper,
  https://arxiv.org/abs/2505.10321) for **black-box** penetration testing — only a target
  IP/domain is known going in. Built on OpenAI GPT-4o specifically plus the **LangChain** agent
  framework; installed via Poetry; uses Playwright for browser automation. The paper reports a
  real, modest result: on 3 HackTheBox CTF machines it completed 15–25% of subtasks, barely
  outperforming a human manually driving the ChatGPT UI, at $96.20 of API cost across all
  experiments (vs. $20/month for ChatGPT Plus) — i.e., the authors themselves report this is **not
  yet a strong result**, which is useful context when judging whether to chase this architecture.
- **Activity**: last few commits are all CI/dependency housekeeping ("ci: disable renovate",
  "ci: pin renovate preset version"), not feature work — a **maintenance-only, likely dormant**
  research repo, not actively developed.
- **Verdict**: skip. Low stars, unclear license, author's own published results show weak
  real-world performance, and recent commits are dependency-bot maintenance only, not active
  feature development. Not worth deeper source reading for Blackout.

## 8. Villager (unverified — flagged, not fabricated)

- **Could not find a GitHub repository.** Public reporting (eSecurityPlanet, The Hacker News,
  Cybersecurity News, TechRadar, The Register, Infosecurity Magazine — all third-party press, not
  primary source) attributes Villager to a Chinese group called "Cyberspike," distributed via
  **PyPI only**.
- **PyPI metadata, read directly** (`https://pypi.org/pypi/villager/json`): package name
  `villager`, latest listed release `0.2.1rc1`, summary field literally says *"This was an
  experimental technology project"* (past tense, no further description), classifier claims `MIT
  License`, author contact `stupidfish001 <shovel@hscsec.cn>`, dependencies include
  `fastmcp`/`mcp`/`langchain`/`langchain-openai`/`openai` — consistent with press reports that it
  acts as an MCP client orchestrating AI-driven attack sequences. **No source repository URL is
  present in the PyPI project metadata.**
- Press reports (not independently verified here) describe concerning characteristics: a
  self-destructing container with a 24-hour log-wipe, and the developer's other past projects
  allegedly repackaging the AsyncRAT malware family. These are **unverified claims from secondary
  reporting**, not something confirmed from the package itself in this pass.
- **Verdict**: did not install or execute this package (correctly out of scope for safe research),
  and could not locate real source to inspect. **Do not treat Villager as a source of reusable
  code or verified architecture** — there's nothing here to adopt, and the unverified malware-reuse
  allegations are reason enough to avoid even casual experimentation with it.

## 9. Other comparable projects found (GitHub search, not deep-read)

A `GET /search/repositories?q=pentest+agent+llm&sort=stars` turned up several additional
candidates not in the original list. None of these were read past the search-result description;
listed here only so they're not lost, with real, verified metadata (stars/language/description from
the API) and flagged as **not yet source-reviewed**:

| Repo | Stars | Lang | Notes |
|---|---|---|---|
| `0x4m4/hexstrike-ai` | 14,521 | Python | MIT license confirmed via API. "HexStrike AI MCP Agents v6.0" — an **MCP server** exposing 150+ security tools + 12+ autonomous AI agents (BugBounty Agent, CTF Solver Agent, CVE Intelligence Agent, Exploit Generator Agent) to any MCP-capable client (Claude, GPT, Copilot). **Directly overlaps Blackout's Kali-tool-RAG concept** — worth a follow-up pass since it's MIT and the closest thing found to "a knowledge base of offensive tools exposed to an LLM," which is exactly Blackout's §2/§3/§5 RAG work. README confirms `master` branch, v6.0, "Owned & developed by OTT Cybersecurity LLC." |
| `BitterSecurity/Decepticon` | 17,815 | — | "Autonomous Hacking Agent for Red Team" — not read further. |
| `Armur-Ai/Pentest-Swarm-AI` | 3,563 | Go | Self-described "open-source XBOW alternative," AGPL-3.0, alpha — swarm of recon/exploit/report agents with non-LLM verification oracles for findings (same "verify, don't trust the model" theme as hackingBuddyGPT's ground-truth check). AGPL, same reuse caveat as ARTEX. |
| `GH05TCREW/pentestagent` | 3,387 | — | Black-box bug-bounty/red-team/pentest agent framework. |
| `xalgorix/xalgorix` | 1,615 | — | Claims exploit-verification of every finding, 22-phase autonomous pentests, CVSS-scored PDF reports, bring-your-own-LLM including local Ollama. |
| `martian56/redcell` | 524 | — | LangGraph plan/act engine, LiteLLM provider-agnostic, runs inside a Kali container, FastAPI+React — architecturally close to "Blackout but web, not Electron." |
| `enowdev/antares` | 101 | — | Self-hosted single-binary AI pentest agent/assistant, "7,000+ procedures," files/shell/browser/memory/RAG — small but conceptually close to Blackout's one-binary ambition. |

These are leads for a future, deeper pass — not evaluated for license/architecture/activity beyond
what the search API returned.

---

## Summary: most actionable findings for Blackout

1. **Pentest Copilot's approval/safety layer (`tool-approval.service.ts` +
   `commandSafety.ts`), MIT, TypeScript — port nearly as-is.** Same language/runtime as Blackout,
   permissive license, small and self-contained, and fills a gap directly confirmed empty in
   Blackout's current code (no danger-pattern check, no consent/approval gate anywhere in
   `src/main/agent/`). Scope precisely: `commandSafety.ts` protects the **attack box itself**
   from self-destruction (fork bombs, `rm -rf /`, `dd` to a block device, etc.) — it is not a
   target/engagement-scope check. Blackout's own `tools.ts:70` comment already flags "No scope
   [...]" as unhandled; this find closes the *destructive-command* gap, not the *out-of-scope
   target* gap, which is a separate problem (closer to what ARTEX's target gate, below, attempts).
   The three-mode consent model (`requires_consent` / `auto` / "approve for me" with fail-closed
   fallback) plus the denial-rate circuit breaker are concrete, implementable today.

2. **ARTEX's fail-loop detector, plus the *concept* (not the code) of an untrusted-output
   boundary and an argv-based scope/policy gate — reimplement the idea, don't copy the (AGPL)
   code.** Blackout's loop has no defense against tool output being mistaken for instructions,
   and its `MAX_STEPS = 8` cap stops good and bad runs identically. `failloop.go` was read in full
   and is a clean, small, from-scratch-implementable spec. The nonce-framed output boundary is
   *not* actually implemented in ARTEX's own repo — it lives in the separate, Apache-2.0-licensed
   `Autumn-27/norma` SDK, which was not read; only ARTEX's comments referencing it were seen, so
   treat that specific idea as "known from a code comment," one step more speculative than the
   fail-loop detector. ARTEX's DB-backed argv-match intercept rules (confirmed in `argv_test.go`)
   are a genuinely more robust pattern than regex-over-raw-string filters (including Pentest
   Copilot's own `commandSafety.ts`) and are worth studying for Blackout's eventual
   command-safety/scope layer. None of this requires copying ARTEX's Go code.

3. **hackingBuddyGPT's ground-truth verification pattern, MIT.** Blackout's agent currently trusts
   its own `FINAL:` narration with no independent check. hackingBuddyGPT's pattern — re-run a
   deterministic detector over the *actual* exec-backend output (exit code, captured stdout, shell
   UID) rather than parsing the model's claim — is a cheap, high-value reliability fix anywhere
   Blackout wants to assert something like "command succeeded" or "privilege escalation achieved"
   automatically, and it's MIT so even verbatim logic ports (Python → TypeScript) carry no license
   risk.

Runner-up worth a dedicated follow-up pass: **PentAGI** (36k stars, MIT, Go, very active) was only
read at the README level here and has the broadest apparent feature overlap (multi-provider LLM
config, Docker-sandboxed tool execution, graph-backed memory) of anything surveyed — it deserves a
second, source-level pass before any reuse decision. **HexStrike AI** (MIT, 14.5k stars) is the
closest analog found to Blackout's own Kali-tool RAG idea and is also worth a dedicated look.
