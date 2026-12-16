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
      setStatus("Saved.");
      refresh();
    } catch (err) {
      setStatus(`Failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (selected) {
    return (
      <div className="bo-page" style={{ maxWidth: 760, display: "flex", flexDirection: "column", height: "100%" }}>
        <button onClick={() => setSelected(null)} className="bo-btn bo-btn-ghost" style={{ padding: "4px 8px 4px 4px", marginBottom: 12, color: "var(--accent)", alignSelf: "flex-start" }}>
          <IconChevronLeft size={14} /> Back to Skills
        </button>
        <h2 className="bo-page-title">{selected.name}</h2>
        <p className="bo-page-subtitle" style={{ marginBottom: 14 }}>{selected.description || "No description."}</p>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="bo-input bo-mono"
          style={{ flex: 1, minHeight: 320, resize: "vertical", lineHeight: 1.6 }}
        />
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 10 }}>
          <button onClick={save} className="bo-btn bo-btn-primary">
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
