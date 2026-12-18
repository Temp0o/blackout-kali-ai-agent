import { useEffect, useState } from "react";
import type { Skill } from "../../../shared/types";
import { IconChevronLeft, IconSkill } from "../components/icons";

/**
 * Skills are plain Markdown files under skills/ (see src/main/skills/index.ts)
 * — directly editable here, or with any text editor on disk. No skill
 * synthesis from agent runs yet; that's a later increment on top of this
 * storage layer.
 */
export function SkillsPage() {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [selected, setSelected] = useState<Skill | null>(null);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");

  function refresh() {
    window.blackout?.listSkills().then(setSkills).catch(() => setSkills([]));
  }

  useEffect(refresh, []);

  function open(s: Skill) {
    setSelected(s);
    setDraft(s.instructions);
    setStatus("");
  }

  async function save() {
    if (!selected) return;
    setStatus("Saving…");
    try {
      await window.blackout.writeSkill(selected.id, draft);
      setSelected({ ...selected, instructions: draft });
      setStatus("Saved.");
      refresh();
    } catch (err) {
      setStatus(`Failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (selected) {
    const dirty = draft !== selected.instructions;
    return (
      <div className="bo-page" style={{ maxWidth: 760, display: "flex", flexDirection: "column", height: "100%" }}>
        <button onClick={() => setSelected(null)} className="bo-btn bo-btn-ghost" style={{ padding: "4px 8px 4px 4px", marginBottom: 12, color: "var(--accent)", alignSelf: "flex-start" }}>
          <IconChevronLeft size={14} /> Back to Skills
        </button>
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10, marginBottom: 14 }}>
          <div>
            <h2 className="bo-page-title" style={{ marginBottom: 4 }}>{selected.name}</h2>
            <p className="bo-page-subtitle">{selected.description || "No description."}</p>
          </div>
          {dirty && <span className="bo-badge bo-badge-warn">Unsaved changes</span>}
        </div>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="bo-input bo-mono"
          style={{ flex: 1, minHeight: 320, resize: "vertical", lineHeight: 1.6 }}
        />
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10 }}>
          <button onClick={save} disabled={!dirty} className="bo-btn bo-btn-primary">
            Save
          </button>
          {status && <span style={{ fontSize: 12, color: "var(--text-2)" }}>{status}</span>}
        </div>
      </div>
    );
  }

  return (
    <div className="bo-page">
      <div className="bo-page-header">
        <h2 className="bo-page-title">Skills</h2>
        <p className="bo-page-subtitle">
          Reusable, plain-Markdown procedures the agent can follow — directly editable here or on disk under{" "}
          <code className="bo-mono">skills/</code>.
        </p>
      </div>

      {skills.length === 0 ? (
        <div className="bo-empty">No skills found.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {skills.map((s) => (
            <button key={s.id} onClick={() => open(s)} className="bo-card" style={{ textAlign: "left", cursor: "pointer", display: "flex", gap: 10, alignItems: "flex-start" }}>
              <IconSkill size={15} style={{ color: "var(--accent)", marginTop: 2, flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 600, fontSize: 13, color: "var(--text-0)" }}>{s.name}</div>
                <div style={{ color: "var(--text-2)", fontSize: 12, marginTop: 2 }}>{s.description || "No description."}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
