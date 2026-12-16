import { ragSearch } from "../rag/index.js";
import type { ExecutionBackend } from "../exec/types.js";

export interface AgentTool {
  name: string;
  /** Shown to the model in the system prompt, so keep it short and concrete. */
  description: string;
  run(args: string, ctx: { exec: ExecutionBackend }): Promise<string>;
}

/** Looks up the RAG knowledge base for relevant tool documentation (§6). */
export const ragSearchTool: AgentTool = {
  name: "rag_search",
  description:
    'Search the Kali tool knowledge base. Args: a plain-text query, e.g. "wifi handshake capture".',
  async run(args) {
    const hits = await ragSearch(args, 5);
    if (hits.length === 0) return "No matching tools found in the knowledge base.";
    return hits
      .map(
        (t) =>
          `### ${t.name} (${t.category})\n${t.summary}\nUse cases: ${t.useCases.join(", ")}\n` +
          t.commands.map((c) => `- ${c.cmd} — ${c.explanation}\n  e.g. ${c.example}`).join("\n"),
      )
      .join("\n\n");
  },
};

/**
 * Runs a shell command on the configured execution backend (§5). No scope
 * allowlist or destructive-command filter is layered on here by design —
 * per the project spec, the model's own judgment is the control, not an
 * app-level policy engine. The backend itself (local vs. SSH) is the only
 * thing standing between the agent and a real system, which is why *that*
 * boundary (what host it's pointed at) is the one place this app enforces
 * anything.
 */
export const executeCommandTool: AgentTool = {
  name: "execute_command",
  description: "Run a shell command on the configured target (local host or remote Kali box via SSH). Args: the literal command.",
  async run(args, ctx) {
    const result = await ctx.exec.runCommand(args);
    const parts = [
      `exit code: ${result.exitCode}${result.timedOut ? " (timed out)" : ""}`,
      result.stdout.trim() ? `stdout:\n${result.stdout.trim()}` : "",
      result.stderr.trim() ? `stderr:\n${result.stderr.trim()}` : "",
    ].filter(Boolean);
    return parts.join("\n\n") || "(no output)";
  },
};

export const defaultTools: AgentTool[] = [ragSearchTool, executeCommandTool];
