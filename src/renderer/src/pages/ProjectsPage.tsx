import { useEffect, useState, useSyncExternalStore } from "react";
import type { Project, Skill, Target } from "../../../shared/types";
import { getState, setActiveId, setConversationProject, startNewConversation, subscribe } from "../agentStore";
import type { TabId } from "../components/Sidebar";
import { IconChat, IconFolder, IconPlus, IconX } from "../components/icons";

/**
 * A project groups real Targets, Skills, and chat conversations under one
 * name and description -- it does not invent findings, assessments, or any
 * data the app doesn't actually track. Targets/Skills are backed by
 * projects.json via IPC (src/main/projects.ts); conversation tagging is
 * session-only, same as the conversations themselves (see agentStore.ts).
 */
export function ProjectsPage({ onNavigate }: { onNavigate: (t: TabId) => void }) {
  const { conversations } = useSyncExternalStore(subscribe, getState);
  const [projects, setProjects] = useState<Project[]>([]);
  const [targets, setTargets] = useState<Target[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [selected, setSelected] = useState<Project | null>(null);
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
    if (!name.trim()) return;
    const created = await window.blackout.upsertProject({ name: name.trim(), description: description.trim(), targetIds: [], skillIds: [] });
    setName("");
    setDescription("");
    refresh();
    setSelected(created);
  }

  async function remove(id: string) {
    await window.blackout.deleteProject(id);
    if (selected?.id === id) setSelected(null);
    refresh();
  }

  async function toggleTarget(project: Project, targetId: string) {
    const targetIds = project.targetIds.includes(targetId) ? project.targetIds.filter((id) => id !== targetId) : [...project.targetIds, targetId];
    const updated = await window.blackout.upsertProject({ id: project.id, name: project.name, description: project.description, targetIds, skillIds: project.skillIds });
    setSelected(updated);
    refresh();
  }

  async function toggleSkill(project: Project, skillId: string) {
    const skillIds = project.skillIds.includes(skillId) ? project.skillIds.filter((id) => id !== skillId) : [...project.skillIds, skillId];
    const updated = await window.blackout.upsertProject({ id: project.id, name: project.name, description: project.description, targetIds: project.targetIds, skillIds });
    setSelected(updated);
    refresh();
  }

  if (selected) {
    return (
      <div className="bo-page">
        <div className="bo-page-header">
          <div>
            <h2 className="bo-page-title">{selected.name}</h2>
            <p className="bo-page-subtitle">{selected.description || "No description."}</p>
          </div>
          <div className="bo-page-actions">
            <button onClick={() => setSelected(null)} className="bo-btn bo-btn-ghost">
              Back
            </button>
            <button onClick={() => remove(selected.id)} className="bo-btn bo-btn-danger-outline">
              Delete project
            </button>
          </div>
        </div>

        <div className="bo-section">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
            <span className="bo-label" style={{ marginBottom: 0 }}>
              Conversations in this project
            </span>
            <button
              onClick={() => {
                startNewConversation(selected.id);
                onNavigate("chats");
              }}
              className="bo-btn"
              style={{ fontSize: 11.5, padding: "5px 10px" }}
            >
              <IconPlus size={12} />
              New conversation
            </button>
          </div>
          {conversations.filter((c) => c.projectId === selected.id).length === 0 ? (
            <div className="bo-empty" style={{ padding: 0 }}>
              No conversations tagged to this project yet.
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {conversations
                .filter((c) => c.projectId === selected.id)
                .map((c) => (
                  <div key={c.id} className="bo-card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 10px" }}>
                    <button
                      onClick={() => {
                        setActiveId(c.id);
                        onNavigate("chats");
                      }}
                      style={{ display: "flex", alignItems: "center", gap: 7, border: "none", background: "transparent", color: "var(--text-0)", cursor: "pointer", fontSize: 12.5, textAlign: "left", flex: 1, minWidth: 0 }}
                    >
                      <IconChat size={12} style={{ flexShrink: 0, color: "var(--text-3)" }} />
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.title}</span>
                    </button>
                    <button
                      onClick={() => setConversationProject(c.id, undefined)}
                      title="Remove from project"
                      className="bo-btn bo-btn-ghost"
                      style={{ padding: "3px 5px", fontSize: 11 }}
                    >
                      <IconX size={11} />
                    </button>
                  </div>
                ))}
            </div>
          )}
          {conversations.some((c) => c.projectId !== selected.id) && (
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid var(--border)" }}>
              <span style={{ fontSize: 11, color: "var(--text-3)", display: "block", marginBottom: 6 }}>Add an existing conversation</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {conversations
                  .filter((c) => c.projectId !== selected.id)
                  .map((c) => (
                    <button key={c.id} onClick={() => setConversationProject(c.id, selected.id)} className="bo-pill" style={{ fontSize: 11 }}>
                      {c.title}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>

        <div className="bo-section">
          <span className="bo-label">Targets in this project</span>
          {targets.length === 0 ? (
            <div className="bo-empty" style={{ padding: 0 }}>
              No targets exist yet. Add one on the Targets page first.
            </div>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {targets.map((t) => {
                const on = selected.targetIds.includes(t.id);
                return (
                  <button key={t.id} onClick={() => toggleTarget(selected, t.id)} className={`bo-pill ${on ? "bo-pill-active" : ""}`}>
                    {t.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="bo-section">
          <span className="bo-label">Skills in this project</span>
          {skills.length === 0 ? (
            <div className="bo-empty" style={{ padding: 0 }}>
              No skills exist yet.
            </div>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {skills.map((s) => {
                const on = selected.skillIds.includes(s.id);
                return (
                  <button key={s.id} onClick={() => toggleSkill(selected, s.id)} className={`bo-pill ${on ? "bo-pill-active" : ""}`}>
                    {s.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bo-page">
      <div className="bo-page-header">
        <div>
          <h2 className="bo-page-title">Projects</h2>
          <p className="bo-page-subtitle">Group targets and skills under a named engagement.</p>
        </div>
      </div>

      <div className="bo-section" style={{ borderColor: "rgba(56,189,248,0.25)", background: "rgba(56,189,248,0.05)" }}>
        <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
          <IconFolder size={15} style={{ color: "var(--accent)", flexShrink: 0, marginTop: 1 }} />
          <div style={{ fontSize: 12, color: "var(--text-1)" }}>
            <strong style={{ color: "var(--text-0)" }}>What a project is:</strong> a name and a folder, not a
            new data type. Opening a project lets you tag which existing Targets and Skills belong to one
            engagement, so you can find them together later — it doesn't track findings or run anything on
            its own.
          </div>
        </div>
      </div>

      <div className="bo-section">
        <span className="bo-label">New project</span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input className="bo-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Project name" style={{ flex: "1 1 160px" }} />
          <input className="bo-input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (optional)" style={{ flex: "2 1 220px" }} />
          <button onClick={create} className="bo-btn bo-btn-primary">
            <IconPlus size={13} />
            Create
          </button>
        </div>
      </div>

      {projects.length === 0 ? (
        <div className="bo-empty">No projects yet.</div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
          {projects.map((p) => (
            <button key={p.id} onClick={() => setSelected(p)} className="bo-card" style={{ textAlign: "left", cursor: "pointer" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <IconFolder size={14} style={{ color: "var(--accent)" }} />
                <span style={{ fontWeight: 600, fontSize: 13, color: "var(--text-0)" }}>{p.name}</span>
              </div>
              <div style={{ color: "var(--text-2)", fontSize: 12, marginBottom: 8 }}>{p.description || "No description."}</div>
              <div style={{ display: "flex", gap: 6 }}>
                <span className="bo-badge">{p.targetIds.length} targets</span>
                <span className="bo-badge">{p.skillIds.length} skills</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
