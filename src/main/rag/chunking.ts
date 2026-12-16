import { createHash } from "node:crypto";
import type { ToolRecord } from "../../shared/types.js";

export interface Chunk {
  id: string;
  text: string;
  hash: string;
  toolName: string;
  category: string;
  kind: "overview" | "command";
}

function hashOf(text: string): string {
  return createHash("sha1").update(text).digest("hex");
}

/**
 * Splits each tool record into retrieval-sized chunks (§6): one overview
 * chunk (summary + use cases — good for "what tool do I use for X"-style
 * queries) and one chunk per documented command (good for "how do I do X
 * with tool Y" queries). Keeping commands as their own chunks means a hit
 * surfaces the specific invocation, not just "this tool is relevant
 * somewhere in its 6 commands."
 */
export function chunkToolRecords(records: ToolRecord[]): Chunk[] {
  const chunks: Chunk[] = [];
  for (const r of records) {
    const overviewParts = [
      `${r.name} (${r.category}): ${r.summary}`,
      `Use cases: ${r.useCases.join("; ")}`,
      `Related tools: ${r.related.join(", ")}`,
    ];
    if (r.prerequisites) overviewParts.push(`Prerequisites: ${r.prerequisites}`);
    if (r.installation?.command) overviewParts.push(`Install: ${r.installation.command}`);
    if (r.troubleshooting?.length) {
      overviewParts.push(`Troubleshooting: ${r.troubleshooting.map((t) => `${t.issue} -> ${t.fix}`).join("; ")}`);
    }
    if (r.interfaceType && r.interfaceType !== "cli") {
      overviewParts.push(
        `Headless/CLI availability: ${r.interfaceType}${r.cliAlternative ? ` (use ${r.cliAlternative} instead on a headless backend)` : ""}.${r.headlessNotes ? ` ${r.headlessNotes}` : ""}`,
      );
    }
    const overviewText = overviewParts.join("\n");
    chunks.push({
      id: `${r.name}::overview`,
      text: overviewText,
      hash: hashOf(overviewText),
      toolName: r.name,
      category: r.category,
      kind: "overview",
    });
    r.commands.forEach((c, i) => {
      const text = `${r.name} command: ${c.cmd}\n${c.explanation}\nExample: ${c.example}`;
      chunks.push({
        id: `${r.name}::command::${i}`,
        text,
        hash: hashOf(text),
        toolName: r.name,
        category: r.category,
        kind: "command",
      });
    });
  }
  return chunks;
}
