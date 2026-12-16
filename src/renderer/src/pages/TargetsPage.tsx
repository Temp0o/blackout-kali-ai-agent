import { useEffect, useState } from "react";
import type { Target } from "../../../shared/types";

export function TargetsPage() {
  const [targets, setTargets] = useState<Target[]>([]);
  const [name, setName] = useState("");
  const [scope, setScope] = useState("");
  const [sshFor, setSshFor] = useState<string | null>(null);
  const [sshHost, setSshHost] = useState("");
  const [sshPort, setSshPort] = useState("22");
  const [sshUser, setSshUser] = useState("");
  const [sshPassword, setSshPassword] = useState("");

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

  function startSsh(t: Target) {
    setSshFor(t.id);
    setSshHost(t.ssh?.host ?? "");
    setSshPort(String(t.ssh?.port ?? 22));
    setSshUser(t.ssh?.username ?? "");
    setSshPassword("");
  }

  async function saveSsh(t: Target) {
    await window.blackout.upsertTarget({
      id: t.id,
      name: t.name,
      scope: t.scope,
      notes: t.notes,
      ssh: {
        host: sshHost.trim(),
        port: Number(sshPort) || 22,
        username: sshUser.trim(),
        password: sshPassword || undefined,
      },
    } as Target);
    setSshFor(null);
    refresh();
  }

  return (
    <div style={{ padding: 24, maxWidth: 640 }}>
      <h2 style={{ margin: "0 0 4px" }}>Targets</h2>
      <p style={{ color: "var(--text-1)", margin: "0 0 16px" }}>
        Track in-scope hosts/networks for the current engagement. Add SSH details to run agent
        commands against this target over SSH instead of the local host (§5/§10).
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
                <div style={{ display: "flex", gap: 10 }}>
                  <button onClick={() => startSsh(t)} style={linkStyle}>
                    {t.ssh ? "Edit SSH" : "Set SSH"}
                  </button>
                  <button onClick={() => remove(t.id)} style={removeStyle}>
                    Remove
                  </button>
                </div>
              </div>
              <div style={{ color: "var(--text-1)", fontSize: 12.5, marginTop: 4 }}>Scope: {t.scope || "—"}</div>
              {t.ssh && (
                <div style={{ color: "var(--text-2)", fontSize: 11.5, marginTop: 2 }}>
                  SSH: {t.ssh.username}@{t.ssh.host}:{t.ssh.port ?? 22}
                </div>
              )}

              {sshFor === t.id && (
                <div style={{ marginTop: 10, display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <input value={sshHost} onChange={(e) => setSshHost(e.target.value)} placeholder="host" style={smallInput} />
                  <input value={sshPort} onChange={(e) => setSshPort(e.target.value)} placeholder="port" style={{ ...smallInput, width: 60 }} />
                  <input value={sshUser} onChange={(e) => setSshUser(e.target.value)} placeholder="username" style={smallInput} />
                  <input
                    type="password"
                    value={sshPassword}
                    onChange={(e) => setSshPassword(e.target.value)}
                    placeholder="password"
                    style={smallInput}
                  />
                  <button onClick={() => saveSsh(t)} style={buttonStyle}>
                    Save
                  </button>
                  <button onClick={() => setSshFor(null)} style={linkStyle}>
                    Cancel
                  </button>
                </div>
              )}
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

const smallInput: React.CSSProperties = {
  flex: 1,
  minWidth: 90,
  padding: "6px 8px",
  background: "var(--bg-2)",
  border: "1px solid var(--border)",
  borderRadius: "var(--radius)",
  color: "var(--text-0)",
  fontSize: 12.5,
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

const linkStyle: React.CSSProperties = {
  background: "transparent",
  border: "none",
  color: "var(--accent)",
  cursor: "pointer",
  fontSize: 12,
};
