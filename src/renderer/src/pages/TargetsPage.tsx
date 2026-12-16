import { useEffect, useState } from "react";
import type { Target } from "../../../shared/types";

export function TargetsPage() {
  const [targets, setTargets] = useState<Target[]>([]);
  const [name, setName] = useState("");
  const [scope, setScope] = useState("");

  function refresh() {
    window.blackout?.listTargets().then(setTargets).catch(() => setTargets([]));
  }

  useEffect(refresh, []);

  async function add() {
    if (!name.trim()) return;
    await window.blackout.upsertTarget({ name: name.trim(), scope: scope.trim(), notes: "" });
    setName("");
    setScope("");
    refresh();
  }

  async function remove(id: string) {
    await window.blackout.deleteTarget(id);
    refresh();
  }

  return (
    <div style={{ padding: 24, maxWidth: 640 }}>
      <h2 style={{ margin: "0 0 4px" }}>Targets</h2>
      <p style={{ color: "var(--text-1)", margin: "0 0 16px" }}>
        Track in-scope hosts/networks for the current engagement (§5).
      </p>

      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name (e.g. client-lab)"
          style={inputStyle}
        />
        <input
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          placeholder="Scope (e.g. 10.0.0.0/24, SSID-X)"
          style={{ ...inputStyle, flex: 1.5 }}
        />
        <button onClick={add} style={buttonStyle}>
          Add
        </button>
      </div>

      {targets.length === 0 ? (
        <div style={{ color: "var(--text-2)", fontSize: 13 }}>No targets yet.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {targets.map((t) => (
            <div key={t.id} style={cardStyle}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <div style={{ fontWeight: 600, fontSize: 13.5 }}>{t.name}</div>
                <button onClick={() => remove(t.id)} style={removeStyle}>
                  Remove
                </button>
              </div>
              <div style={{ color: "var(--text-1)", fontSize: 12.5, marginTop: 4 }}>Scope: {t.scope || "—"}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  flex: 1,
  padding: "8px 12px",
  background: "var(--bg-2)",
  border: "1px solid var(--border)",
  borderRadius: "var(--radius)",
  color: "var(--text-0)",
  fontSize: 13.5,
};

const buttonStyle: React.CSSProperties = {
  padding: "0 16px",
  background: "var(--accent)",
  border: "none",
  borderRadius: "var(--radius)",
  color: "#fff",
  fontSize: 13.5,
  cursor: "pointer",
};

const cardStyle: React.CSSProperties = {
  border: "1px solid var(--border)",
  borderRadius: "var(--radius)",
  background: "var(--bg-1)",
  padding: 12,
};

const removeStyle: React.CSSProperties = {
  background: "transparent",
  border: "none",
  color: "var(--danger)",
  cursor: "pointer",
  fontSize: 12,
};
