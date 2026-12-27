import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState, useSyncExternalStore } from "react";
import { getState, setActiveId, setConversationProject, startNewConversation, subscribe } from "../agentStore";
import { IconChat, IconFolder, IconPlus, IconX } from "../components/icons";
/**
 * A project groups real Targets, Skills, and chat conversations under one
 * name and description -- it does not invent findings, assessments, or any
 * data the app doesn't actually track. Targets/Skills are backed by
 * projects.json via IPC (src/main/projects.ts); conversation tagging is
 * session-only, same as the conversations themselves (see agentStore.ts).
 */
export function ProjectsPage({ onNavigate }) {
    const { conversations } = useSyncExternalStore(subscribe, getState);
    const [projects, setProjects] = useState([]);
    const [targets, setTargets] = useState([]);
    const [skills, setSkills] = useState([]);
    const [selected, setSelected] = useState(null);
    const [name, setName] = useState("");
    const [description, setDescription] = useState("");
    function refresh() {
        window.blackout?.listProjects().then(setProjects).catch(() => setProjects([]));
    }
    useEffect(() => {
        refresh();
        window.blackout?.listTargets().then(setTargets).catch(() => setTargets([]));
        window.blackout?.listSkills().then(setSkills).catch(() => setSkills([]));
    }, []);
    async function create() {
        if (!name.trim())
            return;
        const created = await window.blackout.upsertProject({ name: name.trim(), description: description.trim(), targetIds: [], skillIds: [] });
        setName("");
        setDescription("");
        refresh();
        setSelected(created);
    }
    async function remove(id) {
        await window.blackout.deleteProject(id);
        if (selected?.id === id)
            setSelected(null);
        refresh();
    }
    async function toggleTarget(project, targetId) {
        const targetIds = project.targetIds.includes(targetId) ? project.targetIds.filter((id) => id !== targetId) : [...project.targetIds, targetId];
        const updated = await window.blackout.upsertProject({ id: project.id, name: project.name, description: project.description, targetIds, skillIds: project.skillIds });
        setSelected(updated);
        refresh();
    }
    async function toggleSkill(project, skillId) {
        const skillIds = project.skillIds.includes(skillId) ? project.skillIds.filter((id) => id !== skillId) : [...project.skillIds, skillId];
        const updated = await window.blackout.upsertProject({ id: project.id, name: project.name, description: project.description, targetIds: project.targetIds, skillIds });
        setSelected(updated);
        refresh();
    }
    if (selected) {
        return (_jsxs("div", { className: "bo-page", children: [_jsxs("div", { className: "bo-page-header", children: [_jsxs("div", { children: [_jsx("h2", { className: "bo-page-title", children: selected.name }), _jsx("p", { className: "bo-page-subtitle", children: selected.description || "No description." })] }), _jsxs("div", { className: "bo-page-actions", children: [_jsx("button", { onClick: () => setSelected(null), className: "bo-btn bo-btn-ghost", children: "Back" }), _jsx("button", { onClick: () => remove(selected.id), className: "bo-btn bo-btn-danger-outline", children: "Delete project" })] })] }), _jsxs("div", { className: "bo-section", children: [_jsxs("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }, children: [_jsx("span", { className: "bo-label", style: { marginBottom: 0 }, children: "Conversations in this project" }), _jsxs("button", { onClick: () => {
                                        startNewConversation(selected.id);
                                        onNavigate("chats");
                                    }, className: "bo-btn", style: { fontSize: 11.5, padding: "5px 10px" }, children: [_jsx(IconPlus, { size: 12 }), "New conversation"] })] }), conversations.filter((c) => c.projectId === selected.id).length === 0 ? (_jsx("div", { className: "bo-empty", style: { padding: 0 }, children: "No conversations tagged to this project yet." })) : (_jsx("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: conversations
                                .filter((c) => c.projectId === selected.id)
                                .map((c) => (_jsxs("div", { className: "bo-card", style: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 10px" }, children: [_jsxs("button", { onClick: () => {
                                            setActiveId(c.id);
                                            onNavigate("chats");
                                        }, style: { display: "flex", alignItems: "center", gap: 7, border: "none", background: "transparent", color: "var(--text-0)", cursor: "pointer", fontSize: 12.5, textAlign: "left", flex: 1, minWidth: 0 }, children: [_jsx(IconChat, { size: 12, style: { flexShrink: 0, color: "var(--text-3)" } }), _jsx("span", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: c.title })] }), _jsx("button", { onClick: () => setConversationProject(c.id, undefined), title: "Remove from project", className: "bo-btn bo-btn-ghost", style: { padding: "3px 5px", fontSize: 11 }, children: _jsx(IconX, { size: 11 }) })] }, c.id))) })), conversations.some((c) => c.projectId !== selected.id) && (_jsxs("div", { style: { marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)" }, children: [_jsx("span", { style: { fontSize: 11, color: "var(--text-3)", display: "block", marginBottom: 6 }, children: "Add an existing conversation" }), _jsx("div", { style: { display: "flex", flexWrap: "wrap", gap: 6 }, children: conversations
                                        .filter((c) => c.projectId !== selected.id)
                                        .map((c) => (_jsx("button", { onClick: () => setConversationProject(c.id, selected.id), className: "bo-pill", style: { fontSize: 11 }, children: c.title }, c.id))) })] }))] }), _jsxs("div", { className: "bo-section", children: [_jsx("span", { className: "bo-label", children: "Targets in this project" }), targets.length === 0 ? (_jsx("div", { className: "bo-empty", style: { padding: 0 }, children: "No targets exist yet. Add one on the Targets page first." })) : (_jsx("div", { style: { display: "flex", flexWrap: "wrap", gap: 8 }, children: targets.map((t) => {
                                const on = selected.targetIds.includes(t.id);
                                return (_jsx("button", { onClick: () => toggleTarget(selected, t.id), className: `bo-pill ${on ? "bo-pill-active" : ""}`, children: t.name }, t.id));
                            }) }))] }), _jsxs("div", { className: "bo-section", children: [_jsx("span", { className: "bo-label", children: "Skills in this project" }), skills.length === 0 ? (_jsx("div", { className: "bo-empty", style: { padding: 0 }, children: "No skills exist yet." })) : (_jsx("div", { style: { display: "flex", flexWrap: "wrap", gap: 8 }, children: skills.map((s) => {
                                const on = selected.skillIds.includes(s.id);
                                return (_jsx("button", { onClick: () => toggleSkill(selected, s.id), className: `bo-pill ${on ? "bo-pill-active" : ""}`, children: s.name }, s.id));
                            }) }))] })] }));
    }
    return (_jsxs("div", { className: "bo-page", children: [_jsx("div", { className: "bo-page-header", children: _jsxs("div", { children: [_jsx("h2", { className: "bo-page-title", children: "Projects" }), _jsx("p", { className: "bo-page-subtitle", children: "Group targets and skills under a named engagement." })] }) }), _jsx("div", { className: "bo-section", style: { borderColor: "rgba(56,189,248,0.25)", background: "rgba(56,189,248,0.05)" }, children: _jsxs("div", { style: { display: "flex", gap: 10, alignItems: "flex-start" }, children: [_jsx(IconFolder, { size: 15, style: { color: "var(--accent)", flexShrink: 0, marginTop: 1 } }), _jsxs("div", { style: { fontSize: 12, color: "var(--text-1)" }, children: [_jsx("strong", { style: { color: "var(--text-0)" }, children: "What a project is:" }), " a name and a folder, not a new data type. Opening a project lets you tag which existing Targets and Skills belong to one engagement, so you can find them together later \u2014 it doesn't track findings or run anything on its own."] })] }) }), _jsxs("div", { className: "bo-section", children: [_jsx("span", { className: "bo-label", children: "New project" }), _jsxs("div", { style: { display: "flex", gap: 8, flexWrap: "wrap" }, children: [_jsx("input", { className: "bo-input", value: name, onChange: (e) => setName(e.target.value), placeholder: "Project name", style: { flex: "1 1 160px" } }), _jsx("input", { className: "bo-input", value: description, onChange: (e) => setDescription(e.target.value), placeholder: "Description (optional)", style: { flex: "2 1 220px" } }), _jsxs("button", { onClick: create, className: "bo-btn bo-btn-primary", children: [_jsx(IconPlus, { size: 13 }), "Create"] })] })] }), projects.length === 0 ? (_jsx("div", { className: "bo-empty", children: "No projects yet." })) : (_jsx("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }, children: projects.map((p) => (_jsxs("button", { onClick: () => setSelected(p), className: "bo-card", style: { textAlign: "left", cursor: "pointer" }, children: [_jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }, children: [_jsx(IconFolder, { size: 14, style: { color: "var(--accent)" } }), _jsx("span", { style: { fontWeight: 600, fontSize: 13, color: "var(--text-0)" }, children: p.name })] }), _jsx("div", { style: { color: "var(--text-2)", fontSize: 12, marginBottom: 8 }, children: p.description || "No description." }), _jsxs("div", { style: { display: "flex", gap: 6 }, children: [_jsxs("span", { className: "bo-badge", children: [p.targetIds.length, " targets"] }), _jsxs("span", { className: "bo-badge", children: [p.skillIds.length, " skills"] })] })] }, p.id))) }))] }));
}
