import { useEffect, useState } from "react";
import type { SystemInfo, ModelProviderConfig, ModelBackendKind, EmbeddingConfig, IndexBuildResultDTO } from "../../../shared/ipc";
import type { ModelRecommendation } from "../../../main/modelAdvisor";

const BACKEND_OPTIONS: { kind: ModelBackendKind; label: string; defaultUrl: string }[] = [
  { kind: "ollama", label: "Ollama (local)", defaultUrl: "http://127.0.0.1:11434" },
  { kind: "llamacpp", label: "llama.cpp server (local)", defaultUrl: "http://127.0.0.1:8080" },
  { kind: "lmstudio", label: "LM Studio (local)", defaultUrl: "http://127.0.0.1:1234" },
  { kind: "openai-compatible", label: "Remote API (OpenAI-compatible)", defaultUrl: "https://api.openai.com" },
];

export function SettingsPage() {
  const [info, setInfo] = useState<SystemInfo | null>(null);
  const [provider, setProvider] = useState<ModelProviderConfig | null>(null);
  const [models, setModels] = useState<string[]>([]);
  const [status, setStatus] = useState<string>("");
  const [advice, setAdvice] = useState<ModelRecommendation | null>(null);
  const [embedding, setEmbedding] = useState<EmbeddingConfig | null>(null);
  const [embeddingModels, setEmbeddingModels] = useState<string[]>([]);
  const [indexStatus, setIndexStatus] = useState<string>("");
  const [indexBusy, setIndexBusy] = useState(false);

  useEffect(() => {
    window.blackout?.getSystemInfo().then(setInfo).catch(() => setInfo(null));
    window.blackout
      ?.getSettings()
      .then((s) => {
        setProvider(s.provider);
        setEmbedding(s.embedding);
      })
      .catch(() => {});
    window.blackout?.recommendModel().then(setAdvice).catch(() => setAdvice(null));
  }, []);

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
    <div style={{ padding: 24, maxWidth: 560 }}>
      <h2 style={{ margin: "0 0 4px" }}>Settings</h2>
      <p style={{ color: "var(--text-1)", marginBottom: 20 }}>
        Pick a model backend and switch models any time (§3) — no restart required.
      </p>

      {provider && (
        <div
          style={{
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            background: "var(--bg-1)",
            padding: 16,
            marginBottom: 16,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <label style={{ fontSize: 12.5, color: "var(--text-1)" }}>
            Backend
            <select
              value={provider.kind}
              onChange={(e) => {
                const opt = BACKEND_OPTIONS.find((o) => o.kind === e.target.value)!;
                save({ ...provider, kind: opt.kind, label: opt.label, baseUrl: opt.defaultUrl });
              }}
              style={selectStyle}
            >
              {BACKEND_OPTIONS.map((o) => (
                <option key={o.kind} value={o.kind}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>

          <label style={{ fontSize: 12.5, color: "var(--text-1)" }}>
            Base URL
            <input
              value={provider.baseUrl}
              onChange={(e) => save({ ...provider, baseUrl: e.target.value })}
              style={inputStyle}
            />
          </label>

          {provider.kind === "openai-compatible" && (
            <label style={{ fontSize: 12.5, color: "var(--text-1)" }}>
              API key
              <input
                type="password"
                value={provider.apiKey ?? ""}
                onChange={(e) => save({ ...provider, apiKey: e.target.value })}
                style={inputStyle}
              />
            </label>
          )}

          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button onClick={refreshModels} style={buttonStyle}>
              Check / list models
            </button>
            {models.length > 0 && (
              <select
                value={provider.selectedModel ?? ""}
                onChange={(e) => save({ ...provider, selectedModel: e.target.value })}
                style={{ ...selectStyle, flex: 1 }}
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
      )}

      {embedding && (
        <div
          style={{
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            background: "var(--bg-1)",
            padding: 16,
            marginBottom: 16,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div style={{ fontWeight: 600 }}>RAG embedding model (§6)</div>
          <div style={{ fontSize: 12, color: "var(--text-2)" }}>
            Used for semantic (meaning-based) retrieval over the Kali tool knowledge base, combined
            with keyword search. A model is never downloaded automatically — pull one first with{" "}
            <code style={{ fontFamily: "var(--mono)" }}>ollama pull {embedding.model}</code> (or pick
            a different one you already have, e.g. <code>mxbai-embed-large</code>, <code>all-minilm</code>).
          </div>

          <label style={{ fontSize: 12.5, color: "var(--text-1)" }}>
            Ollama base URL
            <input
              value={embedding.baseUrl}
              onChange={(e) => saveEmbedding({ ...embedding, baseUrl: e.target.value })}
              style={inputStyle}
            />
          </label>

          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button onClick={refreshEmbeddingModels} style={buttonStyle}>
              List available models
            </button>
            {embeddingModels.length > 0 ? (
              <select
                value={embedding.model}
                onChange={(e) => saveEmbedding({ ...embedding, model: e.target.value })}
                style={{ ...selectStyle, flex: 1 }}
              >
                {embeddingModels.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            ) : (
              <input
                value={embedding.model}
                onChange={(e) => saveEmbedding({ ...embedding, model: e.target.value })}
                placeholder="model name"
                style={{ ...inputStyle, flex: 1 }}
              />
            )}
          </div>

          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <button onClick={runBuildIndex} disabled={indexBusy} style={buttonStyle}>
              {indexBusy ? "Building index…" : "Build / update RAG index"}
            </button>
          </div>
          {indexStatus && <div style={{ fontSize: 12, color: "var(--text-2)" }}>{indexStatus}</div>}
        </div>
      )}

      {advice && (
        <div
          style={{
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            background: "var(--bg-1)",
            padding: 16,
            marginBottom: 16,
            fontSize: 13,
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: 4 }}>Hardware-based model recommendation</div>
          <div style={{ color: "var(--text-1)" }}>
            Tier: <strong>{advice.tier}</strong>
          </div>
          <div style={{ color: "var(--text-2)", fontSize: 12, margin: "4px 0 8px" }}>{advice.reasoning}</div>
          <div style={{ fontSize: 12 }}>Suggested: {advice.suggestedModels.join(", ")}</div>
        </div>
      )}

      <div
        style={{
          border: "1px solid var(--border)",
          borderRadius: "var(--radius)",
          background: "var(--bg-1)",
          padding: 16,
          fontSize: 13,
          fontFamily: "var(--mono)",
        }}
      >
        {info ? (
          <pre style={{ margin: 0, whiteSpace: "pre-wrap" }}>{JSON.stringify(info, null, 2)}</pre>
        ) : (
          <span style={{ color: "var(--text-2)" }}>Loading system info…</span>
        )}
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  marginTop: 4,
  padding: "7px 9px",
  background: "var(--bg-2)",
  border: "1px solid var(--border)",
  borderRadius: "var(--radius)",
  color: "var(--text-0)",
  fontSize: 13,
};

const selectStyle: React.CSSProperties = { ...inputStyle };

const buttonStyle: React.CSSProperties = {
  padding: "7px 12px",
  background: "var(--bg-3)",
  border: "1px solid var(--border)",
  borderRadius: "var(--radius)",
  color: "var(--text-0)",
  fontSize: 12.5,
  cursor: "pointer",
};
