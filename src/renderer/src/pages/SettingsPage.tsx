import { useEffect, useRef, useState } from "react";
import type {
  SystemInfo,
  ModelProviderConfig,
  ModelBackendKind,
  EmbeddingConfig,
  IndexBuildResultDTO,
  AdvisorResultDTO,
  KaliVmConfigDTO,
  KaliVmStatusDTO,
} from "../../../shared/ipc";
import type { WifiAdapter } from "../../../main/wifiAdapters";

const BACKEND_OPTIONS: { kind: ModelBackendKind; label: string; defaultUrl: string }[] = [
  { kind: "ollama", label: "Ollama (local)", defaultUrl: "http://127.0.0.1:11434" },
  { kind: "llamacpp", label: "llama.cpp server (local)", defaultUrl: "http://127.0.0.1:8080" },
  { kind: "lmstudio", label: "LM Studio (local)", defaultUrl: "http://127.0.0.1:1234" },
  { kind: "openai-compatible", label: "Remote API (OpenAI-compatible)", defaultUrl: "https://api.openai.com" },
];

export function SettingsPage() {
  const [info, setInfo] = useState<SystemInfo | null>(null);
  const [infoError, setInfoError] = useState<string | null>(null);
  const [provider, setProvider] = useState<ModelProviderConfig | null>(null);
  const [models, setModels] = useState<string[]>([]);
  const [status, setStatus] = useState<string>("");
  const [advice, setAdvice] = useState<AdvisorResultDTO | null>(null);
  const [embedding, setEmbedding] = useState<EmbeddingConfig | null>(null);
  const [embeddingModels, setEmbeddingModels] = useState<string[]>([]);
  const [indexStatus, setIndexStatus] = useState<string>("");
  const [indexBusy, setIndexBusy] = useState(false);
  const [pullStatus, setPullStatus] = useState<Record<string, string>>({});
  const [pullBusy, setPullBusy] = useState<string | null>(null);
  const [requireApproval, setRequireApprovalState] = useState(true);
  const [wifiScopeGuard, setWifiScopeGuardState] = useState(true);
  const [wifiAdapters, setWifiAdapters] = useState<WifiAdapter[]>([]);
  const [wifiAdaptersError, setWifiAdaptersError] = useState<string | null>(null);
  const [wifiInterface, setWifiInterfaceState] = useState<string>("");
  const [monitorBusy, setMonitorBusy] = useState(false);
  const [monitorStatus, setMonitorStatus] = useState("");
  const [tab, setTab] = useState<"general" | "model" | "system">("general");

  const [kaliVmConfig, setKaliVmConfig] = useState<KaliVmConfigDTO | null>(null);
  const [kaliVmEditing, setKaliVmEditing] = useState(false);
  const [kaliVmVmxPath, setKaliVmVmxPath] = useState("");
  const [kaliVmUsername, setKaliVmUsername] = useState("");
  const [kaliVmPassword, setKaliVmPassword] = useState("");
  const [kaliVmrunPath, setKaliVmrunPath] = useState("");
  const [kaliVmAdvancedOpen, setKaliVmAdvancedOpen] = useState(false);
  const [kaliVmSaveStatus, setKaliVmSaveStatus] = useState<string | null>(null);
  const [kaliVmStatus, setKaliVmStatus] = useState<KaliVmStatusDTO | null>(null);
  const [kaliVmStarting, setKaliVmStarting] = useState(false);
  const [kaliVmProgress, setKaliVmProgress] = useState<string | null>(null);
  const [kaliVmError, setKaliVmError] = useState<string | null>(null);
  const kaliVmStartingRef = useRef(false);

  function refreshAdvisor() {
    window.blackout?.advisorRecommend().then(setAdvice).catch(() => setAdvice(null));
  }

  useEffect(() => {
    if (!window.blackout) {
      setInfoError("The app bridge (window.blackout) isn't available — this page only works inside the real Electron app.");
      return;
    }
    window.blackout
      .getSystemInfo()
      .then(setInfo)
      .catch((err) => setInfoError(err instanceof Error ? err.message : String(err)));
    window.blackout
      ?.getSettings()
      .then((s) => {
        setProvider(s.provider);
        setEmbedding(s.embedding);
        setRequireApprovalState(s.requireApproval);
        setWifiScopeGuardState(s.wifiScopeGuard);
        setWifiInterfaceState(s.wifiInterface ?? "");
      })
      .catch(() => {});
    refreshAdvisor();
    refreshWifiAdapters();
    refreshKaliVmConfig();
    window.blackout
      ?.kaliVmStatus()
      .then(setKaliVmStatus)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const unsubscribe = window.blackout?.onKaliVmProgress((message) => setKaliVmProgress(message));
    return () => unsubscribe?.();
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      if (kaliVmStartingRef.current) return;
      window.blackout
        ?.kaliVmStatus()
        .then(setKaliVmStatus)
        .catch(() => {});
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  function refreshKaliVmConfig() {
    window.blackout
      ?.kaliVmGetConfig()
      .then((config) => {
        setKaliVmConfig(config);
        if (config) {
          setKaliVmVmxPath(config.vmxPath);
          setKaliVmUsername(config.guestUsername);
          setKaliVmrunPath(config.vmrunPath ?? "");
        } else {
          setKaliVmEditing(true);
        }
      })
      .catch(() => {});
  }

  async function pickKaliVmxFile() {
    try {
      const path = await window.blackout?.pickFile([{ name: "VMware VM", extensions: ["vmx"] }]);
      if (path) setKaliVmVmxPath(path);
    } catch (err) {
      setKaliVmSaveStatus(`Couldn't open file picker: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async function saveKaliVmConfig() {
    setKaliVmSaveStatus("Saving…");
    try {
      await window.blackout?.kaliVmSetConfig({
        vmxPath: kaliVmVmxPath,
        guestUsername: kaliVmUsername || "kali",
        guestPassword: kaliVmPassword || undefined,
        vmrunPath: kaliVmrunPath || undefined,
      });
      setKaliVmPassword("");
      setKaliVmSaveStatus(null);
      setKaliVmEditing(false);
      refreshKaliVmConfig();
    } catch (err) {
      setKaliVmSaveStatus(`Failed to save: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async function startKaliVm() {
    setKaliVmStarting(true);
    kaliVmStartingRef.current = true;
    setKaliVmError(null);
    setKaliVmProgress("Starting the Kali VM…");
    try {
      const result = await window.blackout.kaliVmStart();
      setKaliVmStatus(result);
      if (result.state === "error") setKaliVmError(result.message ?? "Failed to start the VM.");
    } catch (err) {
      setKaliVmError(err instanceof Error ? err.message : String(err));
    } finally {
      setKaliVmStarting(false);
      kaliVmStartingRef.current = false;
      setKaliVmProgress(null);
    }
  }

  async function stopKaliVm() {
    setKaliVmError(null);
    try {
      await window.blackout.kaliVmStop();
      const result = await window.blackout.kaliVmStatus();
      setKaliVmStatus(result);
    } catch (err) {
      setKaliVmError(err instanceof Error ? err.message : String(err));
    }
  }

  function refreshWifiAdapters() {
    window.blackout
      ?.listWifiAdapters()
      .then((adapters) => {
        setWifiAdapters(adapters);
        setWifiAdaptersError(null);
      })
      .catch((err) => setWifiAdaptersError(err instanceof Error ? err.message : String(err)));
  }

  async function toggleRequireApproval(next: boolean) {
    setRequireApprovalState(next);
    await window.blackout?.setRequireApproval(next);
  }

  async function toggleWifiScopeGuard(next: boolean) {
    setWifiScopeGuardState(next);
    await window.blackout?.setWifiScopeGuard(next);
  }

  async function saveWifiInterface(iface: string) {
    setWifiInterfaceState(iface);
    await window.blackout?.setWifiInterface(iface || undefined);
  }

  async function toggleMonitorMode(enable: boolean) {
    if (!wifiInterface) return;
    setMonitorBusy(true);
    setMonitorStatus(enable ? "Starting monitor mode…" : "Stopping monitor mode…");
    try {
      const output = await window.blackout.setMonitorMode(wifiInterface, enable);
      setMonitorStatus(output || (enable ? "Monitor mode started." : "Monitor mode stopped."));
      refreshWifiAdapters();
    } catch (err) {
      setMonitorStatus(`Failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setMonitorBusy(false);
    }
  }

  async function pullModel(tag: string) {
    setPullBusy(tag);
    setPullStatus((s) => ({ ...s, [tag]: "Pulling… this can take a while for a large model." }));
    try {
      const result = await window.blackout.pullOllamaModel(tag);
      setPullStatus((s) => ({ ...s, [tag]: result.ok ? "Pulled." : `Failed: ${result.output.slice(-300)}` }));
      if (result.ok) refreshAdvisor();
    } catch (err) {
      setPullStatus((s) => ({ ...s, [tag]: `Failed: ${err instanceof Error ? err.message : String(err)}` }));
    } finally {
      setPullBusy(null);
    }
  }

  async function refreshEmbeddingModels() {
    try {
      setEmbeddingModels(await window.blackout.listEmbeddingModels());
    } catch {
      setEmbeddingModels([]);
    }
  }

  async function saveEmbedding(next: EmbeddingConfig) {
    setEmbedding(next);
    await window.blackout.setEmbeddingConfig(next);
  }

  async function runBuildIndex() {
    setIndexBusy(true);
    setIndexStatus("Embedding changed/new content…");
    try {
      const result: IndexBuildResultDTO = await window.blackout.buildRagIndex();
      if (result.error) {
        setIndexStatus(`Index build failed: ${result.error}`);
      } else {
        setIndexStatus(
          `Indexed ${result.totalChunks} chunks — ${result.embedded} embedded, ${result.skippedUnchanged} unchanged (skipped), ${result.removedStale} stale removed. ${result.durationMs}ms.`,
        );
      }
    } catch (err) {
      setIndexStatus(`Index build failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIndexBusy(false);
    }
  }

  async function refreshModels() {
    setStatus("Checking backend…");
    try {
      const list = await window.blackout.listBackendModels();
      setModels(list);
      setStatus(list.length ? `Found ${list.length} model(s).` : "Backend reachable, no models found.");
    } catch (err) {
      setStatus(`Could not reach backend: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async function save(next: ModelProviderConfig) {
    setProvider(next);
    await window.blackout.setProviderConfig(next);
  }

  return (
    <div className="bo-page">
      <div className="bo-page-header">
        <h2 className="bo-page-title">Settings</h2>
        <p className="bo-page-subtitle">Pick a model backend and switch models any time — no restart required.</p>
      </div>

      <div className="bo-tab-bar">
        <button onClick={() => setTab("general")} className={`bo-tab-btn ${tab === "general" ? "bo-tab-active" : ""}`}>
          General
        </button>
        <button onClick={() => setTab("model")} className={`bo-tab-btn ${tab === "model" ? "bo-tab-active" : ""}`}>
          Model & RAG
        </button>
        <button onClick={() => setTab("system")} className={`bo-tab-btn ${tab === "system" ? "bo-tab-active" : ""}`}>
          System info
        </button>
      </div>

      {tab === "general" && (
      <>
      <label className="bo-section" style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer" }}>
        <input type="checkbox" checked={requireApproval} onChange={(e) => toggleRequireApproval(e.target.checked)} style={{ marginTop: 2 }} />
        <span>
          <div style={{ fontWeight: 600, fontSize: 13 }}>Require approval before each command</div>
          <div style={{ color: "var(--text-2)", fontSize: 12, marginTop: 2 }}>
            When on (default), the agent pauses and waits for you to approve or deny every command it wants to run
            on the target before it runs. Turn this off only for an already-scoped, unattended lab run.
          </div>
        </span>
      </label>

      <label className="bo-section" style={{ display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer" }}>
        <input type="checkbox" checked={wifiScopeGuard} onChange={(e) => toggleWifiScopeGuard(e.target.checked)} style={{ marginTop: 2 }} />
        <span>
          <div style={{ fontWeight: 600, fontSize: 13 }}>Block Wi-Fi attacks against an out-of-scope AP</div>
          <div style={{ color: "var(--text-2)", fontSize: 12, marginTop: 2 }}>
            When on (default), a deauth/handshake-capture/crack command is blocked before it even reaches the
            approval step if its BSSID/SSID doesn't match a saved Wi-Fi Target. Every other command is
            unaffected either way. Turn this off to go back to judging every command yourself.
          </div>
        </span>
      </label>

      <div className="bo-section">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <span className="bo-label" style={{ marginBottom: 0 }}>
            Wi-Fi adapter
          </span>
          <button onClick={refreshWifiAdapters} className="bo-btn" style={{ fontSize: 11.5, padding: "5px 10px" }}>
            Rescan
          </button>
        </div>
        <div style={{ color: "var(--text-2)", fontSize: 12, marginBottom: 12 }}>
          Most Wi-Fi tools (the aircrack-ng suite, hcxdumptool, reaver, and similar) need one specific
          monitor-mode-capable interface — pick which detected interface to use below, so the agent and
          Terminal don't have to guess. This reads real interfaces via <code className="bo-mono">iw dev</code>{" "}
          on the current execution backend — plug in your adapter (e.g. a TP-Link Archer T2U/T3U or similar
          chipset that supports monitor mode) and rescan.
        </div>

        {wifiAdaptersError ? (
          <div className="bo-empty" style={{ padding: 0, color: "var(--danger)" }}>
            Couldn't list adapters: {wifiAdaptersError}
          </div>
        ) : wifiAdapters.length === 0 ? (
          <div className="bo-empty" style={{ padding: 0 }}>
            No wireless interfaces detected. This only works on a Linux execution backend with{" "}
            <code className="bo-mono">iw</code> installed (Kali, local or over SSH) — not on Windows directly.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {wifiAdapters.map((a) => {
              const isSelected = a.iface === wifiInterface;
              const isMonitor = a.mode.toLowerCase().includes("monitor");
              return (
                <div
                  key={a.iface}
                  className="bo-card"
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderColor: isSelected ? "var(--accent)" : undefined }}
                >
                  <div>
                    <div className="bo-mono" style={{ fontSize: 12.5, color: "var(--text-0)", fontWeight: 600 }}>
                      {a.iface}
                    </div>
                    <span className={`bo-badge ${isMonitor ? "bo-badge-ok" : ""}`} style={{ marginTop: 4 }}>
                      {a.mode}
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    {isSelected ? (
                      <button
                        onClick={() => toggleMonitorMode(!isMonitor)}
                        disabled={monitorBusy}
                        className="bo-btn"
                        style={{ fontSize: 11.5 }}
                      >
                        {isMonitor ? "Stop monitor mode" : "Start monitor mode"}
                      </button>
                    ) : (
                      <button onClick={() => saveWifiInterface(a.iface)} className="bo-btn bo-btn-primary" style={{ fontSize: 11.5 }}>
                        Use this adapter
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {monitorStatus && <div style={{ fontSize: 11.5, color: "var(--text-2)", marginTop: 10 }}>{monitorStatus}</div>}
        {wifiInterface && (
          <div style={{ fontSize: 11, color: "var(--text-3)", marginTop: 10 }}>
            Note: starting monitor mode via airmon-ng often renames the interface (e.g. "wlan0" becomes
            "wlan0mon") — rescan and pick the new name afterward if that happens.
          </div>
        )}
      </div>

      <div className="bo-section">
        <span className="bo-label">Kali VM</span>
        <div style={{ color: "var(--text-2)", fontSize: 12, marginBottom: 12 }}>
          Your Kali Linux VM runs the Wi-Fi attack tools and owns the physical adapter. Start it here instead
          of opening VMware separately.
        </div>

        {kaliVmConfig && !kaliVmEditing ? (
          <div className="bo-card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <div>
              <div className="bo-mono" style={{ fontSize: 12.5, color: "var(--text-0)", fontWeight: 600 }}>
                {kaliVmConfig.vmxPath}
              </div>
              <div style={{ color: "var(--text-2)", fontSize: 11.5, marginTop: 2 }}>
                User: <span className="bo-mono">{kaliVmConfig.guestUsername}</span>
                {kaliVmConfig.vmrunPath ? (
                  <>
                    {" · "}vmrun: <span className="bo-mono">{kaliVmConfig.vmrunPath}</span>
                  </>
                ) : null}
              </div>
            </div>
            <button onClick={() => setKaliVmEditing(true)} className="bo-btn" style={{ fontSize: 11.5 }}>
              Edit
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 12 }}>
            <label style={{ fontSize: 12, color: "var(--text-1)" }}>
              VM file (.vmx)
              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                <input
                  className="bo-input"
                  value={kaliVmVmxPath}
                  onChange={(e) => setKaliVmVmxPath(e.target.value)}
                  placeholder="C:\\path\\to\\kali-linux.vmx"
                  style={{ flex: 1, fontSize: 13 }}
                />
                <button onClick={pickKaliVmxFile} className="bo-btn" style={{ fontSize: 11.5 }}>
                  Browse…
                </button>
              </div>
            </label>

            <label style={{ fontSize: 12, color: "var(--text-1)" }}>
              Guest username
              <input
                className="bo-input"
                value={kaliVmUsername}
                onChange={(e) => setKaliVmUsername(e.target.value)}
                placeholder="kali"
                style={{ marginTop: 4, fontSize: 13 }}
              />
            </label>

            <label style={{ fontSize: 12, color: "var(--text-1)" }}>
              Guest password
              <input
                className="bo-input"
                type="password"
                value={kaliVmPassword}
                onChange={(e) => setKaliVmPassword(e.target.value)}
                placeholder={kaliVmConfig?.hasPassword ? "unchanged" : "kali"}
                style={{ marginTop: 4, fontSize: 13 }}
              />
            </label>

            <div>
              <button onClick={() => setKaliVmAdvancedOpen((v) => !v)} className="bo-btn bo-btn-ghost" style={{ fontSize: 11.5 }}>
                {kaliVmAdvancedOpen ? "Hide advanced" : "Advanced"}
              </button>
              {kaliVmAdvancedOpen && (
                <label style={{ fontSize: 12, color: "var(--text-1)", display: "block", marginTop: 8 }}>
                  vmrun.exe path
                  <input
                    className="bo-input"
                    value={kaliVmrunPath}
                    onChange={(e) => setKaliVmrunPath(e.target.value)}
                    placeholder="auto-detected"
                    style={{ marginTop: 4, fontSize: 13 }}
                  />
                </label>
              )}
            </div>

            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button onClick={saveKaliVmConfig} disabled={!kaliVmVmxPath} className="bo-btn bo-btn-primary" style={{ fontSize: 11.5 }}>
                Save
              </button>
              {kaliVmConfig && (
                <button onClick={() => setKaliVmEditing(false)} className="bo-btn bo-btn-ghost" style={{ fontSize: 11.5 }}>
                  Cancel
                </button>
              )}
            </div>
            {kaliVmSaveStatus && <div style={{ fontSize: 11.5, color: "var(--text-2)" }}>{kaliVmSaveStatus}</div>}
          </div>
        )}

        {kaliVmConfig && (
          <div className="bo-card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              {(() => {
                const state = kaliVmStatus?.state ?? "stopped";
                if (kaliVmStarting) {
                  return (
                    <>
                      <span className="bo-badge">Starting…</span>
                      {kaliVmProgress && <div style={{ color: "var(--text-2)", fontSize: 11.5, marginTop: 6 }}>{kaliVmProgress}</div>}
                    </>
                  );
                }
                if (state === "error") {
                  return (
                    <>
                      <span className="bo-badge" style={{ color: "var(--danger)" }}>Error</span>
                      {(kaliVmError ?? kaliVmStatus?.message) && (
                        <div style={{ color: "var(--danger)", fontSize: 11.5, marginTop: 6 }}>{kaliVmError ?? kaliVmStatus?.message}</div>
                      )}
                    </>
                  );
                }
                if (state === "running") {
                  if (kaliVmStatus?.sshReady === false) {
                    return (
                      <>
                        <span className="bo-badge">SSH not ready</span>
                        {kaliVmStatus.ip && <div style={{ color: "var(--text-2)", fontSize: 11.5, marginTop: 6 }}>IP: {kaliVmStatus.ip}</div>}
                      </>
                    );
                  }
                  return (
                    <>
                      <span className="bo-badge bo-badge-ok">Running</span>
                      {kaliVmStatus?.ip && <div style={{ color: "var(--text-2)", fontSize: 11.5, marginTop: 6 }}>IP: {kaliVmStatus.ip}</div>}
                    </>
                  );
                }
                return <span className="bo-badge">Stopped</span>;
              })()}
            </div>
            {kaliVmStatus?.state === "running" ? (
              <button onClick={stopKaliVm} className="bo-btn" style={{ fontSize: 11.5 }}>
                Stop VM
              </button>
            ) : (
              <button onClick={startKaliVm} disabled={kaliVmStarting} className="bo-btn bo-btn-primary" style={{ fontSize: 11.5 }}>
                {kaliVmStarting ? "Starting…" : "Start VM"}
              </button>
            )}
          </div>
        )}
      </div>
      </>
      )}

      {tab === "model" && (
      <>
      {provider && (
        <div className="bo-section">
          <span className="bo-label">Model backend</span>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <label style={{ fontSize: 12, color: "var(--text-1)" }}>
              Backend
              <select
                className="bo-input"
                value={provider.kind}
                onChange={(e) => {
                  const opt = BACKEND_OPTIONS.find((o) => o.kind === e.target.value)!;
                  save({ ...provider, kind: opt.kind, label: opt.label, baseUrl: opt.defaultUrl });
                }}
                style={{ marginTop: 4, fontSize: 13 }}
              >
                {BACKEND_OPTIONS.map((o) => (
                  <option key={o.kind} value={o.kind}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>

            <label style={{ fontSize: 12, color: "var(--text-1)" }}>
              Base URL
              <input className="bo-input" value={provider.baseUrl} onChange={(e) => save({ ...provider, baseUrl: e.target.value })} style={{ marginTop: 4, fontSize: 13 }} />
            </label>

            {provider.kind === "openai-compatible" && (
              <label style={{ fontSize: 12, color: "var(--text-1)" }}>
                API key
                <input
                  className="bo-input"
                  type="password"
                  value={provider.apiKey ?? ""}
                  onChange={(e) => save({ ...provider, apiKey: e.target.value })}
                  style={{ marginTop: 4, fontSize: 13 }}
                />
              </label>
            )}

            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button onClick={refreshModels} className="bo-btn">
                Check / list models
              </button>
              {models.length > 0 && (
                <select
                  className="bo-input"
                  value={provider.selectedModel ?? ""}
                  onChange={(e) => save({ ...provider, selectedModel: e.target.value })}
                  style={{ flex: 1, fontSize: 13 }}
                >
                  <option value="">Select a model…</option>
                  {models.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {status && <div style={{ fontSize: 12, color: "var(--text-2)" }}>{status}</div>}
          </div>
        </div>
      )}

      {embedding && (
        <div className="bo-section">
          <span className="bo-label">RAG embedding model</span>
          <div style={{ color: "var(--text-2)", fontSize: 12, marginBottom: 10 }}>
            Used for semantic (meaning-based) retrieval over the Kali tool knowledge base, combined with keyword
            search. A model is never downloaded automatically — pull one first with{" "}
            <code className="bo-mono">ollama pull {embedding.model}</code> (or pick a different one you already
            have, e.g. <code className="bo-mono">mxbai-embed-large</code>, <code className="bo-mono">all-minilm</code>).
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <label style={{ fontSize: 12, color: "var(--text-1)" }}>
              Ollama base URL
              <input className="bo-input" value={embedding.baseUrl} onChange={(e) => saveEmbedding({ ...embedding, baseUrl: e.target.value })} style={{ marginTop: 4, fontSize: 13 }} />
            </label>

            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button onClick={refreshEmbeddingModels} className="bo-btn">
                List available models
              </button>
              {embeddingModels.length > 0 ? (
                <select className="bo-input" value={embedding.model} onChange={(e) => saveEmbedding({ ...embedding, model: e.target.value })} style={{ flex: 1, fontSize: 13 }}>
                  {embeddingModels.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              ) : (
                <input className="bo-input" value={embedding.model} onChange={(e) => saveEmbedding({ ...embedding, model: e.target.value })} placeholder="model name" style={{ flex: 1, fontSize: 13 }} />
              )}
            </div>

            <div>
              <button onClick={runBuildIndex} disabled={indexBusy} className="bo-btn bo-btn-primary">
                {indexBusy ? "Building index…" : "Build / update RAG index"}
              </button>
            </div>
            {indexStatus && <div style={{ fontSize: 12, color: "var(--text-2)" }}>{indexStatus}</div>}
          </div>
        </div>
      )}

      {advice && (
        <div className="bo-section">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <span className="bo-label" style={{ marginBottom: 0 }}>
              Hardware-aware model advisor
            </span>
            <button onClick={refreshAdvisor} className="bo-btn" style={{ fontSize: 11.5, padding: "5px 10px" }}>
              Reassess
            </button>
          </div>
          <div style={{ color: "var(--text-2)", fontSize: 12, marginBottom: 12 }}>
            {advice.hardware.gpus.length > 0
              ? advice.hardware.gpus.map((g) => `${g.name}${g.vramGB ? ` (~${g.vramGB}GB VRAM)` : " (VRAM unknown)"}`).join(", ")
              : "No GPU detected"}
            {" · "}
            {advice.hardware.totalRamGB}GB RAM · {advice.hardware.cpuCores} cores
            {advice.hardware.freeDiskGB != null ? ` · ${advice.hardware.freeDiskGB}GB free disk` : ""}
          </div>

          {(["chat", "embedding"] as const).map((kind) => {
            const pick = advice[kind];
            return (
              <div key={kind} className="bo-card" style={{ marginBottom: 8 }}>
                <div style={{ fontWeight: 600, fontSize: 12, textTransform: "capitalize", color: "var(--text-0)" }}>{kind} model</div>
                <div style={{ color: "var(--text-1)", fontSize: 12.5, margin: "4px 0" }}>
                  Recommended: <strong className="bo-mono" style={{ color: "var(--text-0)" }}>{pick.recommendedTag}</strong>{" "}
                  {pick.alreadyInstalled ? (
                    <span style={{ color: "var(--text-2)", fontSize: 11 }}>(already installed)</span>
                  ) : (
                    <span style={{ color: "var(--text-2)", fontSize: 11 }}>(~{pick.needsDownloadGB}GB download)</span>
                  )}
                </div>
                <div style={{ color: "var(--text-2)", fontSize: 12, marginBottom: 8 }}>{pick.reasoning}</div>
                {!pick.alreadyInstalled && (
                  <button onClick={() => pullModel(pick.recommendedTag)} disabled={pullBusy === pick.recommendedTag} className="bo-btn" style={{ fontSize: 11.5 }}>
                    {pullBusy === pick.recommendedTag ? "Pulling…" : `Pull "${pick.recommendedTag}" via Ollama`}
                  </button>
                )}
                {pullStatus[pick.recommendedTag] && <div style={{ fontSize: 11, color: "var(--text-2)", marginTop: 6 }}>{pullStatus[pick.recommendedTag]}</div>}
              </div>
            );
          })}
        </div>
      )}
      </>
      )}

      {tab === "system" && (
      <div className="bo-section" style={{ marginBottom: 0 }}>
        <span className="bo-label">System info</span>
        {info ? (
          <pre className="bo-mono" style={{ margin: 0, whiteSpace: "pre-wrap", color: "var(--text-1)" }}>
            {JSON.stringify(info, null, 2)}
          </pre>
        ) : infoError ? (
          <span style={{ color: "var(--danger)", fontSize: 12.5 }}>Couldn't load system info: {infoError}</span>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <span className="bo-skeleton" />
            <span className="bo-skeleton" style={{ maxWidth: 200 }} />
            <span className="bo-skeleton" style={{ maxWidth: 120 }} />
          </div>
        )}
      </div>
      )}
    </div>
  );
}
