import { promises as fs } from "node:fs";
import path from "node:path";
import { app } from "electron";
import type { ModelProviderConfig } from "../shared/ipc.js";

export interface AppSettings {
  provider: ModelProviderConfig;
  airGapped: boolean;
}

const DEFAULT_SETTINGS: AppSettings = {
  provider: {
    kind: "ollama",
    label: "Ollama (local)",
    baseUrl: "http://127.0.0.1:11434",
  },
  airGapped: false,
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
