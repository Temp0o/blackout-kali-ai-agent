import { useEffect, useMemo, useState } from "react";
import type { ToolRecord } from "../../../shared/types";
import type { ToolInstallStatus } from "../../../main/kaliTools";

export function ToolsPage() {
  const [tools, setTools] = useState<ToolRecord[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<ToolRecord | null>(null);
  const [scan, setScan] = useState<ToolInstallStatus[] | null>(null);
  const [scanStatus, setScanStatus] = useState("");

  useEffect(() => {
    window.blackout?.ragSearch("").then(setTools).catch(() => setTools([]));
  }, []);

  async function runScan() {
    setScanStatus("Scanning installed tools on the configured target…");
    try {
      const result = await window.blackout.scanTools();
      setScan(result);
      const missing = result.filter((r) => !r.installed).length;
      setScanStatus(missing ? `${missing} tool(s) missing.` : "All known tools are installed.");
    } catch (err) {
      setScanStatus(`Scan failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  async function installMissing() {
    if (!scan) return;
    const missing = scan.filter((r) => !r.installed).map((r) => r.name);
    if (missing.length === 0) return;
    setScanStatus(`Installing ${missing.length} tool(s)…`);
    try {
      await window.blackout.installTools(missing);
      setScanStatus("Install finished — re-scanning…");
      await runScan();
    } catch (err) {
      setScanStatus(`Install failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const byCategory = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? tools.filter(
          (t) =>
            t.name.toLowerCase().includes(q) ||
            t.summary.toLowerCase().includes(q) ||
            t.category.toLowerCase().includes(q),
        )
      : tools;
    const map = new Map<string, ToolRecord[]>();
    for (const t of filtered) {
      if (!map.has(t.category)) map.set(t.category, []);
      map.get(t.category)!.push(t);
    }
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [tools, query]);

  if (selected) {
    return (
      <div style={{ padding: 24, maxWidth: 760 }}>
        <button onClick={() => setSelected(null)} style={backButtonStyle}>
          ← Back to Tools
        </button>
        <h2 style={{ margin: "12px 0 2px" }}>{selected.name}</h2>
        <div style={{ color: "var(--text-2)", fontSize: 12.5, marginBottom: 8 }}>{selected.category}</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
          {selected.confidence && (
            <span style={badgeStyle(selected.confidence === "verified")}>
              {selected.confidence === "verified" ? "verified" : "unverified"}
            </span>
          )}
          {selected.version && <span style={badgeStyle(false)}>v{selected.version}</span>}
          {selected.lastVerified && <span style={badgeStyle(false)}>checked {selected.lastVerified}</span>}
          {selected.installation?.preinstalledOnKali && <span style={badgeStyle(true)}>default install</span>}
          {selected.interfaceType && selected.interfaceType !== "cli" && (
            <span style={badgeStyle(false)}>{interfaceTypeLabel(selected.interfaceType)}</span>
          )}
        </div>
        <p style={{ color: "var(--text-1)" }}>{selected.summary}</p>

        {selected.interfaceType && selected.interfaceType !== "cli" && (
          <div
            style={{
              fontSize: 12.5,
              color: "var(--text-2)",
              background: "var(--surface-2)",
              borderRadius: 6,
              padding: "8px 10px",
              margin: "4px 0 12px",
            }}
          >
            {selected.interfaceType === "gui-with-cli-alternative" && selected.cliAlternative && (
              <>On a headless Kali backend, use <strong>{selected.cliAlternative}</strong> instead. </>
            )}
            {selected.headlessNotes}
          </div>
        )}

        {selected.prerequisites && (
          <>
            <h4 style={{ margin: "16px 0 6px" }}>Prerequisites</h4>
            <p style={{ color: "var(--text-1)", fontSize: 13, margin: 0 }}>{selected.prerequisites}</p>
          </>
        )}

        {selected.installation?.command && (
          <>
            <h4 style={{ margin: "16px 0 6px" }}>Install</h4>
            <code style={{ fontFamily: "var(--mono)", fontSize: 13 }}>{selected.installation.command}</code>
          </>
        )}

        <h4 style={{ margin: "16px 0 6px" }}>Common use cases</h4>
        <ul style={{ margin: 0, paddingLeft: 18, color: "var(--text-1)" }}>
          {selected.useCases.map((u, i) => (
            <li key={i}>{u}</li>
          ))}
        </ul>

        <h4 style={{ margin: "16px 0 6px" }}>Commands</h4>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {selected.commands.map((c, i) => (
            <div key={i} style={cardStyle}>
              <code style={{ fontFamily: "var(--mono)", fontSize: 13 }}>{c.cmd}</code>
              <div style={{ color: "var(--text-1)", fontSize: 13, margin: "6px 0" }}>{c.explanation}</div>
              <code style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--text-2)" }}>
                {c.example}
              </code>
            </div>
          ))}
        </div>

        {selected.expectedOutput && (
          <>
            <h4 style={{ margin: "16px 0 6px" }}>Expected output</h4>
            <p style={{ color: "var(--text-1)", fontSize: 13, margin: 0 }}>{selected.expectedOutput}</p>
          </>
        )}

        {selected.troubleshooting && selected.troubleshooting.length > 0 && (
          <>
            <h4 style={{ margin: "16px 0 6px" }}>Troubleshooting</h4>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {selected.troubleshooting.map((t, i) => (
                <div key={i} style={{ fontSize: 13, color: "var(--text-1)" }}>
                  <strong>{t.issue}</strong> — {t.fix}
                </div>
              ))}
            </div>
          </>
        )}

        {selected.related.length > 0 && (
          <>
            <h4 style={{ margin: "16px 0 6px" }}>Related tools</h4>
            <div style={{ color: "var(--text-1)", fontSize: 13 }}>{selected.related.join(", ")}</div>
          </>
        )}

        {selected.sourceUrls && selected.sourceUrls.length > 0 && (
          <>
            <h4 style={{ margin: "16px 0 6px" }}>Sources</h4>
            <div style={{ display: "flex", flexDirection: "column", gap: 2, fontSize: 12 }}>
              {selected.sourceUrls.map((u, i) => (
                <a key={i} href={u} style={{ color: "var(--text-2)" }} target="_blank" rel="noreferrer">
                  {u}
                </a>
              ))}
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div style={{ padding: 24 }}>
      <h2 style={{ margin: "0 0 4px" }}>Tools</h2>
      <p style={{ color: "var(--text-1)", margin: "0 0 14px" }}>
        {tools.length} tools across {byCategory.length} categories, from the RAG knowledge base (§6/§7).
      </p>

      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 16, flexWrap: "wrap" }}>
        <button onClick={runScan} style={scanButtonStyle}>
          Scan installed tools
        </button>
        {scan && scan.some((r) => !r.installed) && (
          <button onClick={installMissing} style={{ ...scanButtonStyle, background: "var(--accent)", color: "#fff" }}>
            Install missing ({scan.filter((r) => !r.installed).length})
          </button>
        )}
        {scanStatus && <span style={{ fontSize: 12, color: "var(--text-2)" }}>{scanStatus}</span>}
      </div>

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search tools…"
        style={{
          width: "100%",
          maxWidth: 360,
          padding: "8px 12px",
          marginBottom: 20,
          background: "var(--bg-2)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius)",
          color: "var(--text-0)",
          fontSize: 13.5,
        }}
      />

      {byCategory.map(([category, items]) => (
        <section key={category} style={{ marginBottom: 22 }}>
          <h3 style={{ fontSize: 13, textTransform: "uppercase", letterSpacing: 0.5, color: "var(--text-1)", margin: "0 0 8px" }}>
            {category.replace(/-/g, " ")} <span style={{ color: "var(--text-2)" }}>({items.length})</span>
          </h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 10 }}>
            {items.map((t) => {
              const status = scan?.find((s) => s.name === t.name);
              return (
                <button key={t.name} onClick={() => setSelected(t)} style={toolCardStyle}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>{t.name}</div>
                    {status && (
                      <span style={{ fontSize: 10.5, color: status.installed ? "var(--ok)" : "var(--text-2)" }}>
                        {status.installed ? "installed" : "missing"}
                      </span>
                    )}
                  </div>
                  <div style={{ color: "var(--text-2)", fontSize: 12, marginTop: 4, lineHeight: 1.4 }}>
                    {t.summary.length > 90 ? t.summary.slice(0, 90) + "…" : t.summary}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function interfaceTypeLabel(t: NonNullable<ToolRecord["interfaceType"]>): string {
  switch (t) {
    case "gui-with-cli-alternative":
      return "GUI — CLI alternative available";
    case "gui-with-automation-interface":
      return "GUI — headless mode available";
    case "gui-only":
      return "GUI only — needs a display";
    default:
      return t;
  }
}

const cardStyle: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: "var(--radius)",
  background: "var(--bg-1)",
  padding: 12,
};

function badgeStyle(positive: boolean): React.CSSProperties {
  return {
    fontSize: 11,
    padding: "2px 8px",
    borderRadius: 999,
    border: "1px solid var(--border)",
    background: positive ? "var(--bg-3)" : "var(--bg-2)",
    color: "var(--text-1)",
  };
}

const toolCardStyle: React.CSSProperties = {
  textAlign: "left",
  border: "1px solid var(--border)",
  borderRadius: "var(--radius)",
  background: "var(--bg-1)",
  padding: 12,
  cursor: "pointer",
  color: "var(--text-0)",
};

const scanButtonStyle: React.CSSProperties = {
  padding: "7px 12px",
  background: "var(--bg-3)",
  border: "1px solid var(--border)",
  borderRadius: "var(--radius)",
  color: "var(--text-0)",
  fontSize: 12.5,
  cursor: "pointer",
};

const backButtonStyle: React.CSSProperties = {
  background: "transparent",
  border: "none",
  color: "var(--accent)",
  cursor: "pointer",
  fontSize: 13,
  padding: 0,
};
