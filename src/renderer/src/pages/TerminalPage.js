import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
import { IconPlay } from "../components/icons";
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
    const [targets, setTargets] = useState([]);
    const [targetId, setTargetId] = useState("");
    const [input, setInput] = useState("");
    const [history, setHistory] = useState([]);
    const [busy, setBusy] = useState(false);
    const bottomRef = useRef(null);
    useEffect(() => {
        window.blackout?.listTargets().then(setTargets).catch(() => setTargets([]));
    }, []);
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ block: "end" });
    }, [history]);
    async function run() {
        const command = input.trim();
        if (!command || busy)
            return;
        setInput("");
        setBusy(true);
        try {
            const result = await window.blackout.runRawCommand(command, targetId || undefined);
            setHistory((h) => [...h, { command, output: [result.stdout, result.stderr].filter(Boolean).join("\n").trim(), exitCode: result.exitCode }]);
        }
        catch (err) {
            setHistory((h) => [...h, { command, output: err instanceof Error ? err.message : String(err), exitCode: null }]);
        }
        finally {
            setBusy(false);
        }
    }
    return (_jsxs("div", { style: { padding: "var(--space-5) var(--space-6)", display: "flex", flexDirection: "column", height: "100%" }, children: [_jsxs("div", { style: { display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, marginBottom: 14 }, children: [_jsxs("div", { children: [_jsx("h2", { className: "bo-page-title", children: "Terminal" }), _jsx("p", { className: "bo-page-subtitle", style: { maxWidth: 520 }, children: "Runs each command on the selected target's execution backend, one at a time \u2014 no persistent shell state yet (a real PTY session is a planned follow-up)." })] }), _jsxs("label", { style: { fontSize: 12, color: "var(--text-1)", display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }, title: "Where these commands actually run", children: ["Run on", _jsxs("select", { value: targetId, onChange: (e) => setTargetId(e.target.value), className: "bo-input", style: { fontSize: 12, padding: "5px 8px", width: "auto" }, children: [_jsx("option", { value: "", children: "This machine (local)" }), targets.map((t) => (_jsxs("option", { value: t.id, disabled: !t.ssh, children: [t.name, " (SSH)", !t.ssh ? " — no SSH set" : ""] }, t.id)))] })] })] }), _jsxs("div", { style: {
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
                }, children: [history.length === 0 && (_jsxs("div", { style: { textAlign: "center", color: "var(--text-3)" }, children: ["No commands run yet.", _jsx("br", {}), _jsxs("span", { style: { color: "var(--accent)" }, children: ["$", _jsx("span", { className: "bo-cursor-blink", children: "_" })] })] })), history.map((h, i) => (_jsxs("div", { style: { marginBottom: 12 }, children: [_jsxs("div", { style: { color: "var(--accent)" }, children: ["$ ", h.command] }), _jsx("div", { style: { color: h.exitCode === 0 ? "var(--text-1)" : "var(--danger)", whiteSpace: "pre-wrap" }, children: h.output || "(no output)" })] }, i))), _jsx("div", { ref: bottomRef })] }), _jsxs("div", { style: { display: "flex", gap: 8, marginTop: 12 }, children: [_jsx("span", { style: { alignSelf: "center", color: "var(--accent)", fontFamily: "var(--mono)", fontSize: 13 }, children: "$" }), _jsx("input", { className: "bo-input", value: input, onChange: (e) => setInput(e.target.value), onKeyDown: (e) => e.key === "Enter" && run(), placeholder: "nmap -sV 10.0.0.5", style: { fontFamily: "var(--mono)", fontSize: 13 } }), _jsxs("button", { onClick: run, disabled: busy, className: "bo-btn bo-btn-primary", style: { padding: "0 18px" }, children: [_jsx(IconPlay, { size: 13 }), "Run"] })] })] }));
}
