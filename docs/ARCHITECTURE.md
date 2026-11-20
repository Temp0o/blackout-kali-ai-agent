# Architecture & build plan

This is the working design doc for Blackout: the intended architecture, UI, agent design, and build sequence. It's a living document — expect it to change as the project takes shape (see the repo README's [Status](../README.md#status)).

**Current focus: getting a working build running locally first.** Nothing here should be read as "shipped" — treat it as the plan, not a description of what exists yet. Anything environment-specific (exact hardware, VM config, credentials) belongs in local, untracked config, not in this file or anywhere else in the repo.

## 0. One-paragraph summary

Blackout is a desktop app, styled and structured like the Claude Code chat UI, that talks to a headless Kali Linux VM over SSH to carry out penetration-testing tasks. The user gives it a goal in chat ("find the Wi-Fi password for SSID X"); the app can either answer normally, draft a plan for approval, or drop into **Goal Mode**, where an agent loop autonomously runs Kali tools, reads their output, and keeps iterating until the goal is met or it gives up — all inside a scoped, logged, user-approved target boundary. The model backing the chat/agent is swappable (local or API) and the whole system has an Air-Gapped Mode that hard-disables any network call that isn't to the user's own VM.

---

## 1. Target hardware (this build)

Detected on the user's PC:
- CPU: AMD Ryzen 7 7800X3D (8c/16t)
- GPU: AMD Radeon RX 7800 XT (16GB VRAM — Windows WMI underreports this as ~4GB, ignore that number)
- RAM: 32GB
- OS: Windows 11 Pro, x64

Implications for Opus to design around:

- **AMD GPU on Windows** is the binding constraint. Native ROCm/HIP support for RDNA3 consumer cards on Windows is inconsistent. Do **not** assume CUDA. Default the local-inference backend to one of:
  - **LM Studio** (bundles a Vulkan llama.cpp backend — most reliable path for AMD-on-Windows today, has an OpenAI-compatible local server out of the box), or
  - **llama.cpp server** built with the Vulkan backend directly (more control, no GUI dependency, same OpenAI-compatible `/v1/chat/completions` surface).
  - Treat Ollama as a secondary/optional option behind a config flag — it can work on RDNA3 with `HSA_OVERRIDE_GFX_VERSION` tricks but isn't guaranteed stable; don't make it the only path.
- **Model size budget**: 16GB VRAM comfortably runs **14B models at Q4/Q5 fully offloaded** with good throughput, and **24B–32B models at Q4** with most/all layers offloaded (slower but workable for an agent loop that isn't latency-critical). A 70B-class model is possible only at low quant with CPU/RAM offload (32GB system RAM helps) and will be noticeably slow (~2-5 tok/s) — fine for a background Goal Mode step, bad for a snappy chat.
- **Recommended default local model for this build**: a 14B–32B instruct/tool-use model with strong function-calling and reasoning at that size (e.g. current Qwen or Llama mid-size instruct/coder variants — pick whichever the latest model catalog says is best-in-class for tool use at 14B-32B when Opus actually implements this, since model releases move fast). Ship it as a **configurable default**, not a hardcoded choice.
- Because the user explicitly wants to swap models freely later (including on other machines with different hardware), the model layer must be a pluggable backend from day one — see §4.

---

## 2. Core requirements (from the user, consolidated)

1. **UI**: looks and behaves like the Claude Code chat interface —
   - Chat window with message history
   - Sidebar of previous conversations, grouped into **project folders**
   - "New chat" button
   - Model switcher (always visible/available, must be fast to change)
   - Attach files/screenshots to a message
   - Invoke **skills** (reusable prompt/tool packages, see §7)
   - Reference/link other past conversations
2. **Interaction modes**:
   - Normal chat (ask, answer, no autonomy)
   - On a task-shaped request, the app asks the user: **"Plan this out first, or just go?"**
   - If "go" (or after plan approval): app derives a structured **goal** from the request and enters **Goal Mode** — autonomous loop until goal is satisfied or it stops itself (error budget, no progress, needs user input).
3. **Goal Mode behavior**:
   - Runs commands against the Kali VM autonomously
   - Reads terminal output, decides next action, repeats
   - User can passively observe a **terminal viewer** panel — hidden by default, opened on click
   - User can **take over the terminal manually** at any time (type commands directly), and hand control back
4. **Knowledge**:
   - Local knowledge base of Kali Linux tool usage (the main "documentation" substrate)
   - Toggleable **web search** (on/off in settings)
   - Toggleable **Air-Gapped Mode**: when on, nothing — chats, files, telemetry, model calls — leaves the local machine. This must disable web search and any remote/API model automatically, not just "advise" the user.
5. **Portability**: first build targets this PC's hardware, but the model choice must be a setting the user can change later, independent of which machine it runs on.

---

## 3. High-level architecture

```
┌─────────────────────────────────────────────────────────────┐
│  Desktop App (Electron or Tauri)                             │
│  ┌───────────────┐  ┌────────────────────────────────────┐  │
│  │ Sidebar        │  │ Chat / Goal Mode view               │  │
│  │ - Projects     │  │  - message list                     │  │
│  │ - Conversations│  │  - composer (text, attach, skills)  │  │
│  │ - Settings     │  │  - mode banner (Chat / Planning /   │  │
│  └───────────────┘  │    Goal Mode) + model switcher       │  │
│                      │  - collapsible Terminal Viewer panel │  │
│                      └────────────────────────────────────┘  │
└───────────────┬───────────────────────────────┬──────────────┘
                 │ local IPC/HTTP                 │
     ┌───────────▼───────────┐       ┌───────────▼────────────┐
     │  Orchestrator service  │       │  Terminal bridge        │
     │  (Node/Python backend) │       │  (SSH client + PTY)     │
     │  - conversation store  │       │  - streams VM shell     │
     │  - agent loop / goal   │◄─────►│    to UI, and accepts   │
     │    state machine       │       │    both agent + human   │
     │  - model router        │       │    input, with a lock   │
     │  - RAG over Kali docs  │       │    flag for who has     │
     │  - web search adapter  │       │    control right now    │
     │  - skills engine       │       └───────────┬─────────────┘
     └───────────┬─────────────┘                   │ SSH
                 │                                  │
     ┌───────────▼───────────┐          ┌───────────▼────────────┐
     │ Model backends         │          │ Kali Linux VM           │
     │ - Local: LM Studio /   │          │ (headless, libvirt/KVM  │
     │   llama.cpp server     │          │  or Hyper-V/VirtualBox) │
     │   (OpenAI-compatible)  │          │ - USB passthrough for   │
     │ - Remote: Anthropic /  │          │   Wi-Fi adapter(s)      │
     │   OpenAI / etc API     │          │ - SSH server enabled    │
     │   (disabled if         │          │ - sshd key-only auth    │
     │   air-gapped)          │          └──────────────────────────┘
     └─────────────────────────┘
```

Everything except the VM itself and (optionally) the remote model API runs on the host PC. The orchestrator is the brain; the terminal bridge is the hands; the VM is the body.

---

## 4. Model layer (swap-anytime requirement)

Design a single internal interface, e.g. `ModelProvider`:

```
ModelProvider {
  id, displayName, kind: "local" | "remote",
  contextWindow, supportsTools: bool,
  chat(messages, tools?) -> streamed response
}
```

Implementations:
- `LocalOpenAICompatProvider` — points at LM Studio / llama.cpp server's `http://localhost:<port>/v1/chat/completions`. Config holds base URL + model name; swapping models = picking a different loaded model in LM Studio/llama.cpp, exposed as a dropdown the app queries from `/v1/models`.
- `AnthropicProvider`, `OpenAIProvider`, etc. — thin wrappers for remote APIs, each needing an API key stored in OS-level secret storage (Windows Credential Manager), never in plaintext config.

The **model switcher in the UI** just lists every configured provider+model pair; selecting one sets it as active for the current conversation (and a separate default for new conversations). This should work mid-conversation.

**Air-Gapped Mode**, when on:
- Hides/disables every `remote` provider in the switcher.
- Disables the web-search toggle (forces it off, greys it out with a tooltip explaining why).
- Blocks the app's own update checker / telemetry / crash reporting, if any exists.
- This should be enforced at the router level (reject the call), not just hidden in the UI, so a stray tool-call or stale setting can't leak a request out.

---

## 5. Conversation / project data model

Local storage (SQLite is the right call — single file, no server, fine on Windows):

- `projects` (id, name, created_at) — folders the user organizes conversations into
- `conversations` (id, project_id nullable, title, model_provider_id, created_at, updated_at)
- `messages` (id, conversation_id, role, content, attachments[], created_at)
- `attachments` (id, message_id, type: image|file, path, original_name)
- `goals` (id, conversation_id, status: planning|running|paused|done|failed|aborted, target_scope, created_at, completed_at)
- `goal_steps` (id, goal_id, seq, action, command, output, decision, timestamp) — this is also your audit trail / pentest evidence log
- `skills` (id, name, description, body) — see §7
- `settings` (key/value — air_gapped, web_search_enabled, default_model_id, vm_connection_info, etc.)

"Reference other conversations" = a `@mention`-style picker in the composer that pulls another conversation's messages (or a summary of it) into context for the current one.

---

## 6. Goal Mode — the agent loop

1. **Trigger**: user sends a task-shaped message. App should detect "this looks actionable" (heuristic + a lightweight model classification) and ask: *"Want me to plan this out first, or just go?"* with buttons.
2. **Plan path**: model drafts a numbered plan (tools it expects to use, what "done" looks like) and asks for approval/edits before executing.
3. **Goal object**: once approved (or "just go"), create a `goals` row with:
   - **Objective** (restated clearly, e.g. "Recover the WPA2 passphrase for SSID 'HomeNet-5G'")
   - **Scope/allowlist**: the specific SSID/BSSID/IP range/host the user named — this is a hard boundary, not a suggestion (see §9)
   - **Success check**: a concrete, checkable condition (e.g. "a candidate passphrase that successfully authenticates")
   - **Budget**: max steps / max wall-clock time before it must pause and ask the user
4. **Loop** (ReAct-style, each iteration = one `goal_step` row):
   - Model receives: objective, scope, history of steps+outputs so far, current terminal state
   - Model proposes exactly one next action: a shell command to run on the VM, OR "check success condition", OR "ask user for input", OR "goal complete", OR "goal failed, here's why"
   - Orchestrator validates the command against scope/safety rules (§9) before sending it
   - Terminal bridge executes it over SSH, streams output back
   - Output appended to step history, loop continues
5. **Stopping conditions**: success check passes; budget exhausted; model declares failure; three consecutive steps produce no new information (stuck-detection); user interrupts.
6. **Manual takeover**: at any point the user can click "take control" on the Terminal Viewer — this flips a lock flag the orchestrator checks before sending the next automated command (so the agent won't race the human for the same shell). "Hand back to AI" resumes the loop, and the AI's next turn includes whatever the human did in the meantime as part of the step history.
7. **Visibility — "see what it's doing, but not everything by default"**: this is a three-tier view, not a binary, and it's the main UX seam of the app:
   - **Tier 1 (default, always visible in the chat flow)**: a compact, auto-generated **activity feed** — one line per step, plain language, e.g. "Enabled monitor mode on wlan0 → monitor0", "Captured a WPA handshake for HomeNet-5G", "Running hashcat against the handshake (est. 4 min)." This is a *summary* the model writes about its own step, not raw output — it's what makes Goal Mode feel like working with a competent operator rather than staring at a hex dump.
   - **Tier 2 (click to expand a step)**: that step's actual command + raw output, inline, collapsible.
   - **Tier 3 (the Terminal Viewer panel)**: the live raw PTY, opened explicitly from the header toggle — the full, unfiltered shell, same one manual takeover uses.
   Default state on entering Goal Mode = Tier 1 feed only, panel closed. The activity feed should be first-class chat content (same message list, same scrollback), not a sidebar widget bolted onto a separate terminal app — this is the single biggest factor in whether the app feels like "one polished product" vs. "a chat window next to a terminal."

---

## 7. Knowledge base & tool recipes

The user is running the **`kali-linux-everything`** metapackage (every tool Kali ships, not a slim install). Hand-authoring recipes one at a time doesn't scale to that — the knowledge base needs to **build itself from the VM**, then get refined by hand only where it matters most (Wi-Fi attacks). Two-stage pipeline:

**Stage A — automated bootstrap/indexer (runs against the actual VM, not from a static list):**
1. Enumerate every installed tool on the VM: `dpkg -l`, Kali's own tool-category metadata (`/usr/share/kali-*`), and binaries on `$PATH` that aren't base-OS noise.
2. For each tool, pull its real, current usage straight from the install: `<tool> --help`/`-h`, `man <tool>` where present, and (only if genuinely undocumented) a web-search-assisted lookup — gated by the air-gapped/web-search toggles like any other lookup.
3. Feed that raw usage text through the LLM itself to produce a **structured recipe** in a fixed schema:
   - Purpose / when to reach for it
   - Required inputs and how to get them (e.g. "needs monitor-mode interface name — get via `iw dev`")
   - Command template(s)
   - Output patterns that mean success / failure / "needs another step" (regex or structured parse hints)
   - Common next steps per outcome
4. Store the result as a versioned file (YAML/Markdown, one per tool) in the knowledge base, tagged with the tool's installed version string.
5. **Re-run automatically** whenever the VM's package list changes (watch `dpkg` status, or just re-run the indexer on VM startup if the recipe's stored version string doesn't match what's installed) — this is what "make sure it works on the recent stuff" actually requires: the knowledge base tracks what's *actually installed on this VM right now*, not a snapshot from whenever the app was built. Make this re-index visible as a one-time "learning the toolkit..." step the first time a new/updated tool is used, not a silent background job the user can't see is happening.
6. This bootstrap process is itself a background Goal-Mode-style job — it can reuse the same agent loop machinery (run command → read output → produce structured note) rather than being a bespoke script, which also means its own run shows up in the Tier-1 activity feed if the user has that panel open during first setup.

**Stage B — hand-curated overrides (small, high-value set):** for the handful of workflows where you want tighter control than an auto-generated recipe gives you — the Wi-Fi attack chain (`airmon-ng`→`airodump-ng`→`aireplay-ng`→`aircrack-ng`/`hashcat`) being the obvious first one given the adapter you have — author these by hand and mark them as **pinned**, so the auto-indexer never overwrites them. Everything else stays auto-generated. This gets you full-tool-surface coverage on day one *and* a polished, reliable experience on the workflows you actually care about most.

**RAG fallback**: a local embedding model + vector store (e.g. `sqlite-vec`) over the full set of generated+pinned recipes (and raw `--help`/`man` text as a last resort for the long tail) — this is now mostly a retrieval index over knowledge the system generated itself, not a separate hand-maintained corpus.

**Skills** (per the Claude-Code-like UI ask): user-definable packaged prompt+recipe bundles invocable from the composer (like a slash command), e.g. `/wifi-crack`, `/web-recon`. A skill is just a named system-prompt fragment + pointer to relevant recipes — store in the `skills` table, editable in-app.

**Web search toggle**: when on and not air-gapped, the agent can issue a search-tool call for things outside the knowledge base (new CVEs, a tool's recent syntax change). Must be explicitly logged in the goal_steps as "external lookup" for audit purposes.

---

## 8. Kali VM & terminal integration

- **Hypervisor**: prefer **libvirt/KVM** if the user is open to WSL2-adjacent or a Linux-host-style setup; otherwise **Hyper-V** (built into Windows Pro, which this machine has) is the pragmatic default since no extra install is needed and it supports headless VMs well. VirtualBox is the fallback if USB passthrough behaves better there for the specific Wi-Fi adapter.
- **USB passthrough**: pass the Wi-Fi adapter through to the VM exclusively while in use (host can't also use it).
- **Confirmed adapter — TP-Link Archer T2U Plus** (chipset: Realtek RTL8821AU). Notes for Opus:
  - This chipset is **not** in Kali's in-kernel driver set by default; it needs the `aircrack-ng/rtl8812au` (or `morrownr/8821au-20210708`) out-of-tree driver built against the VM's running kernel. Bake this into VM provisioning (DKMS so it survives kernel updates) rather than a manual one-time step — Kali updates its kernel often enough that a non-DKMS build will break silently.
  - Confirmed to support monitor mode and packet injection with that driver (standard for this chipset on Kali), which is what `airmon-ng`/`aireplay-ng` need — verify after provisioning with `airmon-ng check` + a test injection (`aireplay-ng --test`) as a provisioning health-check, not just an assumption.
  - It's a 5GHz/2.4GHz dual-band adapter — don't hardcode 2.4GHz-only assumptions into recipes.
  - Single adapter = single radio. If Goal Mode ever needs simultaneous monitor + managed-mode (e.g. deauth while staying connected to check something), that's a hardware limitation to flag to the user in-app rather than something the agent should silently fail at. If the user later adds a second adapter, the VM config and passthrough UI should support multiple USB Wi-Fi devices without a rebuild.
- **Connectivity**: VM runs `sshd`, key-only auth, reachable on a host-only/internal virtual network plus the passed-through Wi-Fi adapter for the actual attack surface. The orchestrator holds the SSH key, connects on app startup, and keeps a persistent session (library: e.g. `ssh2` for Node, `paramiko`/`asyncssh` for Python).
- **Terminal Viewer panel**: a PTY stream over SSH rendered with a terminal emulator component (`xterm.js` fits naturally if the shell is Electron/web-based). Hidden by default; toggled open from a button in the chat header. Same PTY session is what both the agent's commands and the human's manual input go through, gated by the lock flag from §6.

---

## 9. Safety / scope-control layer (non-negotiable, build this early)

This is what keeps "100% autonomous" from becoming "autonomous and off-target":

- **Scope allowlist is mandatory to enter Goal Mode** — the user must confirm the specific SSID(s)/BSSID(s)/IP range/host(s) in scope before the loop starts. No scope = no autonomy, chat-only.
- **Command validator** sits between "model proposes a command" and "terminal bridge executes it": checks the command's target (parsed BSSID/IP/hostname argument) against the active scope before allowing it through. Out-of-scope → blocked, step logged as rejected, model told why and asked to revise.
- **Full audit log** (`goal_steps` table) is the deliverable backbone for client reports: every command, output, and decision, timestamped — export to a report later.
- **Step/time budget + stuck-detection** so it can't loop forever against one target.
- **Destructive-action guard**: anything that writes/deletes data, modifies configs outside the VM, or touches a second host not in scope should require a user confirmation even inside Goal Mode.

---

## 10. Settings surface (what the Settings pane needs)

- Model providers: add/edit/remove, set default, see which are usable right now (Air-Gapped Mode greys out remote ones)
- **Air-Gapped Mode** toggle (global, persists, confirmed with a restart-the-effect banner if something was mid-flight)
- **Web search** toggle (disabled when air-gapped)
- VM connection: host/IP, SSH key path, test-connection button
- Knowledge base: view/edit recipes, trigger a re-index of the RAG store
- Goal Mode defaults: max steps, max wall-clock time per goal
- Data/export: where conversation DB and attachments live, export a goal's audit log as a report (PDF/Markdown)

---

## 11. Polish & performance requirements

User priority: this must feel like **one finished, cohesive product**, not a chat window duct-taped to a terminal. Concretely, for Opus to treat as acceptance criteria, not nice-to-haves:

- **Single design language** across sidebar, chat, activity feed, and Terminal Viewer — same spacing/typography/motion system throughout (don't let the terminal panel look like a different app embedded in a window). Model the overall feel on Claude Code's own UI, per the original brief.
- **No visible lag in the chat itself.** Streaming tokens must render smoothly regardless of what the agent loop is doing in the background — the orchestrator's VM/SSH work and the UI's render loop must be fully decoupled (separate processes/threads, async all the way through), so a slow `nmap` scan never makes the composer or scrollback feel janky.
- **Activity feed updates are incremental**, not "repaint the whole message list" on every step — append-only rendering so a long Goal Mode run (dozens of steps) stays smooth rather than degrading over time.
- **Fast startup**: SSH connection to the VM and local model server health-check should happen in the background on app launch, with the UI usable immediately (show connection status, don't block the chat on it).
- **Model-switch is instant-feeling**: switching the active model should never require an app restart; a local model that isn't loaded yet in LM Studio/llama.cpp should show a brief, clearly-labeled "loading model..." state rather than the UI silently stalling.
- **Tier 1/2/3 transitions (§6) are animated, not jarring** — expanding a step or opening the Terminal Viewer should feel like revealing more of the same surface, not navigating to a different screen.
- Treat the Stage-A knowledge base bootstrap (§7) the same way: it can take real time against a fully-loaded `kali-linux-everything` install, so it must run in the background with a visible but unobtrusive progress indicator, never blocking the user from chatting or starting a goal in the meantime (queue/backfill recipes on demand if one's requested before it's been indexed).

---

## 12. Suggested tech stack

- **Shell app**: Electron or Tauri (Tauri is lighter/faster, Electron has an easier time with `xterm.js` + Node SSH libs — either is fine, Opus should pick based on which it can execute best)
- **Backend/orchestrator**: Node.js or Python — Python is the more natural fit given SSH/paramiko and RAG/embedding tooling maturity in that ecosystem; Node is fine too if the whole app is Node-based for simplicity. Pick one, don't split the stack.
- **Local storage**: SQLite (`better-sqlite3` or Python `sqlite3`)
- **Vector store**: `sqlite-vec` or `chromadb` (local, file-based, no external service — required for air-gapped mode to make sense)
- **Terminal UI**: `xterm.js`
- **SSH**: `ssh2` (Node) or `asyncssh`/`paramiko` (Python)
- **Local model server**: LM Studio (easiest) or a `llama.cpp` server build with the Vulkan backend, exposed OpenAI-compatible

---

## 13. Build order (phases, for Opus to sequence work)

1. **Skeleton**: Electron/Tauri shell, sidebar + chat view + conversation/project storage, model switcher wired to one local provider (LM Studio) — plain chat only, no agent, no VM yet. Get the visual/motion design language locked here (§11) since everything else builds on it.
2. **VM + terminal bridge**: stand up the Kali VM (`kali-linux-everything`) with the Archer T2U Plus passed through + DKMS driver provisioned, SSH bridge, Terminal Viewer panel, manual-takeover lock flag. Prove you can run a command from the app and see output, no AI involved yet. Verify monitor mode + injection on the adapter as a provisioning health-check.
3. **Knowledge base**: build the Stage-A automated indexer (enumerate installed tools → extract usage → LLM-structure into recipes), run it end-to-end against the VM, then hand-author the pinned Stage-B Wi-Fi recipes on top. Build the RAG fallback store, wire a `/skills` system.
4. **Agent loop (Goal Mode)**: plan/approve flow, goal object + scope allowlist, ReAct loop, command validator, audit log, stuck/budget detection, the 3-tier activity feed (§6).
5. **Settings & polish**: Air-Gapped Mode enforcement end-to-end, web search toggle + provider, remote model providers, attachments, cross-conversation references, report/export, the full §11 performance pass.
6. **Hardening pass**: verify Air-Gapped Mode actually blocks every egress path; verify scope validator can't be bypassed by a cleverly-worded command; load-test the agent loop against a real lab target (your own AP, your own test VM) end to end before calling it done.

---

## 14. Open questions left to Opus's judgment

- Electron vs. Tauri — no strong preference stated; pick based on best `xterm.js` + SSH-library integration.
- Node vs. Python backend — pick one and don't split the stack; Python has an edge for the RAG/embedding and SSH tooling, Node for a unified JS codebase with the Electron frontend.
- Hypervisor: default to **Hyper-V** (already available on this Windows 11 Pro machine, no extra install) unless USB passthrough proves unreliable for the Archer T2U Plus specifically, in which case fall back to VirtualBox.
- Which specific local model to ship as the default (pick at build time from whatever's current best-in-class at 14B-32B for tool use on a 16GB-VRAM AMD card, rather than locking in a name now since model releases move fast).
