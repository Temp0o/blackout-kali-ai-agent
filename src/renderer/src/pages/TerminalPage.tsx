import { useEffect, useRef, useState } from "react";
import type { Target } from "../../../shared/types";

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
 * commands) — swapping in a real PTY (e.g. via ssh2's shell() channel, or
 * node-pty for the local case) is the next increment on this page; it needs
 * a native build toolchain this environment doesn't have, so it wasn't
 * attempted here.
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
      setHistory((h) => [
        ...h,
        { command, output: [result.stdout, result.stderr].filter(Boolean).join("\n").trim(), exitCode: result.exitCode },
      ]);
    } catch (err) {
      setHistory((h) => [...h, { command, output: err instanceof Error ? err.message : String(err), exitCode: null }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ padding: 24, display: "flex", flexDirection: "column", height: "100%" }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
        <h2 style={{ margin: "0 0 4px" }}>Terminal</h2>
        <label style={{ fontSize: 12, color: "var(--text-1)" }}>
          Target:{" "}
          <select
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            style={{
              background: "var(--bg-2)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius)",
              color: "var(--text-0)",
              fontSize: 12,
              padding: "4px 8px",
            }}
          >
            <option value="">Local host</option>
            {targets.map((t) => (
              <option key={t.id} value={t.id} disabled={!t.ssh}>
                {t.name}
                {!t.ssh ? " (no SSH set)" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p style={{ color: "var(--text-1)", margin: "0 0 16px" }}>
        Runs each command directly on the selected target's execution backend — one command at a
        time (no persistent shell state yet; see the note in source).
      </p>

      <div
        style={{
          flex: 1,
          border: "1px solid var(--border)",
          borderRadius: "var(--radius)",
          background: "#0e0e10",
          padding: 14,
          overflowY: "auto",
          fontFamily: "var(--mono)",
          fontSize: 12.5,
        }}
      >
        {history.map((h, i) => (
          <div key={i} style={{ marginBottom: 10 }}>
            <div style={{ color: "var(--accent)" }}>$ {h.command}</div>
            <div style={{ color: h.exitCode === 0 ? "var(--text-1)" : "var(--danger)", whiteSpace: "pre-wrap" }}>
              {h.output || "(no output)"}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <span style={{ alignSelf: "center", color: "var(--accent)", fontFamily: "var(--mono)" }}>$</span>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && run()}
          placeholder="nmap -sV 10.0.0.5"
          style={{
            flex: 1,
            padding: "9px 12px",
            background: "var(--bg-2)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            color: "var(--text-0)",
            fontFamily: "var(--mono)",
            fontSize: 13,
          }}
        />
        <button
          onClick={run}
          disabled={busy}
          style={{
            padding: "0 16px",
            background: "var(--accent)",
            border: "none",
            borderRadius: "var(--radius)",
            color: "#fff",
            fontSize: 13.5,
            cursor: busy ? "default" : "pointer",
            opacity: busy ? 0.6 : 1,
          }}
        >
          Run
        </button>
      </div>
    </div>
  );
}
