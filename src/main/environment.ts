import { promises as fs } from "node:fs";

export interface EnvironmentInfo {
  isKali: boolean;
  /** True when WSL2 is available on Windows, used to guide the virtualization path (§10). */
  hasWsl: boolean;
}

/**
 * Detects whether this process is running on Kali Linux (native target) and,
 * on Windows, whether WSL2 is available as a path to a Kali instance.
 * Re-run on every launch per the architecture doc (§2/§10) — never cached
 * across runs, since the host or VM may change between sessions.
 */
export async function detectEnvironment(): Promise<EnvironmentInfo> {
  let isKali = false;
  try {
    const osRelease = await fs.readFile("/etc/os-release", "utf8");
    isKali = /^ID=kali$/m.test(osRelease);
  } catch {
    // Not Linux, or /etc/os-release doesn't exist — not Kali.
  }

  // WSL2 detection is a TODO for the Windows virtualization phase (§10):
  // shell out to `wsl -l -v` and parse installed distros/versions.
  const hasWsl = false;

  return { isKali, hasWsl };
}
