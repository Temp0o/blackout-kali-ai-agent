import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { IconCpu, IconSearch, IconServer } from "./icons";
const LABELS = {
    dashboard: "Dashboard",
    chats: "Chat",
    projects: "Projects",
    targets: "Targets",
    findings: "Findings",
    tools: "Tools",
    skills: "Skills",
    terminal: "Terminal",
    settings: "Settings",
};
/**
 * A slim bar above every page: a breadcrumb for where you are, and two
 * status pills built only from real settings/backend state (never the
 * placeholder "kali@10.10.14.2 Connected" a mockup would show). Both pills
 * jump straight to Settings, where they're actually configured.
 */
export function TopBar({ tab, onOpenPalette, onNavigate }) {
    const [backendLabel, setBackendLabel] = useState(null);
    const [modelLabel, setModelLabel] = useState(null);
    useEffect(() => {
        window.blackout
            ?.getSettings()
            .then((s) => {
            setBackendLabel(s.provider.label);
            setModelLabel(s.provider.selectedModel ?? null);
        })
            .catch(() => { });
    }, [tab]);
    return (_jsxs("header", { style: {
            height: "var(--header-h)",
            minHeight: "var(--header-h)",
            background: "var(--bg-sidebar)",
            borderBottom: "1px solid var(--border)",
            padding: "0 18px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
        }, children: [_jsxs("div", { style: { display: "flex", alignItems: "center", gap: 6, fontSize: 13, whiteSpace: "nowrap" }, children: [_jsx("span", { style: { color: "var(--text-3)" }, children: "Blackout" }), _jsx("span", { style: { color: "var(--border-strong)" }, children: "/" }), _jsx("span", { style: { color: "var(--text-0)", fontWeight: 550 }, children: LABELS[tab] })] }), _jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8 }, children: [_jsxs("button", { className: "bo-status-pill", onClick: () => onNavigate("settings"), title: "Model backend \u2014 click to configure", children: [_jsx(IconServer, { size: 11, style: { color: backendLabel ? "var(--ok)" : "var(--text-3)" } }), _jsx("span", { style: { color: "var(--text-3)" }, children: "Backend" }), _jsx("span", { style: { color: backendLabel ? "var(--text-0)" : "var(--text-2)" }, children: backendLabel ?? "not set" })] }), _jsxs("button", { className: "bo-status-pill", onClick: () => onNavigate("settings"), title: "Selected chat model \u2014 click to configure", children: [_jsx(IconCpu, { size: 11, style: { color: modelLabel ? "var(--accent)" : "var(--text-3)" } }), _jsx("span", { style: { color: "var(--text-3)" }, children: "Model" }), _jsx("span", { style: { color: modelLabel ? "var(--text-0)" : "var(--text-2)" }, children: modelLabel ?? "not set" })] }), _jsxs("button", { className: "bo-cmd-trigger", onClick: onOpenPalette, children: [_jsx(IconSearch, { size: 13 }), "Quick jump", _jsx("span", { className: "bo-kbd", children: "Ctrl K" })] })] })] }));
}
