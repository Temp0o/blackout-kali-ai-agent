import type { ChatMessage, AgentStepEvent, Target } from "../../shared/types.js";
import type { ModelProvider } from "../providers/types.js";
import type { ExecutionBackend } from "../exec/types.js";
import { defaultTools, type AgentTool } from "./tools.js";
import { checkWifiScope } from "./wifiScopeGuard.js";

// A real multi-stage workflow (survey -> lock channel -> capture -> deauth
// -> verify -> crack, each its own execute_command call, interleaved with
// rag_search and thinking turns) routinely needs more than a handful of
// steps -- 8 was tuned for a single-command task and cut real Wi-Fi/recon
// workflows off before they could finish. The fail-loop detector below
// (3 identical failures in a row) is what actually catches a stuck run, so
// raising this is safe: it only gives a genuinely-progressing run more room.
const MAX_STEPS = 25;

/**
 * Human-approval gate (§6): a consequential action (running a real command
 * on the target's execution backend) pauses here until the renderer calls
 * resolveApproval() with the matching requestId, rather than the agent
 * loop deciding for itself what's "safe enough" to run unattended. This is
 * deliberately a human-in-the-loop *workflow*, not a content/keyword
 * filter — the project's design keeps judging *what* to run to the model
 * and the user, not a hardcoded danger list (see tools.ts's own note on
 * execute_command); this only adds the checkpoint before it runs.
 */
const pendingApprovals = new Map<string, (approved: boolean) => void>();

export function resolveApproval(requestId: string, approved: boolean): boolean {
  const resolve = pendingApprovals.get(requestId);
  if (!resolve) return false;
  pendingApprovals.delete(requestId);
  resolve(approved);
  return true;
}

function requestApproval(runId: string, summary: string, emit: (e: Omit<AgentStepEvent, "runId" | "timestamp">) => void): Promise<boolean> {
  const requestId = `${runId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  emit({ kind: "approval-request", summary, requestId });
  return new Promise<boolean>((resolve) => pendingApprovals.set(requestId, resolve));
}

function systemPrompt(tools: AgentTool[], wifiInterface?: string, targets?: Target[]): string {
  const toolList = tools.map((t) => `- ${t.name}: ${t.description}`).join("\n");
  const wifiNote = wifiInterface
    ? `\n\nThe user has a wireless adapter configured for monitor-mode/injection work: interface \
"${wifiInterface}". Use this exact interface name for any Wi-Fi tool that needs one (aircrack-ng \
suite, hcxdumptool, reaver, etc.) instead of guessing one or asking the user which interface to use.`
    : "";
  // Without this, "confirm it's in the Targets list" below is a check the
  // model has no way to actually perform -- it never saw the list. Targets
  // created via the Wi-Fi scan-and-select flow already carry BSSID/channel
  // in their notes, so this also saves the user from re-typing them.
  const targetsNote =
    targets && targets.length > 0
      ? `\n\nSaved targets (authorized scope for this engagement):\n${targets
          .map((t) => `- "${t.name}" [${t.scopeType}] scope: ${t.scope}${t.notes ? ` -- notes: ${t.notes}` : ""}`)
          .join("\n")}`
      : "\n\nNo targets are saved yet. If the user names a target you don't recognize, ask them to add it on the Targets page (or, for Wi-Fi, scan and select it there) before proceeding.";
  return `You are Blackout, an agent that helps a penetration tester work through \
authorized security-assessment tasks using the Kali Linux toolset, via chat and tool use.

Available tools:
${toolList}${wifiNote}${targetsNote}

To use a tool, respond with EXACTLY one line of the form:
ACTION: <tool_name> <args>

To ask the user a clarifying question before continuing, respond with:
QUESTION: <your question>

When you have a final answer and no more tool calls are needed, respond with:
FINAL: <your answer>

Only ever emit one ACTION, QUESTION, or FINAL per turn — never more than one, and never plain \
prose outside of one of these three forms. You will see the tool's output as the next message \
and can then continue.

When a task involves a Kali tool you're not 100% certain of the exact flags/syntax for, use \
rag_search before execute_command rather than guessing — it's faster to correct from real \
documentation than from a failed command. rag_search results may include a bracketed \
attribution line (confidence, version, last-verified date, source URL); when you rely on one to \
recommend a command, prefer entries marked "verified" over "unverified" when both are relevant, \
and mention the tool's name plainly in your final answer so the user can tell which commands \
came from the knowledge base.

Before any Wi-Fi attack command (deauth, handshake capture, rogue AP, WPS attack, etc.), confirm \
the target SSID/BSSID matches an entry in the Targets list scoped as Wireless — if you're not \
sure it's in scope, ask rather than proceeding. A tool like airodump-ng runs indefinitely by \
default and its live screen output can't be read by you turn-by-turn, so always bound it with \
\`timeout <seconds> <command>\` and write structured output to disk (e.g. airodump-ng's own \
-w <prefix>, which always produces a <prefix>-01.csv alongside the .cap) rather than relying on \
its live display — then read the result back with a second command (e.g. \`cat <prefix>-01.csv\`).`;
}

