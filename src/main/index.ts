import { app, BrowserWindow, Menu, ipcMain, dialog } from "electron";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { IPC, type SystemInfo, type ModelProviderConfig, type EmbeddingConfig, type KaliVmStatusDTO } from "../shared/ipc.js";
import type { ChatMessage } from "../shared/types.js";
import { detectEnvironment } from "./environment.js";
import { readSettings, writeSettings } from "./settings.js";
import { createProvider } from "./providers/registry.js";
import { ragSearch, listCategories } from "./rag/index.js";
import { createEmbeddingProvider } from "./rag/embeddings/registry.js";
import { sharedVectorStore } from "./rag/sharedStore.js";
import { buildIndex } from "./rag/indexer.js";
import { hybridSearch } from "./rag/hybridSearch.js";
import { runAgent, resolveApproval } from "./agent/loop.js";
import { LocalExecutionBackend } from "./exec/localExec.js";
import { SshExecutionBackend } from "./exec/sshExec.js";
import type { ExecutionBackend } from "./exec/types.js";
import { listTargets, upsertTarget, deleteTarget } from "./targets.js";
import { listFindings, upsertFinding, deleteFinding } from "./findings.js";
import { listProjects, upsertProject, deleteProject } from "./projects.js";
import { listSkills, readSkill, writeSkill } from "./skills/index.js";
import { recommendModel } from "./modelAdvisor.js";
import { probeHardware } from "./advisor/hardwareProbe.js";
import { recommend } from "./advisor/recommend.js";
import { scanInstalledTools, installTools, updateAllTools } from "./kaliTools.js";
import { listWifiAdapters, setMonitorMode, scanNetworks } from "./wifiAdapters.js";
import { startKaliVm, stopKaliVm, getKaliVmStatus, enableSshInGuest, type KaliVmConfig } from "./kaliVm.js";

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
  // A Wireless-scope Target is a Wi-Fi network, not a host -- it has no SSH
  // of its own. Commands against it always run on the Kali VM backend,
  // which is where the physical adapter and its drivers actually live.
  if (target?.scopeType === "wireless") {
    const kali = await getKaliVmExecBackend();
    if (kali) return kali;
  }
  if (!target?.ssh) return execBackend;
  let backend = sshBackendCache.get(target.id);
  if (!backend) {
    backend = new SshExecutionBackend(target.ssh);
    sshBackendCache.set(target.id, backend);
  }
  return backend;
}

let kaliBackendCache: { ip: string; backend: SshExecutionBackend } | null = null;

/** The Kali VM is infrastructure, not a Target -- it never appears in the
 *  Targets list. Its execution backend is built straight from Settings'
 *  kaliVm config + whatever IP the last successful start reported. */
