import { useState } from "react";

/**
 * Live, expandable trace of what the agent is doing (§9). Wired to real
 * agent-loop events in the "Agent core" build phase (§11 phase 3); for now
 * this renders static placeholder steps so the UI shell is complete.
 */
export function AgentActivityPanel() {
  const [expanded, setExpanded] = useState(true);

  const steps = [
    { kind: "thinking" as const, summary: "Agent activity will appear here once a run starts." },
  ];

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
        <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          {steps.map((s, i) => (
            <div
              key={i}
              style={{
                fontSize: 12.5,
                color: "var(--text-1)",
                padding: "8px 10px",
                background: "var(--bg-2)",
                borderRadius: "var(--radius)",
              }}
            >
              {s.summary}
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
