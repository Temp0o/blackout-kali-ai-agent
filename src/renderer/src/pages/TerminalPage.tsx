import { useEffect, useRef, useState } from "react";
import type { Target } from "../../../shared/types";
import { IconPlay } from "../components/icons";

interface HistoryEntry {
  command: string;
  output: string;
  exitCode: number | null;
}

/**
 * Native terminal access (§5): runs commands through the same execution
 * backend the agent uses (local, or SSH to a selected target), so the user
 * can take over or poke around directly. This is a request/response command
 * runner today, not a true interactive PTY/shell session (persistent state
 * like `cd` or an interactive `msfconsole` prompt doesn't carry between
 * commands) — see docs/research/COMPETITIVE_ANALYSIS.md for the node-pty
 * plan to replace this with a real PTY session.
 */
export function TerminalPage() {
  const [targets, setTargets] = useState<Target[]>([]);
  const [targetId, setTargetId] = useState("");
  const [input, setInput] = useState("");
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.blackout?.listTargets().then(setTargets).catch(() => setTargets([]));
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [history]);

  async function run() {
    const command = input.trim();
    if (!command || busy) return;
    setInput("");
    setBusy(true);
    try {
      const result = await window.blackout.runRawCommand(command, targetId || undefined);
      setHistory((h) => [...h, { command, output: [result.stdout, result.stderr].filter(Boolean).join("\n").trim(), exitCode: result.exitCode }]);
    } catch (err) {
      setHistory((h) => [...h, { command, output: err instanceof Error ? err.message : String(err), exitCode: null }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ padding: "var(--space-5) var(--space-6)", display: "flex", flexDirection: "column", height: "100%" }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, marginBottom: 14 }}>
        <div>
          <h2 className="bo-page-title">Terminal</h2>
          <p className="bo-page-subtitle" style={{ maxWidth: 520 }}>
            Runs each command on the selected target's execution backend, one at a time — no
            persistent shell state yet (a real PTY session is a planned follow-up).
          </p>
        </div>
        <label style={{ fontSize: 12, color: "var(--text-1)", display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }} title="Where these commands actually run">
          Run on
          <select value={targetId} onChange={(e) => setTargetId(e.target.value)} className="bo-input" style={{ fontSize: 12, padding: "5px 8px", width: "auto" }}>
            <option value="">This machine (local)</option>
            {targets.map((t) => (
              <option key={t.id} value={t.id} disabled={!t.ssh}>
                {t.name} (SSH)
                {!t.ssh ? " — no SSH set" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div
        style={{
          flex: 1,
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-1)",
          background: "var(--bg-0)",
          padding: "var(--space-4)",
          overflowY: "auto",
          fontFamily: "var(--mono)",
          fontSize: 12.5,
          display: history.length === 0 ? "flex" : "block",
          alignItems: history.length === 0 ? "center" : undefined,
          justifyContent: history.length === 0 ? "center" : undefined,
        }}
      >
        {history.length === 0 && (
          <div style={{ textAlign: "center", color: "var(--text-3)" }}>
            No commands run yet.
            <br />
            <span style={{ color: "var(--accent)" }}>
              $<span className="bo-cursor-blink">_</span>
            </span>
          </div>
        )}
        {history.map((h, i) => (
          <div key={i} style={{ marginBottom: 12 }}>
            <div style={{ color: "var(--accent)" }}>$ {h.command}</div>
            <div style={{ color: h.exitCode === 0 ? "var(--text-1)" : "var(--danger)", whiteSpace: "pre-wrap" }}>{h.output || "(no output)"}</div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <span style={{ alignSelf: "center", color: "var(--accent)", fontFamily: "var(--mono)", fontSize: 13 }}>$</span>
        <input
          className="bo-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && run()}
          placeholder="nmap -sV 10.0.0.5"
          style={{ fontFamily: "var(--mono)", fontSize: 13 }}
        />
        <button onClick={run} disabled={busy} className="bo-btn bo-btn-primary" style={{ padding: "0 18px" }}>
          <IconPlay size={13} />
          Run
        </button>
      </div>
    </div>
  );
}
