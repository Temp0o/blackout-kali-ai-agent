import { useEffect, useState } from "react";
import type { Finding, FindingStatus, Target } from "../../../shared/types";
import { IconX } from "../components/icons";

const STATUS_LABEL: Record<FindingStatus, string> = {
  open: "Open",
  fixed: "Fixed",
  "cannot-confirm": "Cannot confirm",
};

const SEVERITY_TONE: Record<NonNullable<Finding["severity"]>, string> = {
  info: "var(--text-2)",
  low: "var(--text-1)",
  medium: "var(--warn, #c9a227)",
  high: "var(--danger)",
  critical: "var(--danger)",
};

export function FindingsPage() {
  const [findings, setFindings] = useState<Finding[]>([]);
  const [targets, setTargets] = useState<Target[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  function refresh() {
    window.blackout?.listFindings().then(setFindings).catch(() => setFindings([]));
    window.blackout?.listTargets().then(setTargets).catch(() => setTargets([]));
  }

  useEffect(refresh, []);

  function toggleExpanded(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function setStatus(f: Finding, status: FindingStatus) {
    await window.blackout.upsertFinding({ id: f.id, targetId: f.targetId, title: f.title, detail: f.detail, severity: f.severity, status });
    refresh();
  }

  async function remove(id: string) {
    await window.blackout.deleteFinding(id);
    refresh();
  }

  function targetName(id: string): string {
    return targets.find((t) => t.id === id)?.name ?? "(target removed)";
  }

  const byTarget = new Map<string, Finding[]>();
  for (const f of findings) {
    const list = byTarget.get(f.targetId) ?? [];
    list.push(f);
    byTarget.set(f.targetId, list);
  }

  return (
    <div className="bo-page">
      <div className="bo-page-header">
        <h2 className="bo-page-title">Findings</h2>
        <p className="bo-page-subtitle" style={{ maxWidth: 560 }}>
          What the agent has actually found, kept as a real record instead of living only in a chat
          transcript. Save one from a conversation's final answer, then track whether it's still open.
        </p>
      </div>

      {findings.length === 0 ? (
        <div className="bo-empty">
          No findings saved yet — in a chat conversation, use "Save as finding" on a final answer worth
          keeping.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {[...byTarget.entries()].map(([targetId, list]) => (
            <div key={targetId}>
              <div style={{ fontSize: 11.5, fontWeight: 600, color: "var(--text-2)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 8 }}>
                {targetName(targetId)}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {list.map((f) => (
                  <div key={f.id} className="bo-section" style={{ marginBottom: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                      <div style={{ flex: 1, cursor: "pointer" }} onClick={() => toggleExpanded(f.id)}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                          <span style={{ fontWeight: 600, fontSize: 13.5 }}>{f.title}</span>
                          {f.severity && (
                            <span className="bo-badge" style={{ color: SEVERITY_TONE[f.severity] }}>
                              {f.severity}
                            </span>
                          )}
                          <span className={f.status === "open" ? "bo-badge" : "bo-badge bo-badge-ok"}>{STATUS_LABEL[f.status]}</span>
                        </div>
                        <div style={{ color: "var(--text-2)", fontSize: 11, marginTop: 4 }}>
                          {new Date(f.createdAt).toLocaleString()}
                        </div>
                        {expanded.has(f.id) && (
                          <div className="bo-mono" style={{ color: "var(--text-1)", fontSize: 12, marginTop: 10, whiteSpace: "pre-wrap" }}>
                            {f.detail}
                          </div>
                        )}
                      </div>
                      <div style={{ display: "flex", gap: 6, flexShrink: 0, alignItems: "center" }}>
                        <select
                          className="bo-input"
                          style={{ fontSize: 11.5, padding: "4px 8px" }}
                          value={f.status}
                          onChange={(e) => setStatus(f, e.target.value as FindingStatus)}
                        >
                          <option value="open">Open</option>
                          <option value="fixed">Fixed</option>
                          <option value="cannot-confirm">Cannot confirm</option>
                        </select>
                        <button onClick={() => remove(f.id)} className="bo-btn bo-btn-ghost" style={{ fontSize: 12, color: "var(--danger)" }}>
                          <IconX size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
