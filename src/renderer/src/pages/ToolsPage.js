import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { IconChevronLeft, IconDownload, IconLink, IconRefresh, IconSearch } from "../components/icons";
export function ToolsPage() {
    const [tools, setTools] = useState([]);
    const [query, setQuery] = useState("");
    const [selected, setSelected] = useState(null);
    const [scan, setScan] = useState(null);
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
        }
        catch (err) {
            setScanStatus(`Scan failed: ${err instanceof Error ? err.message : String(err)}`);
        }
    }
    async function installMissing() {
        if (!scan)
            return;
        const missing = scan.filter((r) => !r.installed).map((r) => r.name);
        if (missing.length === 0)
            return;
        setScanStatus(`Installing ${missing.length} tool(s)…`);
        try {
            await window.blackout.installTools(missing);
            setScanStatus("Install finished — re-scanning…");
            await runScan();
        }
        catch (err) {
            setScanStatus(`Install failed: ${err instanceof Error ? err.message : String(err)}`);
        }
    }
    const byCategory = useMemo(() => {
        const q = query.trim().toLowerCase();
        const filtered = q
            ? tools.filter((t) => t.name.toLowerCase().includes(q) || t.summary.toLowerCase().includes(q) || t.category.toLowerCase().includes(q))
            : tools;
        const map = new Map();
        for (const t of filtered) {
            if (!map.has(t.category))
                map.set(t.category, []);
            map.get(t.category).push(t);
        }
        return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
    }, [tools, query]);
    if (selected) {
        return (_jsxs("div", { className: "bo-page", style: { maxWidth: 760 }, children: [_jsxs("button", { onClick: () => setSelected(null), className: "bo-btn bo-btn-ghost", style: { padding: "4px 8px 4px 4px", marginBottom: 14, color: "var(--accent)" }, children: [_jsx(IconChevronLeft, { size: 14 }), " Back to Tools"] }), _jsx("h2", { className: "bo-page-title", style: { fontSize: 20 }, children: selected.name }), _jsx("div", { style: { color: "var(--text-2)", fontSize: 12, marginBottom: 10 }, children: selected.category.replace(/-/g, " ") }), _jsxs("div", { style: { display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }, children: [selected.confidence && (_jsx("span", { className: `bo-badge ${selected.confidence === "verified" ? "bo-badge-ok" : "bo-badge-warn"}`, children: selected.confidence })), selected.version && _jsxs("span", { className: "bo-badge", children: ["v", selected.version] }), selected.lastVerified && _jsxs("span", { className: "bo-badge", children: ["checked ", selected.lastVerified] }), selected.installation?.preinstalledOnKali && _jsx("span", { className: "bo-badge bo-badge-accent", children: "default install" }), selected.interfaceType && selected.interfaceType !== "cli" && (_jsx("span", { className: "bo-badge bo-badge-warn", children: interfaceTypeLabel(selected.interfaceType) }))] }), _jsx("p", { style: { color: "var(--text-1)", fontSize: 13, marginTop: 0 }, children: selected.summary }), selected.interfaceType && selected.interfaceType !== "cli" && (_jsxs("div", { className: "bo-card", style: { fontSize: 12.5, color: "var(--text-1)", marginBottom: 16 }, children: [selected.interfaceType === "gui-with-cli-alternative" && selected.cliAlternative && (_jsxs(_Fragment, { children: ["On a headless Kali backend, use ", _jsx("strong", { style: { color: "var(--text-0)" }, children: selected.cliAlternative }), " instead.", " "] })), selected.headlessNotes] })), selected.prerequisites && (_jsx(Section, { title: "Prerequisites", children: _jsx("p", { style: { color: "var(--text-1)", fontSize: 13, margin: 0 }, children: selected.prerequisites }) })), selected.installation?.command && (_jsx(Section, { title: "Install", children: _jsx("code", { className: "bo-mono", children: selected.installation.command }) })), _jsx(Section, { title: "Common use cases", children: _jsx("ul", { style: { margin: 0, paddingLeft: 18, color: "var(--text-1)", fontSize: 13 }, children: selected.useCases.map((u, i) => (_jsx("li", { style: { marginBottom: 2 }, children: u }, i))) }) }), _jsx(Section, { title: "Commands", children: _jsx("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: selected.commands.map((c, i) => (_jsxs("div", { className: "bo-card", children: [_jsx("code", { className: "bo-mono", style: { color: "var(--text-0)" }, children: c.cmd }), _jsx("div", { style: { color: "var(--text-1)", fontSize: 12.5, margin: "6px 0" }, children: c.explanation }), _jsx("code", { className: "bo-mono", style: { color: "var(--text-2)" }, children: c.example })] }, i))) }) }), selected.expectedOutput && (_jsx(Section, { title: "Expected output", children: _jsx("p", { style: { color: "var(--text-1)", fontSize: 13, margin: 0 }, children: selected.expectedOutput }) })), selected.troubleshooting && selected.troubleshooting.length > 0 && (_jsx(Section, { title: "Troubleshooting", children: _jsx("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: selected.troubleshooting.map((t, i) => (_jsxs("div", { style: { fontSize: 13, color: "var(--text-1)" }, children: [_jsx("strong", { style: { color: "var(--text-0)" }, children: t.issue }), " \u2014 ", t.fix] }, i))) }) })), selected.related.length > 0 && (_jsx(Section, { title: "Related tools", children: _jsx("div", { style: { color: "var(--text-1)", fontSize: 13 }, children: selected.related.join(", ") }) })), selected.sourceUrls && selected.sourceUrls.length > 0 && (_jsx(Section, { title: "Sources", children: _jsx("div", { style: { display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }, children: selected.sourceUrls.map((u, i) => (_jsxs("a", { href: u, style: { color: "var(--text-2)", display: "flex", alignItems: "center", gap: 5 }, target: "_blank", rel: "noreferrer", children: [_jsx(IconLink, { size: 11 }), " ", u] }, i))) }) }))] }));
    }
    return (_jsxs("div", { className: "bo-page", children: [_jsxs("div", { className: "bo-page-header", children: [_jsx("h2", { className: "bo-page-title", children: "Tools" }), _jsxs("p", { className: "bo-page-subtitle", children: [tools.length, " tools across ", byCategory.length, " categories, from the RAG knowledge base."] })] }), _jsxs("div", { style: { display: "flex", gap: 8, alignItems: "center", marginBottom: 16, flexWrap: "wrap" }, children: [_jsxs("button", { onClick: runScan, className: "bo-btn", children: [_jsx(IconRefresh, { size: 13 }), "Scan installed tools"] }), scan && scan.some((r) => !r.installed) && (_jsxs("button", { onClick: installMissing, className: "bo-btn bo-btn-primary", children: [_jsx(IconDownload, { size: 13 }), "Install missing (", scan.filter((r) => !r.installed).length, ")"] })), scanStatus && _jsx("span", { style: { fontSize: 12, color: "var(--text-2)" }, children: scanStatus })] }), _jsxs("div", { style: { position: "relative", maxWidth: 360, marginBottom: 22 }, children: [_jsx(IconSearch, { size: 14, style: { position: "absolute", left: 10, top: 9, color: "var(--text-3)" } }), _jsx("input", { className: "bo-input", value: query, onChange: (e) => setQuery(e.target.value), placeholder: "Search tools\u2026", style: { paddingLeft: 30, fontSize: 13 } })] }), byCategory.map(([category, items]) => (_jsxs("section", { style: { marginBottom: 24 }, children: [_jsxs("h3", { style: { fontSize: 11.5, textTransform: "uppercase", letterSpacing: 0.06, fontWeight: 700, color: "var(--text-2)", margin: "0 0 10px" }, children: [category.replace(/-/g, " "), " ", _jsxs("span", { style: { color: "var(--text-3)", fontWeight: 400 }, children: ["(", items.length, ")"] })] }), _jsx("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 8 }, children: items.map((t) => {
                            const status = scan?.find((s) => s.name === t.name);
                            return (_jsxs("button", { onClick: () => setSelected(t), className: "bo-card", style: { textAlign: "left", cursor: "pointer", color: "var(--text-0)" }, children: [_jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 6 }, children: [_jsx("div", { style: { fontWeight: 600, fontSize: 13 }, children: t.name }), status && _jsx("span", { className: `bo-badge ${status.installed ? "bo-badge-ok" : ""}`, children: status.installed ? "installed" : "missing" })] }), _jsx("div", { style: { color: "var(--text-2)", fontSize: 11.5, marginTop: 5, lineHeight: 1.4 }, children: t.summary.length > 90 ? t.summary.slice(0, 90) + "…" : t.summary })] }, t.name));
                        }) })] }, category)))] }));
}
function Section({ title, children }) {
    return (_jsxs("div", { style: { marginTop: 18 }, children: [_jsx("h4", { style: { fontSize: 11.5, textTransform: "uppercase", letterSpacing: 0.05, fontWeight: 700, color: "var(--text-2)", margin: "0 0 8px" }, children: title }), children] }));
}
function interfaceTypeLabel(t) {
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
