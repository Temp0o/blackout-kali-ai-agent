import { useEffect, useState } from "react";
import type { AgentStepEvent } from "../../../shared/types";

/** Live, expandable trace of what the agent is doing (§9), fed by real agent-loop events. */
export function AgentActivityPanel() {
  const [expanded, setExpanded] = useState(true);
  const [steps, setSteps] = useState<AgentStepEvent[]>([]);

  useEffect(() => {
    return window.blackout?.onAgentStep((event) => {
      setSteps((prev) => [...prev.slice(-49), event]);
    });
  }, []);

  const iconFor = (kind: AgentStepEvent["kind"]) =>
    ({
      thinking: "💭",
      "tool-call": "⚙",
      "tool-result": "✓",
      question: "❓",
      final: "✅",
      error: "⚠",
      "approval-request": "🛑",
    })[kind];

  function respond(requestId: string, approved: boolean) {
    window.blackout?.respondToApproval(requestId, approved);
    setSteps((prev) =>
      prev.map((s) => (s.requestId === requestId ? { ...s, kind: "tool-call", summary: `${approved ? "Approved" : "Denied"}: ${s.summary}` } : s)),
    );
  }

  return (
    <aside
      style={{
        width: expanded ? 300 : 44,
        borderLeft: "1px solid var(--border)",
        background: "var(--bg-1)",
        transition: "width 150ms ease",
        flexShrink: 0,
        overflow: "hidden",
      }}
    >
      <button
        onClick={() => setExpanded((e) => !e)}
        style={{
          width: "100%",
          padding: "10px 12px",
          background: "transparent",
          border: "none",
          borderBottom: "1px solid var(--border)",
          color: "var(--text-1)",
          cursor: "pointer",
          textAlign: "left",
          fontSize: 12.5,
          fontWeight: 600,
          letterSpacing: 0.4,
          whiteSpace: "nowrap",
        }}
      >
        {expanded ? "▾ AGENT ACTIVITY" : "▸"}
      </button>
      {expanded && (
        <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8, overflowY: "auto", maxHeight: "calc(100% - 40px)" }}>
          {steps.length === 0 && (
            <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>No agent activity yet.</div>
          )}
          {steps.map((s, i) => (
            <div
              key={i}
              style={{
                fontSize: 12.5,
                color: s.kind === "error" ? "var(--danger)" : "var(--text-1)",
                padding: "8px 10px",
                background: "var(--bg-2)",
                borderRadius: "var(--radius)",
              }}
            >
              <span style={{ marginRight: 6 }}>{iconFor(s.kind)}</span>
              {s.summary}
              {s.kind === "approval-request" && s.requestId && (
                <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                  <button
                    onClick={() => respond(s.requestId!, true)}
                    style={{ flex: 1, padding: "5px 0", borderRadius: 6, border: "none", background: "var(--accent, #3b82f6)", color: "#fff", cursor: "pointer", fontSize: 12 }}
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => respond(s.requestId!, false)}
                    style={{ flex: 1, padding: "5px 0", borderRadius: 6, border: "1px solid var(--border)", background: "transparent", color: "var(--text-1)", cursor: "pointer", fontSize: 12 }}
                  >
                    Deny
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
