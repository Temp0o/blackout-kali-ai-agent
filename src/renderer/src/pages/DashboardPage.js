import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState, useSyncExternalStore } from "react";
import { getState, subscribe } from "../agentStore";
import { IconActivity, IconAlert, IconShield, IconSkill, IconTarget, IconTool } from "../components/icons";
function describeWifiPipeline(configured, status, monitorIface) {
    if (configured === null || (configured && status === null))
        return { tone: "muted", text: "Checking…" };
    if (!configured)
        return { tone: "muted", text: "Kali VM — not set up" };
    if (status?.state === "error")
        return { tone: "danger", text: `Kali VM — error${status.message ? `: ${status.message}` : ""}` };
    if (status?.state === "stopped")
        return { tone: "muted", text: "Kali VM — stopped" };
    if (status?.state === "starting")
        return { tone: "warn", text: "Kali VM — starting…" };
    if (status?.state === "running" && !status.sshReady)
        return { tone: "warn", text: "Kali VM — connecting…" };
    if (status?.state === "running" && status.sshReady) {
        if (monitorIface)
            return { tone: "ok", text: `Wi-Fi adapter — ready (${monitorIface}, monitor mode)` };
        return { tone: "warn", text: "Connected — adapter in managed mode" };
    }
    return { tone: "muted", text: "Kali VM — not set up" };
}
/**
 * A real overview built only from data the app already has (system probe,
 * settings, targets, skills, the RAG knowledge base, and the shared agent
 * activity store) — no simulated charts, usage bars, or placeholder KPIs
 * standing in for something not actually tracked yet.
 */
