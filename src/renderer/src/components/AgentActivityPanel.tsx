import { useEffect, useState } from "react";
import type { AgentStepEvent } from "../../../shared/types";
import { IconActivity, IconAlert, IconCheck, IconChevronLeft, IconChevronRight, IconInfo, IconPlay } from "./icons";

/** Live, expandable trace of what the agent is doing, fed by real agent-loop events. */
export function AgentActivityPanel() {
  const [expanded, setExpanded] = useState(true);
  const [steps, setSteps] = useState<AgentStepEvent[]>([]);

  useEffect(() => {
    return window.blackout?.onAgentStep((event) => {
      setSteps((prev) => [...prev.slice(-49), event]);
    });
  }, []);

  const iconFor = (kind: AgentStepEvent["kind"]) => {
    switch (kind) {
      case "thinking":
        return <IconActivity size={13} />;
      case "tool-call":
        return <IconPlay size={13} />;
      case "tool-result":
        return <IconCheck size={13} />;
      case "question":
        return <IconInfo size={13} />;
      case "final":
        return <IconCheck size={13} />;
      case "approval-request":
        return <IconAlert size={13} />;
      case "error":
        return <IconAlert size={13} />;
    }
  };

  const colorFor = (kind: AgentStepEvent["kind"]) => {
    if (kind === "error") return "var(--danger)";
    if (kind === "approval-request") return "var(--warn)";
    if (kind === "final") return "var(--ok)";
    return "var(--text-1)";
  };

  function respond(requestId: string, approved: boolean) {
    window.blackout?.respondToApproval(requestId, approved);
    setSteps((prev) =>
      prev.map((s) => (s.requestId === requestId ? { ...s, kind: "tool-call", summary: `${approved ? "Approved" : "Denied"}: ${s.summary}` } : s)),
    );
  }

  return (
    <aside
      style={{
        width: expanded ? 300 : 40,
        borderLeft: "1px solid var(--border)",
        background: "var(--bg-1)",
        transition: "width 160ms var(--ease)",
        flexShrink: 0,
        overflow: "hidden",
      }}
    >
      <button
        onClick={() => setExpanded((e) => !e)}
        style={{
          width: "100%",
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "10px 12px",
          background: "transparent",
          border: "none",
          borderBottom: "1px solid var(--border)",
          color: "var(--text-1)",
          cursor: "pointer",
          textAlign: "left",
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: 0.06,
          textTransform: "uppercase",
          whiteSpace: "nowrap",
        }}
      >
        {expanded ? <IconChevronRight size={13} /> : <IconChevronLeft size={13} />}
        {expanded && "Agent activity"}
      </button>
      {expanded && (
        <div style={{ padding: "var(--space-3)", display: "flex", flexDirection: "column", gap: 8, overflowY: "auto", maxHeight: "calc(100% - 42px)" }}>
          {steps.length === 0 && <div className="bo-empty">No agent activity yet.</div>}
          {steps.map((s, i) => (
            <div key={i} className="bo-card" style={{ fontSize: 12, color: colorFor(s.kind), padding: "8px 10px" }}>
              <div style={{ display: "flex", gap: 7, alignItems: "flex-start" }}>
                <span style={{ marginTop: 1, flexShrink: 0 }}>{iconFor(s.kind)}</span>
                <span style={{ color: s.kind === "error" || s.kind === "approval-request" ? colorFor(s.kind) : "var(--text-0)" }}>{s.summary}</span>
              </div>
              {s.kind === "approval-request" && s.requestId && (
                <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                  <button onClick={() => respond(s.requestId!, true)} className="bo-btn bo-btn-primary" style={{ flex: 1, padding: "5px 0", fontSize: 11.5 }}>
                    Approve
                  </button>
                  <button onClick={() => respond(s.requestId!, false)} className="bo-btn" style={{ flex: 1, padding: "5px 0", fontSize: 11.5 }}>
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
