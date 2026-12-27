import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { IconX } from "../components/icons";
const STATUS_LABEL = {
    open: "Open",
    fixed: "Fixed",
    "cannot-confirm": "Cannot confirm",
};
const SEVERITY_TONE = {
    info: "var(--text-2)",
    low: "var(--text-1)",
    medium: "var(--warn, #c9a227)",
    high: "var(--danger)",
    critical: "var(--danger)",
};
export function FindingsPage() {
    const [findings, setFindings] = useState([]);
    const [targets, setTargets] = useState([]);
    const [expanded, setExpanded] = useState(new Set());
    function refresh() {
        window.blackout?.listFindings().then(setFindings).catch(() => setFindings([]));
        window.blackout?.listTargets().then(setTargets).catch(() => setTargets([]));
    }
    useEffect(refresh, []);
    function toggleExpanded(id) {
        setExpanded((prev) => {
            const next = new Set(prev);
            if (next.has(id))
                next.delete(id);
            else
                next.add(id);
            return next;
        });
    }
    async function setStatus(f, status) {
        await window.blackout.upsertFinding({ id: f.id, targetId: f.targetId, title: f.title, detail: f.detail, severity: f.severity, status });
        refresh();
    }
    async function remove(id) {
        await window.blackout.deleteFinding(id);
        refresh();
    }
    function targetName(id) {
        return targets.find((t) => t.id === id)?.name ?? "(target removed)";
    }
    const byTarget = new Map();
    for (const f of findings) {
        const list = byTarget.get(f.targetId) ?? [];
        list.push(f);
        byTarget.set(f.targetId, list);
    }
    return (_jsxs("div", { className: "bo-page", children: [_jsxs("div", { className: "bo-page-header", children: [_jsx("h2", { className: "bo-page-title", children: "Findings" }), _jsx("p", { className: "bo-page-subtitle", style: { maxWidth: 560 }, children: "What the agent has actually found, kept as a real record instead of living only in a chat transcript. Save one from a conversation's final answer, then track whether it's still open." })] }), findings.length === 0 ? (_jsx("div", { className: "bo-empty", children: "No findings saved yet \u2014 in a chat conversation, use \"Save as finding\" on a final answer worth keeping." })) : (_jsx("div", { style: { display: "flex", flexDirection: "column", gap: 16 }, children: [...byTarget.entries()].map(([targetId, list]) => (_jsxs("div", { children: [_jsx("div", { style: { fontSize: 11.5, fontWeight: 600, color: "var(--text-2)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 8 }, children: targetName(targetId) }), _jsx("div", { style: { display: "flex", flexDirection: "column", gap: 10 }, children: list.map((f) => (_jsx("div", { className: "bo-section", style: { marginBottom: 0 }, children: _jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }, children: [_jsxs("div", { style: { flex: 1, cursor: "pointer" }, onClick: () => toggleExpanded(f.id), children: [_jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }, children: [_jsx("span", { style: { fontWeight: 600, fontSize: 13.5 }, children: f.title }), f.severity && (_jsx("span", { className: "bo-badge", style: { color: SEVERITY_TONE[f.severity] }, children: f.severity })), _jsx("span", { className: f.status === "open" ? "bo-badge" : "bo-badge bo-badge-ok", children: STATUS_LABEL[f.status] })] }), _jsx("div", { style: { color: "var(--text-2)", fontSize: 11, marginTop: 4 }, children: new Date(f.createdAt).toLocaleString() }), expanded.has(f.id) && (_jsx("div", { className: "bo-mono", style: { color: "var(--text-1)", fontSize: 12, marginTop: 10, whiteSpace: "pre-wrap" }, children: f.detail }))] }), _jsxs("div", { style: { display: "flex", gap: 6, flexShrink: 0, alignItems: "center" }, children: [_jsxs("select", { className: "bo-input", style: { fontSize: 11.5, padding: "4px 8px" }, value: f.status, onChange: (e) => setStatus(f, e.target.value), children: [_jsx("option", { value: "open", children: "Open" }), _jsx("option", { value: "fixed", children: "Fixed" }), _jsx("option", { value: "cannot-confirm", children: "Cannot confirm" })] }), _jsx("button", { onClick: () => remove(f.id), className: "bo-btn bo-btn-ghost", style: { fontSize: 12, color: "var(--danger)" }, children: _jsx(IconX, { size: 13 }) })] })] }) }, f.id))) })] }, targetId))) }))] }));
}
