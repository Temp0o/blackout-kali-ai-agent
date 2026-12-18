import { useEffect, useState } from "react";
import type { SystemInfo, ModelProviderConfig, ModelBackendKind, EmbeddingConfig, IndexBuildResultDTO, AdvisorResultDTO } from "../../../shared/ipc";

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
      })
      .catch(() => {});
    refreshAdvisor();
  }, []);

  async function toggleRequireApproval(next: boolean) {
    setRequireApprovalState(next);
    await window.blackout?.setRequireApproval(next);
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
    </div>
  );
}
