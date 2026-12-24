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
  // Raw-socket access (monitor mode, packet injection) needs root -- these
  // always run under sudo, same as scanNetworks below.
  const cmd = enable
    ? `sudo airmon-ng start ${shellSafe(iface)}`
    : `sudo airmon-ng stop ${shellSafe(iface)}`;
  const result = await exec.runCommand(cmd, { timeoutMs: 20_000 });
  return `${result.stdout}\n${result.stderr}`.trim();
}

function shellSafe(s: string): string {
  return /^[a-zA-Z0-9_.-]+$/.test(s) ? s : `'${s.replace(/'/g, "'\\''")}'`;
}

export interface WifiNetwork {
  bssid: string;
  channel: number;
  privacy: string;
  powerDbm: number | null;
  essid: string;
}

/**
 * A real, bounded survey: runs airodump-ng for `seconds` writing CSV output
 * (never relies on scraping its live screen -- see the Wi-Fi skill files'
 * own reasoning for why), then reads the CSV back and parses just the
 * access-point section (airodump's CSV has an AP table, a blank line, then
 * a station/client table -- this stops at the blank line deliberately).
 */
export async function scanNetworks(exec: ExecutionBackend, iface: string, seconds = 15): Promise<WifiNetwork[]> {
  const prefix = `/tmp/blackout-scan-${Date.now()}`;
  // airodump-ng needs raw-socket access -- without sudo it fails instantly
  // ("This program requires root privileges") and the scan silently
  // returns zero networks, which looks like "nothing in range" rather than
  // a permissions error. `cat`/`rm` don't need root, only the capture does.
  const cmd = `sudo timeout ${Math.max(5, Math.min(seconds, 120))} airodump-ng -w ${prefix} --output-format csv ${shellSafe(iface)} >/dev/null 2>&1; cat ${prefix}-01.csv 2>/dev/null; rm -f ${prefix}-01.csv ${prefix}-01.cap ${prefix}-01.kismet.csv ${prefix}-01.kismet.netxml 2>/dev/null`;
  // airodump-ng is an ncurses tool -- it opens /dev/tty directly for its UI
  // and hangs forever on a plain (non-pty) exec channel, which otherwise
  // looks indistinguishable from "no networks in range." See sshExec.ts.
  const result = await exec.runCommand(cmd, { timeoutMs: (seconds + 20) * 1000, pty: true });
  // With a pty, stdout and stderr are the same stream (that's how a real
  // terminal works) -- concatenate both so nothing silently goes missing.
  return parseAirodumpCsv(result.stdout + result.stderr);
}

export function parseAirodumpCsv(csv: string): WifiNetwork[] {
  const networks: WifiNetwork[] = [];
  for (const line of csv.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("BSSID") || trimmed.startsWith("Station MAC")) continue;
    const cols = trimmed.split(",").map((c) => c.trim());
    // AP rows have 15 comma-separated fields; station rows have fewer and a
    // different shape -- this is what actually distinguishes the two
    // sections in practice, not just the blank-line separator (a parser
    // that trusted the blank line alone would misparse a CSV with stray
    // blank lines from how some airodump-ng versions format the file).
    if (cols.length < 14) continue;
    const bssid = cols[0];
    if (!/^([0-9A-Fa-f]{2}:){5}[0-9A-Fa-f]{2}$/.test(bssid)) continue;
    const channel = parseInt(cols[3], 10);
    const privacy = cols[5] || "unknown";
    const power = parseInt(cols[8], 10);
    const essid = cols[13] || "(hidden)";
    networks.push({
      bssid,
      channel: Number.isNaN(channel) ? 0 : channel,
      privacy,
      powerDbm: Number.isNaN(power) ? null : power,
      essid,
    });
  }
  return networks;
}