async function getKaliVmExecBackend(): Promise<ExecutionBackend | null> {
  const settings = await readSettings();
  const cfg = settings.kaliVm;
  if (!cfg?.lastKnownIp) return null;
  if (kaliBackendCache?.ip === cfg.lastKnownIp) return kaliBackendCache.backend;
  const backend = new SshExecutionBackend({ host: cfg.lastKnownIp, port: 22, username: cfg.guestUsername, password: cfg.guestPassword });
  kaliBackendCache = { ip: cfg.lastKnownIp, backend };
  return backend;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: "#1a1b1e", // graphite base, avoids a white flash on load
    icon: path.join(__dirname, "../../build/icon.png"),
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

  mainWindow.webContents.on("before-input-event", (_event, input) => {
    if (input.key === "F12" && input.type === "keyDown") mainWindow?.webContents.toggleDevTools();
  });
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

ipcMain.handle(IPC.setRequireApproval, async (_e, requireApproval: boolean) => {
  const settings = await readSettings();
  settings.requireApproval = requireApproval;
  await writeSettings(settings);
  return settings;
});

ipcMain.handle(IPC.setWifiScopeGuard, async (_e, wifiScopeGuard: boolean) => {
  const settings = await readSettings();
  settings.wifiScopeGuard = wifiScopeGuard;
  await writeSettings(settings);
  return settings;
});

ipcMain.handle(IPC.setWifiInterface, async (_e, wifiInterface: string | undefined) => {
  const settings = await readSettings();
  settings.wifiInterface = wifiInterface;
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
  const targets = await listTargets();
  return runAgent({
    runId,
    history,
    provider,
    model,
    exec,
    requireApproval: settings.requireApproval,
    wifiScopeGuard: settings.wifiScopeGuard,
    wifiInterface: settings.wifiInterface,
    targets,
    onStep: (event) => mainWindow?.webContents.send(IPC.agentStepEvent, event),
  });
});

ipcMain.handle(IPC.agentRespondApproval, (_e, requestId: string, approved: boolean) => resolveApproval(requestId, approved));

ipcMain.handle(IPC.targetsList, () => listTargets());
ipcMain.handle(IPC.targetsUpsert, (_e, target) => upsertTarget(target));
ipcMain.handle(IPC.targetsDelete, (_e, id: string) => deleteTarget(id));

ipcMain.handle(IPC.findingsList, () => listFindings());
ipcMain.handle(IPC.findingsUpsert, (_e, finding) => upsertFinding(finding));
ipcMain.handle(IPC.findingsDelete, (_e, id: string) => deleteFinding(id));

ipcMain.handle(IPC.projectsList, () => listProjects());
ipcMain.handle(IPC.projectsUpsert, (_e, project) => upsertProject(project));
ipcMain.handle(IPC.projectsDelete, (_e, id: string) => deleteProject(id));

ipcMain.handle(IPC.skillsList, () => listSkills());
ipcMain.handle(IPC.skillsRead, (_e, id: string) => readSkill(id));
ipcMain.handle(IPC.skillsWrite, (_e, id: string, instructions: string) => writeSkill(id, instructions));

ipcMain.handle(IPC.recommendModel, async () => {
  const totalMemGB = Math.round(os.totalmem() / 1024 / 1024 / 1024);
  const cpuCores = os.cpus().length;
  return recommendModel({ totalMemGB, cpuCores });
});

ipcMain.handle(IPC.advisorRecommend, async () => {
  const settings = await readSettings();
  const hardware = await probeHardware();

  // Reuse-what's-installed (§1) needs the real installed-model list from
  // whichever backends are actually configured — chat and embedding may
  // point at different servers.
  let chatInstalled: string[] = [];
  try {
    chatInstalled = await createProvider(settings.provider).listModels();
  } catch {
    // backend unreachable — advisor still works, just can't detect reuse
  }
  let embeddingInstalled: string[] = [];
  try {
    embeddingInstalled = await createProvider({
      kind: "ollama",
      label: "Ollama (embeddings)",
      baseUrl: settings.embedding.baseUrl,
    }).listModels();
  } catch {
    // same as above
  }

  const result = recommend(hardware, [...new Set([...chatInstalled, ...embeddingInstalled])]);
  return {
    hardware: {
      platform: result.hardware.platform,
      totalRamGB: result.hardware.totalRamGB,
      cpuModel: result.hardware.cpuModel,
      cpuCores: result.hardware.cpuCores,
      gpus: result.hardware.gpus,
      freeDiskGB: result.hardware.freeDiskGB,
    },
    chat: {
      recommendedTag: result.chat.recommended.ollamaTag,
      runnerUpTag: result.chat.runnerUp?.ollamaTag ?? null,
      reasoning: result.chat.reasoning,
      alreadyInstalled: result.chat.alreadyInstalled,
      needsDownloadGB: result.chat.needsDownloadGB,
    },
    embedding: {
      recommendedTag: result.embedding.recommended.ollamaTag,
      runnerUpTag: result.embedding.runnerUp?.ollamaTag ?? null,
      reasoning: result.embedding.reasoning,
      alreadyInstalled: result.embedding.alreadyInstalled,
      needsDownloadGB: result.embedding.needsDownloadGB,
    },
  };
});

const OLLAMA_MODEL_TAG_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,127}$/;