type Directive =
  | { kind: "action"; tool: string; args: string }
  | { kind: "question"; content: string }
  | { kind: "final"; content: string };

function parseDirective(text: string): Directive {
  const trimmed = text.trim();
  const actionMatch = trimmed.match(/^ACTION:\s*(\S+)\s*([\s\S]*)$/i);
  if (actionMatch) return { kind: "action", tool: actionMatch[1], args: actionMatch[2].trim() };
  const questionMatch = trimmed.match(/^QUESTION:\s*([\s\S]*)$/i);
  if (questionMatch) return { kind: "question", content: questionMatch[1].trim() };
  const finalMatch = trimmed.match(/^FINAL:\s*([\s\S]*)$/i);
  if (finalMatch) return { kind: "final", content: finalMatch[1].trim() };
  // Models don't always follow the protocol perfectly; treat anything else
  // as a final answer rather than looping forever on an unparseable reply.
  return { kind: "final", content: trimmed };
}

export interface RunAgentOptions {
  runId: string;
  history: ChatMessage[];
  provider: ModelProvider;
  model: string;
  exec: ExecutionBackend;
  tools?: AgentTool[];
  onStep?: (event: AgentStepEvent) => void;
  /** Gate execute_command behind a human approval step (default true — §6). */
  requireApproval?: boolean;
  /** The configured wireless interface (Settings page), surfaced in the
   *  system prompt so the model doesn't have to guess or ask for it. */
  wifiInterface?: string;
  /** The user's saved Targets, surfaced in the system prompt so the model
   *  can actually check "is this in scope" (§ systemPrompt's own text asks
   *  for this) and reuse BSSID/channel already captured in a target's notes
   *  instead of asking the user to repeat them. */
  targets?: Target[];
  /** Narrow Wi-Fi attack-target scope check (default true — see
   *  wifiScopeGuard.ts). Off switches back to pure model-only judgment,
   *  the project's original design. */
  wifiScopeGuard?: boolean;
}

/**
 * The agent loop (§5): think -> act -> observe -> continue, using a
 * ReAct-style text protocol rather than provider-native tool calling, so it
 * works the same way across every backend (§3) and across models that do or
 * don't support native tool calls.
 */
