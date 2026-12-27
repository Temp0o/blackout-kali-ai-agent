import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useSyncExternalStore } from "react";
import { deleteConversation, getState, setActiveId, startNewConversation, subscribe } from "../agentStore";
import { IconAlert, IconChat, IconDashboard, IconFolder, IconLogo, IconPlus, IconSettings, IconSkill, IconTarget, IconTerminal, IconTool, IconX, } from "./icons";
const GROUPS = [
    {
        label: "Workspace",
        tabs: [
            { id: "dashboard", label: "Dashboard", icon: IconDashboard },
            { id: "chats", label: "Chat", icon: IconChat },
            { id: "projects", label: "Projects", icon: IconFolder },
            { id: "targets", label: "Targets", icon: IconTarget },
        ],
    },
    {
        label: "Capabilities",
        tabs: [
            { id: "tools", label: "Tools", icon: IconTool },
            { id: "findings", label: "Findings", icon: IconAlert },
            { id: "skills", label: "Skills", icon: IconSkill },
            { id: "terminal", label: "Terminal", icon: IconTerminal },
        ],
    },
    {
        label: "System",
        tabs: [{ id: "settings", label: "Settings", icon: IconSettings }],
    },
];
export const ALL_TABS = GROUPS.flatMap((g) => g.tabs);
export function Sidebar({ active, onSelect }) {
    const { conversations, activeId } = useSyncExternalStore(subscribe, getState);
    return (_jsxs("nav", { style: {
            width: 212,
            background: "var(--bg-sidebar)",
            borderRight: "1px solid var(--border)",
            display: "flex",
            flexDirection: "column",
            flexShrink: 0,
        }, children: [_jsxs("div", { style: {
                    height: "var(--header-h)",
                    padding: "0 14px",
                    display: "flex",
                    alignItems: "center",
                    gap: 9,
                    borderBottom: "1px solid var(--border)",
                    flexShrink: 0,
                }, children: [_jsx(IconLogo, { size: 19 }), _jsx("span", { style: { fontWeight: 600, fontSize: 13.5, letterSpacing: "-0.02em", color: "var(--text-0)" }, children: "Blackout" })] }), _jsx("div", { style: { flex: 1, overflowY: "auto", padding: "10px 8px", display: "flex", flexDirection: "column", gap: 2 }, children: GROUPS.map((group) => (_jsxs("div", { children: [_jsx("div", { style: {
                                fontSize: 10,
                                fontWeight: 600,
                                textTransform: "uppercase",
                                letterSpacing: "0.06em",
                                color: "var(--text-3)",
                                padding: "10px 10px 4px",
                            }, children: group.label }), group.tabs.map((t) => {
                            const isActive = t.id === active;
                            const Icon = t.icon;
                            return (_jsxs("div", { children: [_jsxs("button", { onClick: () => onSelect(t.id), style: {
                                            display: "flex",
                                            alignItems: "center",
                                            gap: 9,
                                            width: "100%",
                                            padding: "7px 10px",
                                            marginBottom: 2,
                                            border: "1px solid " + (isActive ? "var(--border)" : "transparent"),
                                            borderRadius: "var(--radius-control)",
                                            background: isActive ? "var(--bg-active)" : "transparent",
                                            color: isActive ? "var(--text-0)" : "var(--text-1)",
                                            textAlign: "left",
                                            cursor: "pointer",
                                            fontSize: 12.5,
                                            fontWeight: isActive ? 500 : 400,
                                        }, onMouseEnter: (e) => {
                                            if (!isActive)
                                                e.currentTarget.style.background = "var(--bg-hover)";
                                        }, onMouseLeave: (e) => {
                                            if (!isActive)
                                                e.currentTarget.style.background = "transparent";
                                        }, children: [_jsx(Icon, { size: 15, style: { color: isActive ? "var(--accent)" : undefined, flexShrink: 0 } }), t.label] }), t.id === "chats" && (_jsxs("div", { style: { margin: "0 0 6px 24px", paddingLeft: 8, borderLeft: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 1 }, children: [_jsxs("button", { onClick: () => {
                                                    startNewConversation();
                                                    onSelect("chats");
                                                }, style: {
                                                    display: "flex",
                                                    alignItems: "center",
                                                    gap: 6,
                                                    padding: "5px 8px",
                                                    border: "none",
                                                    background: "transparent",
                                                    color: "var(--text-3)",
                                                    textAlign: "left",
                                                    cursor: "pointer",
                                                    fontSize: 11.5,
                                                    borderRadius: "var(--radius-control)",
                                                }, onMouseEnter: (e) => (e.currentTarget.style.color = "var(--text-0)"), onMouseLeave: (e) => (e.currentTarget.style.color = "var(--text-3)"), children: [_jsx(IconPlus, { size: 11 }), "New conversation"] }), conversations.map((c) => {
                                                const isActiveConv = active === "chats" && c.id === activeId;
                                                return (_jsxs("div", { style: {
                                                        display: "flex",
                                                        alignItems: "center",
                                                        borderRadius: "var(--radius-control)",
                                                        background: isActiveConv ? "var(--bg-active)" : "transparent",
                                                    }, className: "bo-conv-row", onMouseEnter: (e) => {
                                                        if (!isActiveConv)
                                                            e.currentTarget.style.background = "var(--bg-hover)";
                                                    }, onMouseLeave: (e) => {
                                                        if (!isActiveConv)
                                                            e.currentTarget.style.background = "transparent";
                                                    }, children: [_jsx("button", { onClick: () => {
                                                                setActiveId(c.id);
                                                                onSelect("chats");
                                                            }, style: {
                                                                flex: 1,
                                                                minWidth: 0,
                                                                textAlign: "left",
                                                                padding: "5px 8px",
                                                                border: "none",
                                                                background: "transparent",
                                                                color: isActiveConv ? "var(--text-0)" : "var(--text-2)",
                                                                cursor: "pointer",
                                                                fontSize: 11.5,
                                                                whiteSpace: "nowrap",
                                                                overflow: "hidden",
                                                                textOverflow: "ellipsis",
                                                            }, children: c.title }), _jsx("button", { onClick: () => deleteConversation(c.id), className: "bo-conv-delete", title: "Delete conversation", style: {
                                                                flexShrink: 0,
                                                                padding: "4px 6px 4px 2px",
                                                                border: "none",
                                                                background: "transparent",
                                                                color: "var(--text-3)",
                                                                cursor: "pointer",
                                                                display: "flex",
                                                            }, children: _jsx(IconX, { size: 10 }) })] }, c.id));
                                            })] }))] }, t.id));
                        })] }, group.label))) })] }));
}
