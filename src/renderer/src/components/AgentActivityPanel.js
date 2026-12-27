import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState, useSyncExternalStore } from "react";
import { getState, pushStep, subscribe, updateStep } from "../agentStore";
import { IconActivity, IconAlert, IconCheck, IconChevronLeft, IconChevronRight, IconInfo, IconPlay } from "./icons";
/**
 * Live, expandable trace of what the agent is doing, fed by real agent-loop
 * events. Always mounted (not gated to the Chat tab) so an approval request
 * — a security-critical prompt — is never hidden just because the user
 * switched to another page; it also auto-expands when one arrives.
 */
export function AgentActivityPanel({ defaultExpanded = true }) {
    const [expanded, setExpanded] = useState(defaultExpanded);
    const [seenCount, setSeenCount] = useState(0);
    const { steps } = useSyncExternalStore(subscribe, getState);
    const unseen = expanded ? 0 : Math.max(0, steps.length - seenCount);
    useEffect(() => {
        return window.blackout?.onAgentStep((event) => {
            pushStep(event);
            if (event.kind === "approval-request")
                setExpanded(true);
        });
    }, []);
    function toggle() {
        setExpanded((e) => {
            if (e)
                setSeenCount(steps.length); // collapsing: whatever's shown now is "seen"
            return !e;
        });
    }
    const iconFor = (kind) => {
        switch (kind) {
            case "thinking":
                return _jsx(IconActivity, { size: 13 });
            case "tool-call":
                return _jsx(IconPlay, { size: 13 });
            case "tool-result":
                return _jsx(IconCheck, { size: 13 });
            case "question":
                return _jsx(IconInfo, { size: 13 });
            case "final":
                return _jsx(IconCheck, { size: 13 });
            case "approval-request":
                return _jsx(IconAlert, { size: 13 });
            case "error":
                return _jsx(IconAlert, { size: 13 });
        }
    };
    const colorFor = (kind) => {
        if (kind === "error")
            return "var(--danger)";
        if (kind === "approval-request")
            return "var(--warn)";
        if (kind === "final")
            return "var(--ok)";
        return "var(--text-1)";
    };
    function respond(requestId, approved) {
        window.blackout?.respondToApproval(requestId, approved);
        const step = steps.find((s) => s.requestId === requestId);
        updateStep(requestId, { kind: "tool-call", summary: `${approved ? "Approved" : "Denied"}: ${step?.summary ?? ""}` });
    }
    return (_jsxs("aside", { style: {
            width: expanded ? 300 : 40,
            borderLeft: "1px solid var(--border)",
            background: "var(--bg-1)",
            transition: "width 160ms var(--ease)",
            flexShrink: 0,
            overflow: "hidden",
        }, children: [_jsxs("button", { onClick: toggle, style: {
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
                    position: "relative",
                }, children: [expanded ? _jsx(IconChevronRight, { size: 13 }) : _jsx(IconChevronLeft, { size: 13 }), expanded && "Agent activity", unseen > 0 && (_jsx("span", { style: {
                            position: "absolute",
                            top: 6,
                            right: 4,
                            minWidth: 15,
                            height: 15,
                            padding: "0 3px",
                            borderRadius: 999,
                            background: "var(--accent)",
                            color: "#1a1206",
                            fontSize: 9.5,
                            fontWeight: 700,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                        }, children: unseen > 9 ? "9+" : unseen }))] }), expanded && (_jsxs("div", { style: { padding: "var(--space-3)", display: "flex", flexDirection: "column", gap: 8, overflowY: "auto", maxHeight: "calc(100% - 42px)" }, children: [steps.length === 0 && _jsx("div", { className: "bo-empty", children: "No agent activity yet." }), steps.map((s, i) => (_jsxs("div", { className: "bo-card", style: { fontSize: 12, color: colorFor(s.kind), padding: "8px 10px", animation: "bo-view-fade 160ms var(--ease)" }, children: [_jsxs("div", { style: { display: "flex", gap: 7, alignItems: "flex-start" }, children: [_jsx("span", { style: { marginTop: 1, flexShrink: 0 }, children: iconFor(s.kind) }), _jsx("span", { style: { color: s.kind === "error" || s.kind === "approval-request" ? colorFor(s.kind) : "var(--text-0)" }, children: s.summary })] }), s.kind === "approval-request" && s.requestId && (_jsxs("div", { style: { display: "flex", gap: 6, marginTop: 8 }, children: [_jsx("button", { onClick: () => respond(s.requestId, true), className: "bo-btn bo-btn-primary", style: { flex: 1, padding: "5px 0", fontSize: 11.5 }, children: "Approve" }), _jsx("button", { onClick: () => respond(s.requestId, false), className: "bo-btn", style: { flex: 1, padding: "5px 0", fontSize: 11.5 }, children: "Deny" })] }))] }, i)))] }))] }));
}