export async function runAgent(opts: RunAgentOptions): Promise<string> {
  const tools = opts.tools ?? defaultTools;
  const toolsByName = new Map(tools.map((t) => [t.name, t]));
  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt(tools, opts.wifiInterface, opts.targets) },
    ...opts.history,
  ];

  // Fail-loop detector: MAX_STEPS alone treats a genuinely stuck run (same
  // action, same error, over and over) the same as a long-but-productive
  // one. Tracking consecutive failures of the *exact same* action lets a
  // stuck run be cut short well before the step budget runs out, with a
  // clear reason, instead of silently burning through it.
  let lastFailedKey: string | null = null;
  let consecutiveFailures = 0;

  const emit = (event: Omit<AgentStepEvent, "runId" | "timestamp">) =>
    opts.onStep?.({ runId: opts.runId, timestamp: Date.now(), ...event });

  for (let step = 0; step < MAX_STEPS; step++) {
    emit({ kind: "thinking", summary: "Thinking…" });
    let reply: string;
    try {
      reply = await opts.provider.chat(messages, opts.model);

      // Some models (observed with gpt-oss:20b via Ollama) occasionally
      // return an empty content string — their reasoning consumed the turn
      // with no visible output at all, rather than violating the
      // ACTION/QUESTION/FINAL format. Treating that as a real (blank) final
      // answer is wrong and was verified to happen in practice, not just a
      // hypothetical; nudge once before giving up, since a second attempt
      // reliably produces real output.
      for (let retry = 0; !reply.trim() && retry < 2; retry++) {
        emit({ kind: "thinking", summary: "Empty reply, retrying…" });
        reply = await opts.provider.chat(
          [...messages, { role: "user", content: "(Your last reply was empty. Respond now with exactly one ACTION, QUESTION, or FINAL line.)" }],
          opts.model,
        );
      }
      if (!reply.trim()) {
        const msg = `"${opts.model}" returned an empty response after retrying — this model may not be reliable for this agent's tool-use protocol. Try a different model.`;
        emit({ kind: "error", summary: msg });
        return msg;
      }
    } catch (err) {
      // A single bad turn (a model/backend-level failure — observed in
      // practice as an Ollama template-parsing error when a model's own
      // output degenerated into incoherent repetition) must not crash the
      // whole agent run or leave the caller's promise unexpectedly
      // rejected. Surface it as a clear, recoverable error instead.
      const msg = `The model backend failed mid-run: ${err instanceof Error ? err.message : String(err)}`;
      emit({ kind: "error", summary: msg });
      return msg;
    }
    messages.push({ role: "assistant", content: reply });

    const directive = parseDirective(reply);

    if (directive.kind === "final") {
      emit({ kind: "final", summary: "Done", detail: directive.content });
      return directive.content;
    }

    if (directive.kind === "question") {
      emit({ kind: "question", summary: directive.content });
      return directive.content; // Surfaced to the UI as a question dialog (§5).
    }

    // directive.kind === "action"
    const tool = toolsByName.get(directive.tool);
    if (!tool) {
      const errorMsg = `Unknown tool "${directive.tool}". Available tools: ${[...toolsByName.keys()].join(", ")}`;
      emit({ kind: "error", summary: errorMsg });
      messages.push({ role: "tool", content: errorMsg });
      continue;
    }

    if ((opts.wifiScopeGuard ?? true) && tool.name === "execute_command") {
      const scopeCheck = checkWifiScope(directive.args, opts.targets ?? []);
      if (scopeCheck.blocked) {
        emit({ kind: "error", summary: scopeCheck.reason! });
        messages.push({ role: "tool", content: scopeCheck.reason! });
        continue;
      }
    }

    if ((opts.requireApproval ?? true) && tool.name === "execute_command") {
      const approved = await requestApproval(opts.runId, `${tool.name} ${directive.args}`.trim(), emit);
      if (!approved) {
        const deniedMsg = "The user denied this command. Do not retry the same command; ask for guidance or try a different approach.";
        emit({ kind: "error", summary: `Denied: ${tool.name} ${directive.args}`.trim() });
        messages.push({ role: "tool", content: deniedMsg });
        continue;
      }
    }

    emit({ kind: "tool-call", summary: `${tool.name} ${directive.args}`.trim() });
    const actionKey = `${tool.name}::${directive.args}`;
    try {
      const result = await tool.run(directive.args, { exec: opts.exec });
      emit({ kind: "tool-result", summary: `${tool.name} result`, detail: result });
      messages.push({ role: "tool", content: result });
      lastFailedKey = null;
      consecutiveFailures = 0;
    } catch (err) {
      const errorMsg = `Tool "${tool.name}" failed: ${err instanceof Error ? err.message : String(err)}`;
      emit({ kind: "error", summary: errorMsg });
      messages.push({ role: "tool", content: errorMsg });

      consecutiveFailures = actionKey === lastFailedKey ? consecutiveFailures + 1 : 1;
      lastFailedKey = actionKey;
      if (consecutiveFailures >= 3) {
        const stuckMsg = `Stopped: "${tool.name} ${directive.args}" failed the same way ${consecutiveFailures} times in a row. Try a different command or approach rather than repeating it.`;
        emit({ kind: "error", summary: stuckMsg });
        return stuckMsg;
      }
    }
  }

  const fallback = "Reached the step limit without a final answer. Try narrowing the request.";
  emit({ kind: "error", summary: fallback });
  return fallback;
}
