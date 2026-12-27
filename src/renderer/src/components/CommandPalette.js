import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
import { startNewConversation } from "../agentStore";
import { ALL_TABS } from "./Sidebar";
import { IconPlus } from "./icons";
/** Ctrl/Cmd+K quick-jump palette — real navigation plus a couple of real
 *  actions (not stubbed), all run from this one list. */
export function CommandPalette({ open, onClose, onNavigate }) {
    const [query, setQuery] = useState("");
    const inputRef = useRef(null);
    useEffect(() => {
        if (open) {
            setQuery("");
            setTimeout(() => inputRef.current?.focus(), 30);
        }
    }, [open]);
    if (!open)
        return null;
    const actions = [
        {
            id: "new-conversation",
            label: "New conversation",
            icon: IconPlus,
            run: () => {
                startNewConversation();
                onNavigate("chats");
            },
        },
    ];
    const pages = ALL_TABS.map((t) => ({ id: t.id, label: t.label, icon: t.icon, run: () => onNavigate(t.id) }));
    const entries = [...actions, ...pages];
    const filtered = entries.filter((e) => e.label.toLowerCase().includes(query.toLowerCase()));
    return (_jsx("div", { style: {
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.6)",
            zIndex: 50,
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "center",
            paddingTop: "12vh",
        }, onClick: onClose, children: _jsxs("div", { style: {
                width: 460,
                maxWidth: "92vw",
                background: "var(--bg-panel)",
                border: "1px solid var(--border-strong)",
                borderRadius: "var(--radius-modal)",
                overflow: "hidden",
                boxShadow: "var(--shadow-float)",
                animation: "bo-pop 150ms var(--ease)",
            }, onClick: (e) => e.stopPropagation(), children: [_jsx("div", { style: { padding: 12, borderBottom: "1px solid var(--border)" }, children: _jsx("input", { ref: inputRef, className: "bo-input", value: query, onChange: (e) => setQuery(e.target.value), placeholder: "Jump to a page...", onKeyDown: (e) => {
                            if (e.key === "Escape")
                                onClose();
                            if (e.key === "Enter" && filtered[0]) {
                                filtered[0].run();
                                onClose();
                            }
                        } }) }), _jsxs("div", { style: { maxHeight: 300, overflowY: "auto", padding: 6 }, children: [filtered.length === 0 && _jsx("div", { className: "bo-empty", style: { textAlign: "center" }, children: "No match." }), filtered.map((t) => {
                            const Icon = t.icon;
                            return (_jsx("div", { onClick: () => {
                                    t.run();
                                    onClose();
                                }, style: {
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    padding: "8px 10px",
                                    borderRadius: "var(--radius-control)",
                                    cursor: "pointer",
                                    color: "var(--text-1)",
                                    fontSize: 12.5,
                                }, onMouseEnter: (e) => {
                                    e.currentTarget.style.background = "var(--bg-hover)";
                                    e.currentTarget.style.color = "var(--text-0)";
                                }, onMouseLeave: (e) => {
                                    e.currentTarget.style.background = "transparent";
                                    e.currentTarget.style.color = "var(--text-1)";
                                }, children: _jsxs("span", { style: { display: "flex", alignItems: "center", gap: 9 }, children: [_jsx(Icon, { size: 14 }), t.label] }) }, t.id));
                        })] })] }) }));
}
