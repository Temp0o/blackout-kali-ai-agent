import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { IconChevronLeft, IconSkill } from "../components/icons";
/**
 * Skills are plain Markdown files under skills/ (see src/main/skills/index.ts)
 * — directly editable here, or with any text editor on disk. No skill
 * synthesis from agent runs yet; that's a later increment on top of this
 * storage layer.
 */
export function SkillsPage() {
    const [skills, setSkills] = useState([]);
    const [selected, setSelected] = useState(null);
    const [draft, setDraft] = useState("");
    const [status, setStatus] = useState("");
    function refresh() {
        window.blackout?.listSkills().then(setSkills).catch(() => setSkills([]));
    }
    useEffect(refresh, []);
    function open(s) {
        setSelected(s);
        setDraft(s.instructions);
        setStatus("");
    }
    async function save() {
        if (!selected)
            return;
        setStatus("Saving…");
        try {
            await window.blackout.writeSkill(selected.id, draft);
            setSelected({ ...selected, instructions: draft });
            setStatus("Saved.");
            refresh();
        }
        catch (err) {
            setStatus(`Failed: ${err instanceof Error ? err.message : String(err)}`);
        }
    }
    if (selected) {
        const dirty = draft !== selected.instructions;
        return (_jsxs("div", { className: "bo-page", style: { maxWidth: 760, display: "flex", flexDirection: "column", height: "100%" }, children: [_jsxs("button", { onClick: () => setSelected(null), className: "bo-btn bo-btn-ghost", style: { padding: "4px 8px 4px 4px", marginBottom: 12, color: "var(--accent)", alignSelf: "flex-start" }, children: [_jsx(IconChevronLeft, { size: 14 }), " Back to Skills"] }), _jsxs("div", { style: { display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, marginBottom: 14 }, children: [_jsxs("div", { children: [_jsx("h2", { className: "bo-page-title", style: { marginBottom: 4 }, children: selected.name }), _jsx("p", { className: "bo-page-subtitle", children: selected.description || "No description." })] }), dirty && _jsx("span", { className: "bo-badge bo-badge-warn", children: "Unsaved changes" })] }), _jsx("textarea", { value: draft, onChange: (e) => setDraft(e.target.value), className: "bo-input bo-mono", style: { flex: 1, minHeight: 320, resize: "vertical", lineHeight: 1.6 } }), _jsxs("div", { style: { display: "flex", gap: 8, alignItems: "center", marginTop: 10 }, children: [_jsx("button", { onClick: save, disabled: !dirty, className: "bo-btn bo-btn-primary", children: "Save" }), status && _jsx("span", { style: { fontSize: 12, color: "var(--text-2)" }, children: status })] })] }));
    }
    return (_jsxs("div", { className: "bo-page", children: [_jsxs("div", { className: "bo-page-header", children: [_jsx("h2", { className: "bo-page-title", children: "Skills" }), _jsxs("p", { className: "bo-page-subtitle", children: ["Reusable, plain-Markdown procedures the agent can follow \u2014 directly editable here or on disk under", " ", _jsx("code", { className: "bo-mono", children: "skills/" }), "."] })] }), skills.length === 0 ? (_jsx("div", { className: "bo-empty", children: "No skills found." })) : (_jsx("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: skills.map((s) => (_jsxs("button", { onClick: () => open(s), className: "bo-card", style: { textAlign: "left", cursor: "pointer", display: "flex", gap: 10, alignItems: "flex-start" }, children: [_jsx(IconSkill, { size: 15, style: { color: "var(--accent)", marginTop: 2, flexShrink: 0 } }), _jsxs("div", { children: [_jsx("div", { style: { fontWeight: 600, fontSize: 13, color: "var(--text-0)" }, children: s.name }), _jsx("div", { style: { color: "var(--text-2)", fontSize: 12, marginTop: 2 }, children: s.description || "No description." })] })] }, s.id))) }))] }));
}
