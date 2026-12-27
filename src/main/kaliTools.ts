import type { ExecutionBackend } from "./exec/types.js";
import { loadToolRecords } from "./rag/index.js";

export interface ToolInstallStatus {
  name: string;
  installed: boolean;
}

/**
 * Kali tool scan (§2/§10): checks which tools from the RAG knowledge base are
 * actually present on the target (local host or the configured exec
 * backend), so the UI can show installed/missing state and offer one-click
 * install. Uses `command -v` rather than `dpkg -s` since a few entries (e.g.
 * msfconsole-style wrapper scripts) aren't always their own apt package name.
 */
export async function scanInstalledTools(exec: ExecutionBackend): Promise<ToolInstallStatus[]> {
  const records = await loadToolRecords();
  const names = [...new Set(records.map((r) => r.name))];
  if (names.length === 0) return [];

  // One combined command keeps this to a single round trip instead of one
  // process per tool.
  const probe = names.map((n) => `command -v ${shellSafe(n)} >/dev/null 2>&1 && echo "${n}:yes" || echo "${n}:no"`).join("; ");
  const result = await exec.runCommand(probe, { timeoutMs: 30_000 });
  const found = new Map<string, boolean>();
  for (const line of result.stdout.split("\n")) {
    const match = line.trim().match(/^(.+):(yes|no)$/);
    if (match) found.set(match[1], match[2] === "yes");
  }
  return names.map((name) => ({ name, installed: found.get(name) ?? false }));
}

// sudo: apt-get needs root, and the Kali VM's user is a plain non-root
// account over SSH (same reason the Wi-Fi tooling needed it -- see
// wifiAdapters.ts). DEBIAN_FRONTEND=noninteractive stops a config-file-
// conflict prompt from hanging an unattended install of up to ~267
// packages with no TTY to answer it.
export async function installTools(exec: ExecutionBackend, packageNames: string[]): Promise<string> {
  if (packageNames.length === 0) return "Nothing to install.";
  const cmd = `export DEBIAN_FRONTEND=noninteractive; sudo -E apt-get update && sudo -E apt-get install -y ${packageNames.map(shellSafe).join(" ")}`;
  const result = await exec.runCommand(cmd, { timeoutMs: 10 * 60 * 1000 });
  return `exit ${result.exitCode}\n${result.stdout}\n${result.stderr}`.trim();
}

export async function updateAllTools(exec: ExecutionBackend): Promise<string> {
  const cmd = "export DEBIAN_FRONTEND=noninteractive; sudo -E apt-get update && sudo -E apt-get upgrade -y";
  const result = await exec.runCommand(cmd, { timeoutMs: 20 * 60 * 1000 });
  return `exit ${result.exitCode}\n${result.stdout}\n${result.stderr}`.trim();
}

function shellSafe(s: string): string {
  // Tool names come from our own curated JSON, not user input, but quoting
  // defensively costs nothing.
  return /^[a-zA-Z0-9_.-]+$/.test(s) ? s : `'${s.replace(/'/g, "'\\''")}'`;
}
