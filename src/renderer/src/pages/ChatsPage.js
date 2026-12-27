import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getState, newConversation, setActiveId, setConversations, subscribe, titleFor } from "../agentStore";
import { IconLogo, IconPlay } from "../components/icons";
const STARTERS = [
    { title: "Plan a recon sequence", desc: "Against an authorized target's scope" },
    { title: "Explain a tool's output", desc: "Paste results, ask what they mean" },
    { title: "Draft a finding note", desc: "Turn a result into a report-ready summary" },
    { title: "Suggest next steps", desc: "Given what's been found so far" },
];
export function ChatsPage() {
    const { conversations, activeId } = useSyncExternalStore(subscribe, getState);
    const [input, setInput] = useState("");
    const [busy, setBusy] = useState(false);
    const [targets, setTargets] = useState([]);
    const [targetId, setTargetId] = useState("");
    const [modelLabel, setModelLabel] = useState(null);
    const [pendingQuestion, setPendingQuestion] = useState(null);
    const [answer, setAnswer] = useState("");
    const scrollRef = useRef(null);
    const [savingFindingAt, setSavingFindingAt] = useState(null);
    const [findingTitle, setFindingTitle] = useState("");
    const [findingSeverity, setFindingSeverity] = useState("info");
    const [findingTargetId, setFindingTargetId] = useState("");
    const [findingSaved, setFindingSaved] = useState(new Set());
    const active = conversations.find((c) => c.id === activeId) ?? null;
    const messages = active?.messages ?? [];
    useEffect(() => {
        window.blackout?.listTargets().then(setTargets).catch(() => setTargets([]));
        window.blackout
            ?.getSettings()
            .then((s) => setModelLabel(s.provider.selectedModel ?? null))
            .catch(() => { });
    }, []);
    useEffect(() => {
        return window.blackout?.onAgentStep((event) => {
            if (event.kind === "question")
                setPendingQuestion(event.summary);
            if (event.kind === "final" || event.kind === "error")
                setPendingQuestion(null);
        });
    }, []);
    useEffect(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
    }, [messages.length, busy]);
    function updateConversation(id, messages) {
        setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, messages, title: c.title === "New conversation" ? titleFor(messages) : c.title } : c)));
    }
    async function sendWithHistory(history) {
        let convId = activeId;
        if (!convId) {
            const conv = newConversation();
            convId = conv.id;
            setActiveId(convId);
            setConversations((prev) => [{ ...conv, messages: history, title: titleFor(history) }, ...prev]);
        }
        else {
            updateConversation(convId, history);
        }
        setBusy(true);
        try {
            const reply = await window.blackout.sendAgentMessage(history, targetId || undefined);
            updateConversation(convId, [...history, { role: "assistant", content: reply }]);
        }
        catch (err) {
            updateConversation(convId, [...history, { role: "assistant", content: `Error: ${err instanceof Error ? err.message : String(err)}` }]);
        }
        finally {
            setBusy(false);
        }
    }
    async function send() {
        const text = input.trim();
        if (!text || busy)
            return;
        setInput("");
        await sendWithHistory([...messages, { role: "user", content: text }]);
    }
    async function submitAnswer() {
        const text = answer.trim();
        if (!text)
            return;
        setPendingQuestion(null);
        setAnswer("");
        await sendWithHistory([...messages, { role: "user", content: text }]);
    }
    function startSaveFinding(index, content) {
        setSavingFindingAt(index);
        setFindingTitle(content.split("\n")[0].slice(0, 80));
        setFindingSeverity("info");
        setFindingTargetId(targetId || targets[0]?.id || "");
    }
    async function saveFinding(index, detail) {
        if (!findingTargetId || !findingTitle.trim())
            return;
        await window.blackout.upsertFinding({
            targetId: findingTargetId,
            title: findingTitle.trim(),
            detail,
            severity: findingSeverity,
            status: "open",
        });
        setSavingFindingAt(null);
        setFindingSaved((prev) => new Set(prev).add(index));
    }
    return (_jsxs("div", { style: { display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }, children: [_jsxs("div", { style: { padding: "14px 20px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }, children: [_jsxs("div", { style: { minWidth: 0 }, children: [_jsx("h2", { className: "bo-page-title", style: { fontSize: 16, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }, children: active?.title ?? "Chat" }), _jsx("p", { className: "bo-page-subtitle", style: { maxWidth: 480, fontSize: 12 }, children: "Commands run against the selected execution backend below. Past conversations are in the sidebar." })] }), _jsxs("label", { style: { fontSize: 12, color: "var(--text-1)", display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }, title: "Where the agent's commands actually run", children: ["Run on", _jsxs("select", { value: targetId, onChange: (e) => setTargetId(e.target.value), className: "bo-input", style: { fontSize: 12, padding: "5px 8px", width: "auto" }, children: [_jsx("option", { value: "", children: "This machine (local)" }), targets.map((t) => (_jsxs("option", { value: t.id, disabled: !t.ssh, children: [t.name, " (SSH)", !t.ssh ? " — no SSH set" : ""] }, t.id)))] })] })] }), _jsxs("div", { style: { flex: 1, display: "flex", flexDirection: "column", minWidth: 0, minHeight: 0 }, children: [_jsxs("div", { ref: scrollRef, style: { flex: 1, overflowY: "auto", padding: "20px 24px", display: "flex", flexDirection: "column", gap: 16 }, children: [messages.length === 0 && (_jsxs("div", { style: { textAlign: "center", margin: "auto", maxWidth: 440 }, children: [_jsx(IconLogo, { size: 34, style: { margin: "0 auto 14px", display: "block" } }), _jsx("div", { style: { fontSize: 16, fontWeight: 600, color: "var(--text-0)", marginBottom: 4 }, children: "Blackout" }), _jsx("div", { style: { fontSize: 12.5, color: "var(--text-2)", marginBottom: 20 }, children: "Ask about a target, a task, or a specific tool to get started." }), _jsx("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 8, textAlign: "left" }, children: STARTERS.map((s) => (_jsxs("button", { onClick: () => setInput(s.title), className: "bo-card", style: { cursor: "pointer", textAlign: "left" }, children: [_jsx("div", { style: { fontSize: 12.5, fontWeight: 500, color: "var(--text-0)" }, children: s.title }), _jsx("div", { style: { fontSize: 11, color: "var(--text-3)", marginTop: 2 }, children: s.desc })] }, s.title))) })] })), messages.map((m, i) => (_jsxs("div", { style: { display: "flex", gap: 10, maxWidth: 760, animation: "bo-view-fade 160ms var(--ease)" }, children: [_jsx("div", { style: {
                                            width: 26,
                                            height: 26,
                                            borderRadius: "var(--radius-control)",
                                            border: "1px solid var(--border)",
                                            background: m.role === "user" ? "var(--bg-panel)" : "var(--bg-sidebar)",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            fontSize: 10.5,
                                            fontWeight: 600,
                                            color: m.role === "user" ? "var(--text-1)" : "var(--accent)",
                                            flexShrink: 0,
                                        }, children: m.role === "user" ? "OP" : _jsx(IconLogo, { size: 14 }) }), _jsxs("div", { style: { minWidth: 0, flex: 1 }, children: [_jsx("div", { style: { fontSize: 11.5, fontWeight: 600, color: "var(--text-0)", marginBottom: 5 }, children: m.role === "user" ? "Operator" : "Blackout" }), _jsx("div", { style: {
                                                    fontSize: 13,
                                                    color: "var(--text-1)",
                                                    lineHeight: 1.6,
                                                    whiteSpace: "pre-wrap",
                                                    background: m.role === "user" ? "var(--bg-panel)" : "transparent",
                                                    border: m.role === "user" ? "1px solid var(--border)" : "none",
                                                    borderRadius: m.role === "user" ? "var(--radius-control)" : 0,
                                                    padding: m.role === "user" ? "8px 12px" : 0,
                                                }, children: m.content }), m.role === "assistant" && m.content.trim() && (_jsx("div", { style: { marginTop: 8 }, children: findingSaved.has(i) ? (_jsx("span", { className: "bo-badge bo-badge-ok", style: { fontSize: 10.5 }, children: "Saved as finding" })) : savingFindingAt === i ? (_jsxs("div", { className: "bo-card", style: { display: "flex", flexDirection: "column", gap: 8, maxWidth: 460 }, children: [_jsx("input", { className: "bo-input", value: findingTitle, onChange: (e) => setFindingTitle(e.target.value), placeholder: "Finding title", style: { fontSize: 12.5 } }), _jsxs("div", { style: { display: "flex", gap: 8 }, children: [_jsxs("select", { className: "bo-input", style: { fontSize: 12, flex: 1 }, value: findingTargetId, onChange: (e) => setFindingTargetId(e.target.value), children: [_jsx("option", { value: "", disabled: true, children: "Choose a target\u2026" }), targets.map((t) => (_jsx("option", { value: t.id, children: t.name }, t.id)))] }), _jsxs("select", { className: "bo-input", style: { fontSize: 12, width: 130 }, value: findingSeverity, onChange: (e) => setFindingSeverity(e.target.value), children: [_jsx("option", { value: "info", children: "Info" }), _jsx("option", { value: "low", children: "Low" }), _jsx("option", { value: "medium", children: "Medium" }), _jsx("option", { value: "high", children: "High" }), _jsx("option", { value: "critical", children: "Critical" })] })] }), _jsxs("div", { style: { display: "flex", gap: 8, justifyContent: "flex-end" }, children: [_jsx("button", { onClick: () => setSavingFindingAt(null), className: "bo-btn bo-btn-ghost", style: { fontSize: 12 }, children: "Cancel" }), _jsx("button", { onClick: () => saveFinding(i, m.content), disabled: !findingTargetId || !findingTitle.trim(), className: "bo-btn bo-btn-primary", style: { fontSize: 12 }, children: "Save finding" })] })] })) : (_jsx("button", { onClick: () => startSaveFinding(i, m.content), className: "bo-btn bo-btn-ghost", style: { fontSize: 11.5 }, children: "Save as finding" })) }))] })] }, i))), busy && (_jsxs("div", { style: { display: "flex", gap: 4, padding: "4px 0" }, children: [_jsx("span", { className: "bo-typing-dot" }), _jsx("span", { className: "bo-typing-dot", style: { animationDelay: "0.15s" } }), _jsx("span", { className: "bo-typing-dot", style: { animationDelay: "0.3s" } })] }))] }), _jsx("div", { style: { padding: "12px 20px 16px", borderTop: "1px solid var(--border)", background: "var(--bg-sidebar)" }, children: _jsxs("div", { className: "bo-section", style: { marginBottom: 0, maxWidth: 820, margin: "0 auto" }, children: [_jsx("textarea", { className: "bo-input", value: input, onChange: (e) => setInput(e.target.value), onKeyDown: (e) => {
                                        if (e.key === "Enter" && !e.shiftKey) {
                                            e.preventDefault();
                                            send();
                                        }
                                    }, placeholder: "Ask about a target, task, or tool\u2026", rows: 2, style: { resize: "none", border: "none", padding: 0, background: "transparent" } }), _jsxs("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 8, paddingTop: 8, borderTop: "1px solid var(--border)" }, children: [_jsx("span", { className: "bo-badge", style: { fontSize: 10.5 }, children: modelLabel ?? "No model selected" }), _jsxs("button", { onClick: send, disabled: busy, className: "bo-btn bo-btn-primary", children: ["Send", _jsx(IconPlay, { size: 12 })] })] })] }) })] }), pendingQuestion && (_jsx("div", { style: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }, children: _jsxs("div", { style: { width: 420, background: "var(--bg-panel)", border: "1px solid var(--border-strong)", borderRadius: "var(--radius-modal)", padding: "var(--space-5)", boxShadow: "var(--shadow-float)", animation: "bo-pop 150ms var(--ease)" }, children: [_jsx("div", { style: { fontWeight: 600, marginBottom: 8, fontSize: 13.5, color: "var(--text-0)" }, children: "The agent is asking" }), _jsx("div", { style: { color: "var(--text-1)", fontSize: 13, marginBottom: 14 }, children: pendingQuestion }), _jsx("input", { className: "bo-input", autoFocus: true, value: answer, onChange: (e) => setAnswer(e.target.value), onKeyDown: (e) => e.key === "Enter" && submitAnswer(), placeholder: "Your answer\u2026", style: { marginBottom: 14, fontSize: 13 } }), _jsxs("div", { style: { display: "flex", justifyContent: "flex-end", gap: 8 }, children: [_jsx("button", { onClick: () => setPendingQuestion(null), className: "bo-btn bo-btn-ghost", children: "Dismiss" }), _jsx("button", { onClick: submitAnswer, className: "bo-btn bo-btn-primary", children: "Answer" })] })] }) }))] }));
}