export function DashboardPage() {
    const [info, setInfo] = useState(null);
    const [infoLoaded, setInfoLoaded] = useState(false);
    const [requireApproval, setRequireApproval] = useState(null);
    const [providerLabel, setProviderLabel] = useState(null);
    const [selectedModel, setSelectedModel] = useState(null);
    const [embeddingModel, setEmbeddingModel] = useState(null);
    const [targets, setTargets] = useState([]);
    const [tools, setTools] = useState([]);
    const [categories, setCategories] = useState([]);
    const [skills, setSkills] = useState([]);
    const [findings, setFindings] = useState([]);
    const [kaliConfigured, setKaliConfigured] = useState(null);
    const [kaliStatus, setKaliStatus] = useState(null);
    const [monitorIface, setMonitorIface] = useState(null);
    const { steps } = useSyncExternalStore(subscribe, getState);
    useEffect(() => {
        let cancelled = false;
        const pollWifiPipeline = () => {
            window.blackout
                ?.kaliVmGetConfig()
                .then((config) => {
                if (cancelled)
                    return;
                setKaliConfigured(!!config);
                if (!config) {
                    setKaliStatus(null);
                    setMonitorIface(null);
                    return;
                }
                window.blackout
                    ?.kaliVmStatus()
                    .then((status) => {
                    if (cancelled)
                        return;
                    setKaliStatus(status);
                    if (status.state === "running" && status.sshReady) {
                        window.blackout
                            ?.listWifiAdapters()
                            .then((adapters) => {
                            if (cancelled)
                                return;
                            setMonitorIface(adapters.find((a) => a.mode === "monitor")?.iface ?? null);
                        })
                            .catch(() => !cancelled && setMonitorIface(null));
                    }
                    else {
                        setMonitorIface(null);
                    }
                })
                    .catch(() => !cancelled && setKaliStatus({ state: "error", message: "Status check failed" }));
            })
                .catch(() => !cancelled && setKaliConfigured(false));
        };
        pollWifiPipeline();
        const interval = setInterval(pollWifiPipeline, 7000);
        return () => {
            cancelled = true;
            clearInterval(interval);
        };
    }, []);
    useEffect(() => {
        window.blackout
            ?.getSystemInfo()
            .then(setInfo)
            .catch(() => setInfo(null))
            .finally(() => setInfoLoaded(true));
        window.blackout
            ?.getSettings()
            .then((s) => {
            setProviderLabel(s.provider.label);
            setSelectedModel(s.provider.selectedModel ?? null);
            setEmbeddingModel(s.embedding.model);
            setRequireApproval(s.requireApproval);
        })
            .catch(() => { });
        window.blackout?.listTargets().then(setTargets).catch(() => setTargets([]));
        window.blackout?.ragSearch("").then(setTools).catch(() => setTools([]));
        window.blackout?.ragListCategories().then(setCategories).catch(() => setCategories([]));
        window.blackout?.listSkills().then(setSkills).catch(() => setSkills([]));
        window.blackout?.listFindings().then(setFindings).catch(() => setFindings([]));
    }, []);
    const sshTargets = targets.filter((t) => t.ssh).length;
    const openFindings = findings.filter((f) => f.status === "open").length;
    return (_jsxs("div", { className: "bo-page", children: [_jsx("div", { className: "bo-page-header", children: _jsxs("div", { children: [_jsx("h2", { className: "bo-page-title", children: "Dashboard" }), _jsx("p", { className: "bo-page-subtitle", children: "Current system, model, and engagement status at a glance." })] }) }), _jsxs("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 12 }, children: [_jsx(Kpi, { icon: _jsx(IconTarget, { size: 14 }), label: "Targets", value: String(targets.length), sub: `${sshTargets} with SSH configured` }), _jsx(Kpi, { icon: _jsx(IconTool, { size: 14 }), label: "Tools indexed", value: String(tools.length), sub: `${categories.length} categories` }), _jsx(Kpi, { icon: _jsx(IconSkill, { size: 14 }), label: "Skills", value: String(skills.length), sub: skills.length ? "Reusable playbooks" : "None yet" }), _jsx(Kpi, { icon: _jsx(IconAlert, { size: 14 }), label: "Findings", value: String(findings.length), sub: findings.length ? `${openFindings} open` : "None saved yet" }), requireApproval === null ? (_jsxs("div", { className: "bo-section", style: { marginBottom: 0 }, children: [_jsxs("div", { style: { display: "flex", alignItems: "center", gap: 7, color: "var(--text-2)", marginBottom: 10 }, children: [_jsx(IconShield, { size: 14 }), _jsx("span", { style: { fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }, children: "Approval mode" })] }), _jsx("span", { className: "bo-skeleton", style: { height: "1.4em", maxWidth: 80 } })] })) : (_jsx(Kpi, { icon: _jsx(IconShield, { size: 14 }), label: "Approval mode", value: requireApproval ? "Required" : "Auto-run", sub: requireApproval ? "Per-command gate on" : "Unattended" }))] }), _jsxs("div", { className: "bo-section", style: { marginBottom: 10 }, children: [_jsx("span", { className: "bo-label", children: "Runtime status" }), _jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: [_jsx(StatusRow, { label: "Model backend", ok: !!providerLabel, value: providerLabel ? `${providerLabel}${selectedModel ? ` · ${selectedModel}` : " · no model selected"}` : "Not configured" }), _jsx(StatusRow, { label: "Embedding model", ok: !!embeddingModel, value: embeddingModel ?? "Not configured" }), _jsx(StatusRow, { label: "Command approval", ok: requireApproval === true, value: requireApproval === null ? "Loading…" : requireApproval ? "Required before execution" : "Auto-run" }), _jsx(PillStatusRow, { label: "Wi-Fi hacking pipeline", ...describeWifiPipeline(kaliConfigured, kaliStatus, monitorIface) })] })] }), _jsx("div", { style: { display: "flex", alignItems: "center", gap: 6, padding: "0 2px", marginBottom: 12, fontSize: 11, color: "var(--text-3)", flexWrap: "wrap" }, children: info ? (_jsxs(_Fragment, { children: [_jsxs("span", { children: [info.platform, info.isKali ? " (Kali)" : "", " \u00B7 ", info.arch] }), _jsx("span", { children: "\u00B7" }), _jsxs("span", { children: [info.cpuModel, " (", info.cpuCores, " cores)"] }), _jsx("span", { children: "\u00B7" }), _jsxs("span", { children: [info.totalMemGB, " GB RAM"] }), info.gpu && (_jsxs(_Fragment, { children: [_jsx("span", { children: "\u00B7" }), _jsx("span", { children: info.gpu })] }))] })) : infoLoaded ? (_jsx("span", { children: "System info unavailable." })) : (_jsx("span", { className: "bo-skeleton", style: { height: "1em", maxWidth: 260 } })) }), _jsxs("div", { className: "bo-section", style: { marginBottom: 0 }, children: [_jsx("span", { className: "bo-label", children: "Agent activity" }), steps.length === 0 ? (_jsx("div", { className: "bo-empty", style: { padding: 0 }, children: "No agent activity yet. Start a conversation on the Chat page." })) : (_jsx("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: steps.slice(-6).map((s, i) => (_jsxs("div", { style: { display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12 }, children: [_jsx(IconActivity, { size: 12, style: { marginTop: 2, flexShrink: 0, color: "var(--text-2)" } }), _jsx("span", { style: { color: "var(--text-1)" }, children: s.summary })] }, i))) }))] })] }));
}
function Kpi({ icon, label, value, sub }) {
    return (_jsxs("div", { className: "bo-section", style: { marginBottom: 0 }, children: [_jsxs("div", { style: { display: "flex", alignItems: "center", gap: 7, color: "var(--text-2)", marginBottom: 10 }, children: [icon, _jsx("span", { style: { fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }, children: label })] }), _jsx("div", { style: { fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--text-0)" }, children: value }), _jsx("div", { style: { fontSize: 11, color: "var(--text-2)", marginTop: 3, fontFamily: "var(--mono)" }, children: sub })] }));
}
function StatusRow({ label, ok, value }) {
    return (_jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 10px", background: "var(--bg-canvas)", border: "1px solid var(--border)", borderRadius: "var(--radius-control)" }, children: [_jsxs("div", { children: [_jsx("div", { style: { fontWeight: 500, fontSize: 12.5, color: "var(--text-0)" }, children: label }), _jsx("div", { style: { fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-2)" }, children: value })] }), _jsxs("span", { className: `bo-badge ${ok ? "bo-badge-ok" : ""}`, children: [_jsx("span", { className: `bo-dot ${ok ? "bo-dot-ok" : "bo-dot-muted"}` }), ok ? "Ready" : "Not set"] })] }));
}
const PILL_BADGE_CLASS = {
    ok: "bo-badge-ok",
    warn: "bo-badge-warn",
    danger: "bo-badge-danger",
    muted: "",
};
const PILL_DOT_CLASS = {
    ok: "bo-dot-ok",
    warn: "bo-dot-warn",
    danger: "bo-dot-danger",
    muted: "bo-dot-muted",
};
function PillStatusRow({ label, tone, text }) {
    return (_jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 10px", background: "var(--bg-canvas)", border: "1px solid var(--border)", borderRadius: "var(--radius-control)" }, children: [_jsx("div", { style: { fontWeight: 500, fontSize: 12.5, color: "var(--text-0)" }, children: label }), _jsxs("span", { className: `bo-badge ${PILL_BADGE_CLASS[tone]}`, children: [_jsx("span", { className: `bo-dot ${PILL_DOT_CLASS[tone]}` }), text] })] }));
}
