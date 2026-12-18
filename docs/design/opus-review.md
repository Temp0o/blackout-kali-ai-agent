# Blackout UI review and redesign spec

Scope: a critique of the state after commit `316afc0`, plus specs ready to implement. Every claim cites a file. Every feature maps to a field in `src/shared/types.ts` or an existing IPC channel in `src/shared/ipc.ts`, or it is flagged as needing new persistence.

---

## 1. Why it feels empty and unfinished

The tokens are fine. The composition is the problem.

1. **No focal point anywhere.** `DashboardPage.tsx` renders six `StatCard`s that all use the same `bo-section` weight: same border, same 11px label, same 12.5px `--text-1` body. Nothing is bigger, brighter or first, so the eye has nowhere to land. One of the six says "Projects: Not implemented yet", which shows an unfinished app on its front page.
2. **Boxes inside boxes.** Each page is a bordered `bg-1` box on `bg-0`. Targets puts a `bo-section` per row and a `bo-card` inside that (`TargetsPage.tsx:87,118`). Chat puts the whole message list in a bordered box (`ChatsPage.tsx:81-93`). The borders do the work that spacing and type should do, and that is the signature of a "dark Bootstrap" look.
3. **Dead space instead of density.** `.bo-page { max-width: 920px }` in a 1280px window (`index.ts:51`) leaves about 140px empty on the right of every page. The content is also thin: one stat per card, one target per section. Linear and Burp are dense *and* calm. This is sparse *and* boxy.
4. **Flat type scale.** Body 13px against a title of 18px is a 1.38x ratio, so everything reads the same. There are no display sizes and no tabular numbers.
5. **Typographic bugs.**
   - `letterSpacing: 0.05` (`DashboardPage.tsx:105`), `0.06` (`AgentActivityPanel.tsx:76`), `0.03` (`ChatsPage.tsx:102`) and `0.2` (`Sidebar.tsx:39`) are unitless. React treats them as **px**, so the uppercase labels get effectively zero tracking. Uppercase without tracking looks cramped and cheap.
   - `--font` lists `"Segoe UI"` before `Inter`. On Windows, Inter never renders unless it is bundled.
6. **Weak contrast.** `--text-2 #6f7177` on `--bg-1` is about 3.6:1. Every page subtitle (12.5px) fails AA.
7. **Static and inert.** Nothing animates except hover background colors and the activity panel width. Loading states are literally the text "Loading…" (`DashboardPage.tsx:58,72`). Sidebar hover uses `onMouseEnter` JS handlers with no `:focus-visible` state (`Sidebar.tsx:63-68`).
8. **Agent activity is bolted on.** `AgentActivityPanel` only mounts when `tab === "chats"` (`App.tsx:35`). Two consequences:
   - **The security-critical approval gate lives in a collapsible 300px side panel.** If the user is on another tab, the approval request is never seen and the agent stalls.
   - `AgentStepEvent.detail` (the actual command output) is never rendered anywhere.
9. **Chat loses its state.** `App.tsx` unmounts pages on tab switch, and `ChatsPage` keeps `messages` in `useState`, so switching to Targets and back wipes the conversation. That reads as "unfinished" more than any visual issue does.
10. **Window chrome.** The menu is already gone (`index.ts:280`) and F12 works (`index.ts:71-72`). But no `titleBarStyle` is set, so the stock Windows title bar remains. And `backgroundColor: "#1a1b1e"` doesn't match `--bg-0 #121214`.

---

## 2. Logo: "Diamond Ring"

**Concept:** the moment of a total eclipse when one bead of light breaks past the occluding disc. That is a blackout with a single point of exposure, which is the pentester's job. The mark is also a target or aperture, so it echoes the product without being a shield.

**Geometry** (24×24 viewBox, centre (12,12)):
- **Ring:** an r=9 arc, stroke 2, round caps, running clockwise 270° from (21,12) to (12,3). That leaves the upper-right quadrant open.
- **Disc:** solid, r=5. The gap to the ring's inner edge is 3 units.
- **Bead:** solid, r=1.75, centred in the gap at 45°: (18.36, 5.64).

```svg
<svg viewBox="0 0 24 24" fill="none">
  <path d="M21 12A9 9 0 1 1 12 3" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  <circle cx="12" cy="12" r="5" fill="currentColor"/>
  <circle cx="18.36" cy="5.64" r="1.75" fill="var(--accent)"/>
</svg>
```

