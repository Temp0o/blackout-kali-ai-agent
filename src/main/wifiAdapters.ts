import type { ExecutionBackend } from "./exec/types.js";

export interface WifiAdapter {
  iface: string;
  mode: string;
}

/**
 * Lists wireless interfaces via `iw dev` (§5) — covers both an onboard
 * adapter and a plugged-in USB one; Linux doesn't distinguish them at this
 * layer; a "USB" badge in the UI would need `udevadm`/`lsusb` cross-
 * referencing, left for the hardware-integration pass once this runs on
 * real Kali.
 */
export async function listWifiAdapters(exec: ExecutionBackend): Promise<WifiAdapter[]> {
  const result = await exec.runCommand("iw dev 2>/dev/null");
  const adapters: WifiAdapter[] = [];
  let current: string | null = null;
  for (const line of result.stdout.split("\n")) {
    const ifaceMatch = line.match(/Interface\s+(\S+)/);
    if (ifaceMatch) {
      current = ifaceMatch[1];
      continue;
    }
    const typeMatch = line.match(/type\s+(\S+)/);
    if (typeMatch && current) {
      adapters.push({ iface: current, mode: typeMatch[1] });
      current = null;
    }
  }
  return adapters;
}

export async function setMonitorMode(exec: ExecutionBackend, iface: string, enable: boolean): Promise<string> {
  const cmd = enable
    ? `airmon-ng start ${shellSafe(iface)}`
    : `airmon-ng stop ${shellSafe(iface)}`;
  const result = await exec.runCommand(cmd, { timeoutMs: 20_000 });
  return `${result.stdout}\n${result.stderr}`.trim();
}

function shellSafe(s: string): string {
  return /^[a-zA-Z0-9_.-]+$/.test(s) ? s : `'${s.replace(/'/g, "'\\''")}'`;
}