ipcMain.handle(IPC.pullOllamaModel, async (_e, model: string) => {
  if (!OLLAMA_MODEL_TAG_RE.test(model)) {
    return { ok: false, output: "Refused: that doesn't look like a valid Ollama model tag." };
  }
  // Pulls can legitimately take a long time for a multi-GB model; give this
  // far more room than the default command timeout.
  const result = await execBackend.runCommand(`ollama pull ${model}`, { timeoutMs: 30 * 60 * 1000 });
  const ok = result.exitCode === 0 && !result.timedOut;
  return { ok, output: ok ? result.stdout : `${result.stdout}\n${result.stderr}${result.timedOut ? "\n(timed out)" : ""}` };
});

// Tool names/commands here (command -v, apt-get) assume a Debian/Kali
// shell -- hardcoded to execBackend (Windows PowerShell on this host) they
// can never find anything, which is exactly why every tool showed
// "missing" regardless of what's actually installed on the VM. Same fix as
// listWifiAdapters/setMonitorMode above.
ipcMain.handle(IPC.scanTools, async () => scanInstalledTools((await getKaliVmExecBackend()) ?? execBackend));
ipcMain.handle(IPC.installTools, async (_e, packageNames: string[]) =>
  installTools((await getKaliVmExecBackend()) ?? execBackend, packageNames),
);
ipcMain.handle(IPC.updateAllTools, async () => updateAllTools((await getKaliVmExecBackend()) ?? execBackend));
// Wi-Fi tooling always runs on the Kali VM backend when one is configured --
// the physical adapter and its drivers live there, never on the Windows
// host directly, so falling back to the local backend would always show
// "no interfaces" once a Kali VM exists.
ipcMain.handle(IPC.listWifiAdapters, async () => listWifiAdapters((await getKaliVmExecBackend()) ?? execBackend));
ipcMain.handle(IPC.setMonitorMode, async (_e, iface: string, enable: boolean) =>
  setMonitorMode((await getKaliVmExecBackend()) ?? execBackend, iface, enable)
);

ipcMain.handle(IPC.runRawCommand, async (_e, command: string, targetId?: string) => {
  const exec = await resolveExecBackend(targetId);
  return exec.runCommand(command);
});

ipcMain.handle(IPC.wifiScan, async (_e, iface: string, seconds?: number) => {
  // Always the Kali VM -- the adapter and its drivers live there, never on
  // the Windows host, so there is no other backend a scan could mean.
  const exec = (await getKaliVmExecBackend()) ?? execBackend;
  return scanNetworks(exec, iface, seconds);
});

ipcMain.handle(IPC.pickFile, async (_e, filters?: { name: string; extensions: string[] }[]) => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, { properties: ["openFile"], filters });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle(IPC.kaliVmGetConfig, async () => {
  const settings = await readSettings();
  const cfg = settings.kaliVm;
  if (!cfg) return null;
  return {
    vmxPath: cfg.vmxPath,
    guestUsername: cfg.guestUsername,
    hasPassword: !!cfg.guestPassword,
    vmrunPath: cfg.vmrunPath,
  };
});

ipcMain.handle(
  IPC.kaliVmSetConfig,
  async (_e, config: { vmxPath: string; guestUsername: string; guestPassword?: string; vmrunPath?: string }) => {
    const settings = await readSettings();
    // A blank password means "keep the existing one" (the renderer never
    // gets the real password back, so it can't resubmit it unchanged).
    const guestPassword = config.guestPassword || settings.kaliVm?.guestPassword || "";
    settings.kaliVm = { ...config, guestPassword, lastKnownIp: settings.kaliVm?.lastKnownIp };
    await writeSettings(settings);
  }
);