- **Sidebar (18px):** ring and disc in `--text-0`, bead in `--accent`. The smallest feature is 2 units (≈1.5px), so it holds up at this size.
- **App icon:** a 256px rounded square (radius 56, fill `#121214`, 1px inner stroke `#2c2c31`). The mark is scaled ×6.4 and centred, ring and disc `#f0f1f3`, bead `#5b8df0`. Add a bead glow (`feGaussianBlur` 6, 50% opacity) only at 64px and above.
- **Status role:** the bead doubles as the "agent running" indicator (§5).

Ship it as `IconLogo` in `icons.tsx`. Its stroke of 2 is deliberately heavier than the set's 1.75.

---

## 3. Layout and navigation

**Window chrome (`src/main/index.ts`):**
- Set `titleBarStyle: "hidden"` with `titleBarOverlay: { color: "#121214", symbolColor: "#a4a6ad", height: 36 }`.
- Set `backgroundColor: "#121214"`.
- Keep `Menu.setApplicationMenu(null)` and F12. Don't add a custom menu: Ctrl+C, Ctrl+V and Ctrl+Z work in Chromium on Windows without one.

**Shell structure:**

```
┌ 36px title strip (bg-0, -webkit-app-region: drag) ─────────────────────────┐
│ [logo] Blackout   ›  Page name           [◎ client-lab · SSH ▾]  [Ctrl K]  │ ← window controls overlay
├──────────┬─────────────────────────────────────────────────────────────────┤
│ sidebar  │  content panel: bg-1, radius-1 top-left only, 1px border,       │
│ bg-0     │  inset 0 8px 8px 0 from the shell edge                          │
│ 208px    │                                                                 │
```

The content sits in one raised, inset panel, the Linear/Arc pattern. That replaces every page drawing its own outer box, and it gives `--radius-1` a real job.

**Title strip** (interactive elements set `-webkit-app-region: no-drag`):
- **Breadcrumb**, 12.5px: `--text-2` for "Blackout ›" and `--text-0` for the page name.
- **Active target chip.** Target selection moves from a chat-only `<select>` to **global app state** in `App.tsx`. It reuses `listTargets`, and Chat reads it.
- **Ctrl+K palette.** Front-end only: jump to a page, switch the active target, switch the model (`listBackendModels` / `setProviderConfig`). It is cheap to build and is the single most "Raycast/Linear" affordance.

