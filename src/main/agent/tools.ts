import { ragSearch } from "../rag/index.js";
import { hybridSearch } from "../rag/hybridSearch.js";
import { sharedVectorStore } from "../rag/sharedStore.js";
import { createEmbeddingProvider } from "../rag/embeddings/registry.js";
import { readSettings } from "../settings.js";
import type { ExecutionBackend } from "../exec/types.js";
import type { ToolRecord } from "../../shared/types.js";

/**
 * Source attribution/version-awareness (§4/§5): surfaces where an entry's
 * knowledge came from and when it was last checked, so the model (and the
 * user reading its trace) can tell a verified, recently-checked entry from
 * one that's unverified or possibly stale, rather than treating every hit
 * as equally authoritative.
 */
function sourceLine(tool: ToolRecord): string {
  const parts: string[] = [];
  if (tool.confidence) parts.push(tool.confidence);
  if (tool.version) parts.push(`v${tool.version}`);
  if (tool.lastVerified) parts.push(`verified ${tool.lastVerified}`);
  if (tool.sourceUrls?.length) parts.push(`source: ${tool.sourceUrls[0]}`);
  if (tool.interfaceType === "gui-with-cli-alternative" && tool.cliAlternative) {
    parts.push(`headless: use ${tool.cliAlternative} instead`);
  } else if (tool.interfaceType === "gui-only") {
    parts.push("headless: not possible, needs a display");
  } else if (tool.interfaceType === "gui-with-automation-interface") {
    parts.push("headless: has a non-GUI mode, see notes");
  }
  return parts.length ? `\n[${parts.join(" · ")}]` : "";
}

export interface AgentTool {
  name: string;
  /** Shown to the model in the system prompt, so keep it short and concrete. */
  description: string;
  run(args: string, ctx: { exec: ExecutionBackend }): Promise<string>;
}

/**
 * Looks up the RAG knowledge base for relevant content (§6). Tries hybrid
 * (BM25 + embedding) retrieval first — richer, meaning-aware results once
 * `rag:build-index` has run — and falls back to the always-available
 * lexical search if the vector index is empty or the embedder is
 * unreachable, so this tool never goes silent just because indexing hasn't
 * happened yet.
 */
export const ragSearchTool: AgentTool = {
  name: "rag_search",
  description:
    'Search the Kali tool knowledge base. Args: a plain-text query, e.g. "wifi handshake capture".',
  async run(args) {
    const settings = await readSettings();
    const embedder = createEmbeddingProvider(settings.embedding);
    const hits = await hybridSearch(args, sharedVectorStore, embedder, { limit: 6 });
    if (hits.length > 0) {
      return hits
        .map((h) => `### ${h.tool.name} (${h.kind}, score ${h.score.toFixed(2)})\n${h.chunkText}${sourceLine(h.tool)}`)
        .join("\n\n");
    }

    // Vector index not built yet (or embedder unreachable) — fall back to
    // plain lexical search over the same knowledge base.
    const lexicalHits = await ragSearch(args, 5);
    if (lexicalHits.length === 0) return "No matching tools found in the knowledge base.";
    return lexicalHits
      .map(
        (t) =>
          `### ${t.name} (${t.category})\n${t.summary}\nUse cases: ${t.useCases.join(", ")}\n` +
          t.commands.map((c) => `- ${c.cmd} — ${c.explanation}\n  e.g. ${c.example}`).join("\n") +
          sourceLine(t),
      )
      .join("\n\n");
  },
};

/**
 * Runs a shell command on the configured execution backend (§5). No
 * destructive-command filter is layered on here by design — per the
 * project spec, the model's own judgment is the control for command
 * content in general, not an app-level policy engine. The one exception is
 * narrower than a generic filter: loop.ts runs a toggle-able, opt-out check
 * (wifiScopeGuard.ts) just for the small Wi-Fi attack command family
 * (deauth, handshake capture/crack, WPS) against the saved Wi-Fi Targets
 * list, since that's the one boundary the user has repeatedly cared about
 * getting right. Everything else this tool runs is unfiltered.
 */
export const executeCommandTool: AgentTool = {
  name: "execute_command",
  description: "Run a shell command on the configured target (local host or remote Kali box via SSH). Args: the literal command.",
  async run(args, ctx) {
    // A pty is requested unconditionally here, not opt-in like the Wi-Fi
    // scan's own call: this tool runs arbitrary commands the model chooses,
    // and ncurses-style tools (airodump-ng, msfconsole, etc.) hang forever
    // without one -- the exact bug found and fixed in the dedicated Wi-Fi
    // scan path (src/main/wifiAdapters.ts). A real operator at a terminal
    // always has a tty, so this matches what the model's own mental model
    // of "run a command on the target" actually assumes.
    const result = await ctx.exec.runCommand(args, { pty: true });
    const parts = [
      `exit code: ${result.exitCode}${result.timedOut ? " (timed out)" : ""}`,
      result.stdout.trim() ? `stdout:\n${result.stdout.trim()}` : "",
      result.stderr.trim() ? `stderr:\n${result.stderr.trim()}` : "",
    ].filter(Boolean);
    return parts.join("\n\n") || "(no output)";
  },
};

export const defaultTools: AgentTool[] = [ragSearchTool, executeCommandTool];
