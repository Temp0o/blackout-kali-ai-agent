import { app, BrowserWindow, ipcMain } from "electron";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { IPC, type SystemInfo, type ModelProviderConfig } from "../shared/ipc.js";
import type { ChatMessage } from "../shared/types.js";
import { detectEnvironment } from "./environment.js";
import { readSettings, writeSettings } from "./settings.js";
import { createProvider } from "./providers/registry.js";
import { ragSearch, listCategories } from "./rag/index.js";
import { runAgent } from "./agent/loop.js";
import { LocalExecutionBackend } from "./exec/localExec.js";
import { SshExecutionBackend } from "./exec/sshExec.js";
import type { ExecutionBackend } from "./exec/types.js";
import { listTargets, upsertTarget, deleteTarget } from "./targets.js";
import { listSkills, readSkill, writeSkill } from "./skills/index.js";
import { recommendModel } from "./modelAdvisor.js";
import { scanInstalledTools, installTools, updateAllTools } from "./kaliTools.js";
import { listWifiAdapters } from "./wifiAdapters.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let mainWindow: BrowserWindow | null = null;
// Default backend for anything not tied to a specific target (tool scans,
// Wi-Fi adapter listing, a target-less chat). A per-target SSH backend is
// built on demand in the sendAgentMessage handler below (§5/§10).
const execBackend = new LocalExecutionBackend();
const sshBackendCache = new Map<string, SshExecutionBackend>();

async function resolveExecBackend(targetId: string | undefined): Promise<ExecutionBackend> {
  if (!targetId) return execBackend;
  const targets = await listTargets();
  const target = targets.find((t) => t.id === targetId);
  if (!target?.ssh) return execBackend;
  let backend = sshBackendCache.get(target.id);
  if (!backend) {
    backend = new SshExecutionBackend(target.ssh);
    sshBackendCache.set(target.id, backend);
  }
  return backend;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: "#1a1b1e", // graphite base, avoids a white flash on load
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, "../../dist/renderer/index.html"));
  }
}

ipcMain.handle(IPC.getSystemInfo, async (): Promise<SystemInfo> => {
  const env = await detectEnvironment();
  return {
    platform: process.platform,
    isKali: env.isKali,
    arch: process.arch,
    cpuModel: os.cpus()[0]?.model ?? "unknown",
    cpuCores: os.cpus().length,
    totalMemGB: Math.round(os.totalmem() / 1024 / 1024 / 1024),
  };
});

ipcMain.handle(IPC.getSettings, () => readSettings());

ipcMain.handle(IPC.setProviderConfig, async (_e, config: ModelProviderConfig) => {
  const settings = await readSettings();
  settings.provider = config;
  await writeSettings(settings);
  return settings;
});

ipcMain.handle(IPC.listBackendModels, async () => {
  const settings = await readSettings();
  const provider = createProvider(settings.provider);
  return provider.listModels();
});

ipcMain.handle(IPC.ragSearch, (_e, query: string) => ragSearch(query));
ipcMain.handle(IPC.ragListCategories, () => listCategories());

ipcMain.handle(IPC.sendAgentMessage, async (_e, history: ChatMessage[], targetId?: string) => {
  const settings = await readSettings();
  const provider = createProvider(settings.provider);
  const model = settings.provider.selectedModel ?? "";
  const runId = crypto.randomUUID();
  const exec = await resolveExecBackend(targetId);
  return runAgent({
    runId,
    history,
    provider,
    model,
    exec,
    onStep: (event) => mainWindow?.webContents.send(IPC.agentStepEvent, event),
  });
});

ipcMain.handle(IPC.targetsList, () => listTargets());
ipcMain.handle(IPC.targetsUpsert, (_e, target) => upsertTarget(target));
ipcMain.handle(IPC.targetsDelete, (_e, id: string) => deleteTarget(id));

ipcMain.handle(IPC.skillsList, () => listSkills());
ipcMain.handle(IPC.skillsRead, (_e, id: string) => readSkill(id));
ipcMain.handle(IPC.skillsWrite, (_e, id: string, instructions: string) => writeSkill(id, instructions));

ipcMain.handle(IPC.recommendModel, async () => {
  const totalMemGB = Math.round(os.totalmem() / 1024 / 1024 / 1024);
  const cpuCores = os.cpus().length;
  return recommendModel({ totalMemGB, cpuCores });
});

ipcMain.handle(IPC.scanTools, () => scanInstalledTools(execBackend));
ipcMain.handle(IPC.installTools, (_e, packageNames: string[]) => installTools(execBackend, packageNames));
ipcMain.handle(IPC.updateAllTools, () => updateAllTools(execBackend));
ipcMain.handle(IPC.listWifiAdapters, () => listWifiAdapters(execBackend));

ipcMain.handle(IPC.runRawCommand, async (_e, command: string, targetId?: string) => {
  const exec = await resolveExecBackend(targetId);
  return exec.runCommand(command);
});

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

app.on("before-quit", () => {
  void execBackend.dispose();
});
