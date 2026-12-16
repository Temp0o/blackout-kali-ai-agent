import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { ToolRecord } from "../../../shared/types";
import type { ToolInstallStatus } from "../../../main/kaliTools";
import { IconChevronLeft, IconDownload, IconLink, IconRefresh, IconSearch } from "../components/icons";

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
      ? tools.filter((t) => t.name.toLowerCase().includes(q) || t.summary.toLowerCase().includes(q) || t.category.toLowerCase().includes(q))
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
      <div className="bo-page" style={{ maxWidth: 760 }}>
        <button onClick={() => setSelected(null)} className="bo-btn bo-btn-ghost" style={{ padding: "4px 8px 4px 4px", marginBottom: 14, color: "var(--accent)" }}>
          <IconChevronLeft size={14} /> Back to Tools
        </button>
        <h2 className="bo-page-title" style={{ fontSize: 20 }}>
          {selected.name}
        </h2>
        <div style={{ color: "var(--text-2)", fontSize: 12, marginBottom: 10 }}>{selected.category.replace(/-/g, " ")}</div>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
          {selected.confidence && (
            <span className={`bo-badge ${selected.confidence === "verified" ? "bo-badge-ok" : "bo-badge-warn"}`}>{selected.confidence}</span>
          )}
          {selected.version && <span className="bo-badge">v{selected.version}</span>}
          {selected.lastVerified && <span className="bo-badge">checked {selected.lastVerified}</span>}
          {selected.installation?.preinstalledOnKali && <span className="bo-badge bo-badge-accent">default install</span>}
          {selected.interfaceType && selected.interfaceType !== "cli" && (
            <span className="bo-badge bo-badge-warn">{interfaceTypeLabel(selected.interfaceType)}</span>
          )}
        </div>

        <p style={{ color: "var(--text-1)", fontSize: 13, marginTop: 0 }}>{selected.summary}</p>

        {selected.interfaceType && selected.interfaceType !== "cli" && (
          <div className="bo-card" style={{ fontSize: 12.5, color: "var(--text-1)", marginBottom: 16 }}>
            {selected.interfaceType === "gui-with-cli-alternative" && selected.cliAlternative && (
              <>
                On a headless Kali backend, use <strong style={{ color: "var(--text-0)" }}>{selected.cliAlternative}</strong> instead.{" "}
              </>
            )}
            {selected.headlessNotes}
          </div>
        )}

        {selected.prerequisites && (
          <Section title="Prerequisites">
            <p style={{ color: "var(--text-1)", fontSize: 13, margin: 0 }}>{selected.prerequisites}</p>
          </Section>
        )}

        {selected.installation?.command && (
          <Section title="Install">
            <code className="bo-mono">{selected.installation.command}</code>
          </Section>
        )}

        <Section title="Common use cases">
          <ul style={{ margin: 0, paddingLeft: 18, color: "var(--text-1)", fontSize: 13 }}>
            {selected.useCases.map((u, i) => (
              <li key={i} style={{ marginBottom: 2 }}>
                {u}
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Commands">
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {selected.commands.map((c, i) => (
              <div key={i} className="bo-card">
                <code className="bo-mono" style={{ color: "var(--text-0)" }}>
                  {c.cmd}
                </code>
                <div style={{ color: "var(--text-1)", fontSize: 12.5, margin: "6px 0" }}>{c.explanation}</div>
                <code className="bo-mono" style={{ color: "var(--text-2)" }}>
                  {c.example}
                </code>
              </div>
            ))}
          </div>
        </Section>

        {selected.expectedOutput && (
          <Section title="Expected output">
            <p style={{ color: "var(--text-1)", fontSize: 13, margin: 0 }}>{selected.expectedOutput}</p>
          </Section>
        )}

        {selected.troubleshooting && selected.troubleshooting.length > 0 && (
          <Section title="Troubleshooting">
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {selected.troubleshooting.map((t, i) => (
                <div key={i} style={{ fontSize: 13, color: "var(--text-1)" }}>
                  <strong style={{ color: "var(--text-0)" }}>{t.issue}</strong> — {t.fix}
                </div>
              ))}
            </div>
          </Section>
        )}

        {selected.related.length > 0 && (
          <Section title="Related tools">
            <div style={{ color: "var(--text-1)", fontSize: 13 }}>{selected.related.join(", ")}</div>
          </Section>
        )}

        {selected.sourceUrls && selected.sourceUrls.length > 0 && (
          <Section title="Sources">
            <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
              {selected.sourceUrls.map((u, i) => (
                <a key={i} href={u} style={{ color: "var(--text-2)", display: "flex", alignItems: "center", gap: 5 }} target="_blank" rel="noreferrer">
                  <IconLink size={11} /> {u}
                </a>
              ))}
            </div>
          </Section>
        )}
      </div>
    );
  }

  return (
    <div className="bo-page">
      <div className="bo-page-header">
        <h2 className="bo-page-title">Tools</h2>
        <p className="bo-page-subtitle">
          {tools.length} tools across {byCategory.length} categories, from the RAG knowledge base.
        </p>
      </div>

      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 16, flexWrap: "wrap" }}>
        <button onClick={runScan} className="bo-btn">
          <IconRefresh size={13} />
          Scan installed tools
        </button>
        {scan && scan.some((r) => !r.installed) && (
          <button onClick={installMissing} className="bo-btn bo-btn-primary">
            <IconDownload size={13} />
            Install missing ({scan.filter((r) => !r.installed).length})
          </button>
        )}
        {scanStatus && <span style={{ fontSize: 12, color: "var(--text-2)" }}>{scanStatus}</span>}
      </div>

      <div style={{ position: "relative", maxWidth: 360, marginBottom: 22 }}>
        <IconSearch size={14} style={{ position: "absolute", left: 10, top: 9, color: "var(--text-3)" }} />
        <input
          className="bo-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search tools…"
          style={{ paddingLeft: 30, fontSize: 13 }}
        />
      </div>

      {byCategory.map(([category, items]) => (
        <section key={category} style={{ marginBottom: 24 }}>
          <h3 style={{ fontSize: 11.5, textTransform: "uppercase", letterSpacing: 0.06, fontWeight: 700, color: "var(--text-2)", margin: "0 0 10px" }}>
            {category.replace(/-/g, " ")} <span style={{ color: "var(--text-3)", fontWeight: 400 }}>({items.length})</span>
          </h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 8 }}>
            {items.map((t) => {
              const status = scan?.find((s) => s.name === t.name);
              return (
                <button key={t.name} onClick={() => setSelected(t)} className="bo-card" style={{ textAlign: "left", cursor: "pointer", color: "var(--text-0)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 6 }}>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{t.name}</div>
                    {status && <span className={`bo-badge ${status.installed ? "bo-badge-ok" : ""}`}>{status.installed ? "installed" : "missing"}</span>}
                  </div>
                  <div style={{ color: "var(--text-2)", fontSize: 11.5, marginTop: 5, lineHeight: 1.4 }}>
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

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div style={{ marginTop: 18 }}>
      <h4 style={{ fontSize: 11.5, textTransform: "uppercase", letterSpacing: 0.05, fontWeight: 700, color: "var(--text-2)", margin: "0 0 8px" }}>{title}</h4>
      {children}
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