ipcMain.handle(IPC.kaliVmStatus, async (): Promise<KaliVmStatusDTO> => {
  const settings = await readSettings();
  if (!settings.kaliVm) return { state: "error", message: "Kali VM not configured yet." };
  return getKaliVmStatus(settings.kaliVm as KaliVmConfig);
});

ipcMain.handle(IPC.kaliVmStop, async () => {
  const settings = await readSettings();
  if (!settings.kaliVm) throw new Error("Kali VM not configured yet.");
  await stopKaliVm(settings.kaliVm as KaliVmConfig);
});

ipcMain.handle(IPC.kaliVmStart, async (): Promise<KaliVmStatusDTO> => {
  const settings = await readSettings();
  const cfg = settings.kaliVm;
  if (!cfg) return { state: "error", message: "Kali VM not configured yet -- set it up in Settings first." };
  const sendProgress = (message: string) => mainWindow?.webContents.send(IPC.kaliVmProgress, message);
  try {
    sendProgress("Starting the Kali VM...");
    const ip = await startKaliVm(cfg as KaliVmConfig, sendProgress);
    sendProgress("Enabling SSH on the guest...");
    await enableSshInGuest(cfg as KaliVmConfig);

    // Record the live IP (DHCP, so it can change between boots) and drop
    // any cached backend keyed to a stale one.
    settings.kaliVm = { ...cfg, lastKnownIp: ip };
    await writeSettings(settings);
    kaliBackendCache = null;

    sendProgress("Confirming SSH is reachable...");
    const exec = await getKaliVmExecBackend();
    const probe = await exec!.runCommand("echo ready", { timeoutMs: 15_000 });
    const sshReady = probe.exitCode === 0 && probe.stdout.includes("ready");
    return { state: "running", ip, sshReady, message: sshReady ? "Connected." : "VM is up, but SSH isn't responding yet." };
  } catch (err) {
    return { state: "error", message: err instanceof Error ? err.message : String(err) };
  }
});

ipcMain.handle(IPC.setEmbeddingConfig, async (_e, config: EmbeddingConfig) => {
  const settings = await readSettings();
  settings.embedding = config;
  await writeSettings(settings);
  return settings;
});

// Embedding models are just Ollama models — any pulled model can in
// principle serve as one. We list all of them and let the user pick (the
// Settings UI hints at common embedding-specific names) rather than
// hardcoding or auto-downloading a "blessed" set.
ipcMain.handle(IPC.listEmbeddingModels, async () => {
  const settings = await readSettings();
  const provider = createProvider({
    kind: "ollama",
    label: "Ollama (embeddings)",
    baseUrl: settings.embedding.baseUrl,
  });
  return provider.listModels();
});

ipcMain.handle(IPC.buildRagIndex, async () => {
  const settings = await readSettings();
  const embedder = createEmbeddingProvider(settings.embedding);
  try {
    const result = await buildIndex(embedder, sharedVectorStore);
    return { ...result, usedVectorSearch: true };
  } catch (err) {
    // Building without a reachable/pulled embedding model is a clear,
    // recoverable error, not a crash — the knowledge base and BM25 search
    // keep working either way (§6).
    return {
      totalChunks: 0,
      embedded: 0,
      skippedUnchanged: 0,
      removedStale: 0,
      durationMs: 0,
      usedVectorSearch: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
});

ipcMain.handle(IPC.hybridRagSearch, async (_e, query: string, category?: string) => {
  const settings = await readSettings();
  const embedder = createEmbeddingProvider(settings.embedding);
  const hits = await hybridSearch(query, sharedVectorStore, embedder, { category });
  return hits.map((h) => ({
    toolName: h.tool.name,
    category: h.tool.category,
    kind: h.kind,
    chunkText: h.chunkText,
    score: h.score,
    vectorScore: h.vectorScore,
    keywordScore: h.keywordScore,
  }));
});

// A bespoke desktop app doesn't need the default File/Edit/View/Window/Help
// bar; DevTools stays reachable via F12 (registered as a window shortcut
// below) in place of the menu's own toggle item.
Menu.setApplicationMenu(null);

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
