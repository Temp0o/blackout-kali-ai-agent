import { promises as fs } from "node:fs";
import path from "node:path";
import { app } from "electron";
import type { ModelProviderConfig, EmbeddingConfig } from "../shared/ipc.js";

export interface AppSettings {
  provider: ModelProviderConfig;
  airGapped: boolean;
  /** §6: which local model embeds RAG content. Never auto-pulled — the user
   * picks a model they already have, or is told to `ollama pull` it. */
  embedding: EmbeddingConfig;
  /** §6: pause before every execute_command for a human approve/deny step. Default true. */
  requireApproval: boolean;
  /** Narrow Wi-Fi attack-target scope check (wifiScopeGuard.ts) -- blocks a
   *  deauth/capture/crack command whose BSSID/SSID matches no saved Wi-Fi
   *  Target. Off restores pure model-only judgment. Default true. */
  wifiScopeGuard: boolean;
  /** The wireless interface (e.g. "wlan0", "wlan1mon") the agent and Terminal
   *  should use for Wi-Fi tooling -- aircrack-ng/hcxdumptool/etc. all need
   *  one specific interface, and most machines have more than one, so this
   *  is never guessed. Unset until the user picks one on the Settings page. */
  wifiInterface?: string;
  /** One-button Kali VM control (Settings page) -- lets the whole "start the
   *  VM, connect, scan Wi-Fi" flow happen from inside Blackout instead of
   *  juggling VMware Workstation as a separate app. Unset until configured. */
  kaliVm?: {
    vmxPath: string;
    guestUsername: string;
    guestPassword: string;
    vmrunPath?: string;
    /** The VM's DHCP-assigned IP from the last successful start -- lets a
     *  later command (Wi-Fi scan, agent run) reach it without re-running
     *  the whole start flow. Refreshed every kaliVmStart. */
    lastKnownIp?: string;
  };
}

const DEFAULT_SETTINGS: AppSettings = {
  provider: {
    kind: "ollama",
    label: "Ollama (local)",
    baseUrl: "http://127.0.0.1:11434",
  },
  airGapped: false,
  embedding: {
    kind: "ollama",
    baseUrl: "http://127.0.0.1:11434",
    // A sensible, small, widely-available default — not auto-downloaded;
    // buildIndex() surfaces a clear error if it isn't pulled yet.
    model: "nomic-embed-text",
  },
  requireApproval: true,
  wifiScopeGuard: true,
};

function settingsPath(): string {
  // app.getPath is unavailable before app.whenReady() in some contexts; the
  // "local-data" fallback keeps this usable in tests/dev without a running
  // Electron app instance. Both are gitignored (local, per-machine state).
  const base = app?.isReady?.() ? app.getPath("userData") : path.resolve(process.cwd(), "local-data");
  return path.join(base, "settings.json");
}

export async function readSettings(): Promise<AppSettings> {
  try {
    const raw = await fs.readFile(settingsPath(), "utf8");
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function writeSettings(settings: AppSettings): Promise<void> {
  const p = settingsPath();
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, JSON.stringify(settings, null, 2), "utf8");
}