**Sidebar (208px, bg-0, no right border; the content panel's border separates the two):**
- Remove the logo row from the sidebar; it now lives in the title strip.
- **Group** the nav with 11px uppercase group labels (`--text-3`, `letter-spacing: 0.06em`, 16px above, 6px below):
  - **Engage:** Overview (renamed from Dashboard), Chat, Projects, Targets
  - **Arsenal:** Tools, Skills, Terminal
- Nav rows:
  - 30px tall, 8px horizontal padding, 13px text, 16px icons.
  - Active row: `bg-2` with `--text-0`.
  - Hover moves to CSS (`.bo-nav-item:hover`) with a `:focus-visible` ring.
- **Pinned footer:**
  - Settings row.
  - A **backend status row:** 6px dot (ok when a model is selected, warn otherwise), then `providerLabel · selectedModel` in 11.5px mono `--text-2`, truncated. Clicking it opens Settings.
- **Chat row badges:**
  - A pending approval shows a warn-colored count pill on the Chat row.
  - The run pulse shows while the agent works on another tab.
  - This requires lifting the `onAgentStep` subscription and step buffer into `App.tsx`. Do that regardless, because it fixes the stalled-approval bug.

**Keep Chat mounted:** render `ChatsPage` permanently and hide it with `display: none` when inactive, or lift `messages` into `App`. This is a one-line fix to the lost-conversation bug.

---

## 4. Per-page specs

### Global type scale and surfaces

**Fonts:** bundle Inter (variable woff2) and JetBrains Mono. Set `--font: "Inter", "Segoe UI", sans-serif`, plus `font-feature-settings: "cv11", "ss01"`.

**Type scale:**

| Token | Size | Weight / extras | Use |
|---|---|---|---|
| `--fs-meta` | 11px | 600, uppercase, `letter-spacing: 0.06em` (always `em` strings, never numbers) | Labels |
| `--fs-sm` | 12px | | |
| `--fs-body` | 13px | | Body text |
| `--fs-h3` | 15px | 600 | |
| `--fs-title` | 22px | 600, -0.02em | Page titles |
| `--fs-display` | 32px | 600, -0.03em, `font-variant-numeric: tabular-nums` | Hero numbers |

**Color and surfaces:**
- Raise `--text-2` to `#85878e` for AA compliance.
- Cards get `box-shadow: inset 0 1px 0 rgba(255,255,255,0.035)` as a top highlight in place of heavier borders.
- Overlays get `0 12px 32px rgba(0,0,0,0.45)`.
- Focus ring: `0 0 0 3px rgba(91,141,240,0.28)` plus an accent border. Currently focus only changes border color.

**Page frame:**
- Page padding 28px 32px. Delete `max-width: 920px`.
- Pages use fluid grids capped at 1240px.
- Page header: title 22px. Subtitle 13px `--text-2`, max one line, and **only where it teaches something**. Delete Chat's subtitle entirely.

### Overview (Dashboard)

**Focal element: the Readiness hero**, full width, `bo-section` with 24px padding.

- **Left column:**
  - Headline at 22px, computed from real data:
    - "Ready to engage" when a model is selected, the knowledge base has tools, and at least one target exists.
    - Otherwise, the first failing check as the headline, e.g. "No chat model selected".
  - Below the headline, at 13px `--text-1`: `providerLabel · selectedModel`.
- **Right column:** a checklist of five 32px rows. Each row has a 14px ok/warn icon, a label, a mono value on the right, and on failure a ghost button that navigates to the fixing page:
  1. Chat model (`selectedModel`) → Settings
  2. Embedding model (`embedding.model`) → Settings
  3. Knowledge base (`tools.length` tools) → Tools
  4. Targets (`targets.length`, `sshTargets` with SSH) → Targets
  5. Approval gate (`requireApproval`). Shown as **warn** when off, because unattended execution should look like a risk.
- Hero border: 1px `--accent-dim` when ready, 1px `#4a3a1f` when not. The color is subtle, but it gives the page one thing that is clearly first.

**Row 2** (two columns, 3fr / 2fr, 16px gap):
- **Targets panel:**
  - Header: "Targets" plus the 32px display count.
  - Up to 5 list rows (name, scope in mono, SSH badge).
  - Footer "New target" ghost button.
  - Empty state: one sentence and a primary button.
- **Execution host panel:** mono key/value grid (`cpuModel`, `cpuCores`, `totalMemGB`, `gpu`, `platform`/`isKali`, `arch`). Keys in `--text-2`, values in `--text-0`, 24px rows.

**Row 3:**
- **Knowledge base strip:** the tool count as a display number, then `categories` as chips that wrap. Each chip deep-links to Tools filtered by category, if Tools supports a filter; if it doesn't, the chips are static.

**Removed:** the Projects card, all "Loading…" text (use skeletons, §5), and the six-equal-cards grid.

**Not added:** findings, severities, scan history or charts. None of that data exists. Keep the honesty comment at `DashboardPage.tsx:6-9`.

### Chat

**Header:**
- 44px row: session title "New session" at 13px/600, then the active target chip (scope in mono).
- On the right, a "New chat" ghost button that clears messages.
- Remove the H2 and the explanation paragraph.

**Message stream:**
- No outer box. The column is centred at max-width 760px, padding 24px, and scrolls in the full content panel.
- **Assistant messages:**
  - Unbubbled, document-style text: 13.5px, line-height 1.6, `--text-0`.
  - Preceded by a 16px `IconLogo` and the "Blackout" label at 12px/600.
  - Render triple-backtick fences as mono blocks: `bg-0`, radius-2, 12px padding, copy button on hover. Use a small custom parser, no markdown dependency.
- **User messages:** right-aligned `bg-3` bubble, radius-2, max 70%, `--text-0`. Drop the accent fill; accent stays reserved for actions.
- 20px between turns.

**Inline run timeline (replaces `AgentActivityPanel`):**
- **Grouping:** steps that arrive while `busy` are grouped by `runId`. The group renders between the user message and the assistant reply.
- **Header row** (28px, clickable):
  - While running: a pulsing 6px accent dot and the latest step's `summary`, in `--text-1`.
  - When done: "Ran N steps · M commands · 38s", with duration from the first and last `timestamp`, a chevron, and the text in `--text-2`.
- **Expanded view:**
  - A vertical 1px `--border` line at x=3, with each step as a 6px dot on it, coloured by kind: tool-call `--accent`, tool-result `--ok`, error `--danger`, thinking `--text-3`.
  - Each step shows `summary` at 12.5px and a relative timestamp in mono on the right.
  - If `detail` exists, a "Show output" toggle reveals a mono block: `bg-0`, max-height 240px, scroll.
- **Collapse behavior:** auto-expanded while running, auto-collapsed when `final` arrives.

**Approval requests, inline and unmissable:**
- A card in the stream with a 1px `--warn` border, `rgba(217,164,65,0.06)` fill, and radius-2.
- Header: `IconAlert` and "Approval required" at 13px/600.
- Body: the command (`detail ?? summary`) in a mono block.
- Buttons: "Run command" (primary) and "Deny" (ghost). Keyboard: Ctrl+Enter approves, Esc denies. Plain Enter must never approve.
- The stream auto-scrolls to the card, and the composer shows "Waiting for your approval" until the user answers.
- Key cards by `requestId`, not by array index.

**Agent questions:**
- Delete the fixed modal (`ChatsPage.tsx:143-185`).
- Render the question as an assistant turn, and put the composer into **reply mode**: a 24px strip above the input reading "Replying to agent question" with an × to cancel.

**Composer:**
- One container: `bg-2`, 1px `--border-strong`, radius-1, focus ring on `:focus-within`.
- A textarea that auto-grows from 1 to 8 lines. Enter sends, Shift+Enter adds a newline.
- **Inner footer (32px):**
  - Left:
    - **Target chip.** Targets without SSH are listed but disabled, with an inline "Set up SSH" link.
    - **Model chip** (`providerLabel · model`). Its dropdown lists `listBackendModels`, and selecting one calls `setProviderConfig`. Label the dropdown "Default model", because the setting is global.
  - Right: "⏎ to send" in 11px `--text-3`, then a 28px square accent send button with an arrow icon.
- **While busy:** the button shows a spinner and is disabled. There is no cancel API, so **don't add a Stop button** until there is one.

**Empty state:**
- Centred 32px logo and "What are we testing?" at 20px.
- Up to three chips built from real data, e.g. "Enumerate services on {target.name}" or "Use skill: {skill.name}". A chip fills the composer; it doesn't send.

### Projects

**Hard constraint:**
- There is no project store.
- **Chat history is not persisted at all.** `ChatMessage` has no id, session or timestamp. No IPC channel stores chats.
- `sendAgentMessage(messages, targetId)` takes no skill parameter.

So a Project can honestly be only a named grouping of references.

**v1 (implement now):**
- **New store:** same JSON pattern as targets, with channels `projects:list/upsert/delete`.
- **Shape:** `Project { id, name, goal, notes, targetIds: string[], skillIds: string[], createdAt }`.
- **Layout:** two panes.
  - **Left list (260px, bg-0 inside the panel):** 36px rows with name, plus `N targets` in 11px `--text-2`. A "New project" button at top.
  - **Right detail (padding 28px):**
    - Name: inline-editable, 22px.
    - **Goal:** a 2-line textarea that looks like text until focused.
    - **Scope:** linked targets as rows (name, SSH badge, remove ×) plus an "Add target" combobox over `listTargets`. Under it, the **combined scope**: the union of all linked targets' `scope` strings, tokenised into chips (same parser as Targets). This is the one genuinely new derived view, "everything this engagement is authorised to touch".
    - **Playbook:** linked skills as rows (name and description, 1 line). Label it reference-only; don't imply the agent loads them.
    - **Notes:** textarea.
    - **"Open in Chat" (primary):** sets the global active target to the project's first SSH-enabled target and navigates to Chat.
- **Empty state:** "Group targets and skills for one engagement" and a primary "New project" button. No "coming soon" anywhere.

**v2 (prerequisite, name it in the backlog):**
- Persist chat sessions: `ChatSession { id, title, projectId?, targetId?, messages, createdAt, updatedAt }`.
- Then add a **Sessions** section to the project detail, and a session list to Chat's header.
- Until then, **don't render a Sessions section at all**.

### Targets

**List:**
- Replace the per-target `bo-section` with one bordered table inside the page:
  - Header row: 32px, 11px meta labels.
  - Body rows: 40px, hairline dividers.
- Columns:
  - **Name** (13px/500)
  - **Scope** (chips, max 3, then "+N")
  - **Execution:** "Local" in `--text-2`, or `user@host:port` in mono with an ok dot
  - **Added:** relative time from `createdAt`
  - **Actions:** opacity 0, shown on row hover or focus
- Clicking a row opens the editor.

**Editor: a right sheet (440px, radius-1 on the left corners, overlay shadow).** It is used for both create and edit. Header: "New target" / target name, × close. It has four labelled sections, 20px apart:
1. **Name:** single input.
2. **Scope:** a token input.
   - Enter, comma or space commits a chip. Each chip is classified on the client:
     - IPv4
     - CIDR, which shows the address count: `/24 · 256`
     - range `a.b.c.d-e`
     - hostname or domain
     - URL
     - `ssid:` prefix → Wi-Fi
     - else "other"
   - Each chip gets a type icon. An invalid CIDR or IP gets a warn chip with a tooltip.
   - Serialize as `tokens.join(", ")` into the existing `scope: string`. Parse old values by splitting on `[,\s]+`.
   - Helper text: "Only add assets you are authorised to test."
3. **Execution:** a segmented control, "Run locally" | "Over SSH". SSH reveals:
   - host and port on one row (port 88px)
   - username
   - a second segmented control, "Password" | "Private key". The key option is a mono textarea that writes `ssh.privateKey`, which is in the type but has no UI today.
4. **Notes:** a textarea writing `notes`, which `TargetsPage.tsx:23` currently hard-codes to `""`.

**Footer:** sticky, with Cancel and "Create target" / "Save" (primary, disabled until name and at least one valid scope chip exist). Delete moves into the sheet footer (left, danger ghost) and asks for confirmation inline.

---

## 5. Motion and interaction rules

**Tokens:**
- `--dur-fast: 120ms` (color/hover)
- `--dur-base: 180ms` (enter/expand)
- `--dur-slow: 260ms` (sheets)
- Enters use the existing `--ease`. Exits are 120ms `cubic-bezier(0.4, 0, 1, 1)`.

**Rules:**
1. **Hover changes color only.** No scale, no lift. Row actions fade in at `--dur-fast`.
2. **Page switch:** the incoming page fades in and rises 4px over `--dur-base`. The outgoing page has no exit animation. The sidebar's active background slides to the new item.
3. **New content:** only newly appended items (messages, run steps, created rows) fade and rise 4px. Key them by id so re-renders never replay the animation.
4. **Expand/collapse:** height and opacity at `--dur-base`, with the chevron rotating 90°.
5. **Sheets:** slide 16px and fade at `--dur-slow`. The backdrop is `rgba(10,10,12,0.5)`.
6. **Loading:**
   - Under 150ms: show nothing.
   - Known shape: skeletons (`bg-3`, radius-3, 1.2s shimmer).
   - User-initiated work of unknown length: an inline spinner or status next to the trigger.
   - Never a full-page spinner, and never the word "Loading…".
7. **Only one loop in the app:** the "running" pulse (opacity 0.4↔1, 1.6s), on the logo bead, the run dot and the Chat badge. If something pulses, the agent is working.
8. **`prefers-reduced-motion`:** drop translates and shimmer, and keep 120ms fades.

---

## 6. What not to change

- **Radius tiers 12/8/5** and the step-down rule are correct. Don't add a fourth tier or switch to pills.
- **Icon set:** the 24 grid, 1.75 stroke and round caps are consistent and well judged. Add `IconLogo`, sort/filter icons and scope-type icons in the same style. Don't swap in a library.
- **Palette:** the cool graphite ramp `--bg-0` to `--bg-4` and the single `#5b8df0` accent work. Don't introduce a neon "hacker green" or gradients. The only colour change is `--text-2` for contrast.
- **`--ease: cubic-bezier(0.2,0,0,1)`**: keep it as the enter curve.
- **`Menu.setApplicationMenu(null)` plus F12:** already correct.
- **The data-honesty principle:** no fake metrics, as in the Dashboard's header comment. The redesign must look rich through layout and type, not through invented numbers.
