import { spawn } from "node:child_process";
import type { CommandResult, ExecutionBackend } from "./types.js";

const DEFAULT_TIMEOUT_MS = 2 * 60 * 1000;

/**
 * Runs commands directly on the local host's shell. This is the backend
 * used when Blackout is running natively on Kali Linux (§10); on any other
 * OS it's still useful for developing/testing the agent loop itself, just
 * not for real Kali tool use.
 */
export class LocalExecutionBackend implements ExecutionBackend {
  readonly label = "local";

  async runCommand(command: string, opts?: { timeoutMs?: number }): Promise<CommandResult> {
    const timeoutMs = opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    return new Promise((resolve) => {
      const isWindows = process.platform === "win32";
      const child = isWindows
        ? spawn("powershell.exe", ["-NoProfile", "-Command", command])
        : spawn("/bin/sh", ["-c", command]);

      let stdout = "";
      let stderr = "";
      let timedOut = false;

      const timer = setTimeout(() => {
        timedOut = true;
        child.kill("SIGKILL");
      }, timeoutMs);

      child.stdout.on("data", (d) => (stdout += d.toString()));
      child.stderr.on("data", (d) => (stderr += d.toString()));
      child.on("close", (code) => {
        clearTimeout(timer);
        resolve({ stdout, stderr, exitCode: code, timedOut });
      });
      child.on("error", (err) => {
        clearTimeout(timer);
        resolve({ stdout, stderr: stderr + String(err), exitCode: null, timedOut });
      });
    });
  }

  async dispose(): Promise<void> {
    // No persistent resources to tear down for a per-command spawn.
  }
}
