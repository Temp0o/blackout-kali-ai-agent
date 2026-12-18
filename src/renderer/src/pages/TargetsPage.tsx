import { useEffect, useState } from "react";
import type { Target } from "../../../shared/types";
import { IconPlus, IconServer, IconX } from "../components/icons";

export function TargetsPage() {
  const [targets, setTargets] = useState<Target[]>([]);
  const [name, setName] = useState("");
  const [scope, setScope] = useState("");
  const [notes, setNotes] = useState("");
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
    await window.blackout.upsertTarget({ name: name.trim(), scope: scope.trim(), notes: notes.trim() });
    setName("");
    setScope("");
    setNotes("");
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
      ssh: { host: sshHost.trim(), port: Number(sshPort) || 22, username: sshUser.trim(), password: sshPassword || undefined },
    } as Target);
    setSshFor(null);
    refresh();
  }

  return (
    <div className="bo-page">
      <div className="bo-page-header">
        <h2 className="bo-page-title">Targets</h2>
        <p className="bo-page-subtitle" style={{ maxWidth: 560 }}>
          A target is a host or network you're authorized to test against this session. Add SSH details to
          run agent commands against it over SSH instead of the local host.
        </p>
      </div>

      <div className="bo-section" style={{ borderColor: "rgba(16,185,129,0.28)", background: "rgba(16,185,129,0.05)" }}>
        <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
          <IconServer size={15} style={{ color: "var(--ok)", flexShrink: 0, marginTop: 1 }} />
          <div style={{ fontSize: 12, color: "var(--text-1)" }}>
            <strong style={{ color: "var(--text-0)" }}>What counts as scope:</strong> an IP, a CIDR range
            (e.g. <code className="bo-mono">10.0.0.0/24</code>), a hostname, or a Wi-Fi SSID you have
            explicit written authorization to test. The agent only executes commands you approve — adding a
            target here does not start any scan by itself.
          </div>
        </div>
      </div>

      <div className="bo-section">
        <span className="bo-label">Add a target</span>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <label style={{ flex: "1 1 180px" }}>
              <span style={{ fontSize: 11, color: "var(--text-2)", display: "block", marginBottom: 4 }}>Name</span>
              <input className="bo-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. client-lab" />
            </label>
            <label style={{ flex: "1.4 1 240px" }}>
              <span style={{ fontSize: 11, color: "var(--text-2)", display: "block", marginBottom: 4 }}>Scope</span>
              <input className="bo-input" value={scope} onChange={(e) => setScope(e.target.value)} placeholder="e.g. 10.0.0.0/24 or SSID-X" />
            </label>
          </div>
          <label>
            <span style={{ fontSize: 11, color: "var(--text-2)", display: "block", marginBottom: 4 }}>Notes (optional)</span>
            <input className="bo-input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Authorization reference, engagement window, anything worth remembering" />
          </label>
          <div>
            <button onClick={add} className="bo-btn bo-btn-primary">
              <IconPlus size={14} />
              Add target
            </button>
          </div>
        </div>
      </div>

      {targets.length === 0 ? (
        <div className="bo-empty">No targets yet.</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {targets.map((t) => (
            <div key={t.id} className="bo-section" style={{ marginBottom: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontWeight: 600, fontSize: 13.5 }}>{t.name}</span>
                    {t.ssh ? (
                      <span className="bo-badge bo-badge-ok">
                        <IconServer size={11} /> SSH configured
                      </span>
                    ) : (
                      <span className="bo-badge">Local only</span>
                    )}
                  </div>
                  <div style={{ color: "var(--text-1)", fontSize: 12, marginTop: 6 }}>Scope: {t.scope || "—"}</div>
                  {t.notes && <div style={{ color: "var(--text-2)", fontSize: 11.5, marginTop: 2 }}>{t.notes}</div>}
                  {t.ssh && (
                    <div className="bo-mono" style={{ color: "var(--text-2)", fontSize: 11.5, marginTop: 2 }}>
                      {t.ssh.username}@{t.ssh.host}:{t.ssh.port ?? 22}
                    </div>
                  )}
                </div>
                <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                  <button onClick={() => startSsh(t)} className="bo-btn bo-btn-ghost" style={{ fontSize: 12 }}>
                    {t.ssh ? "Edit SSH" : "Set SSH"}
                  </button>
                  <button onClick={() => remove(t.id)} className="bo-btn bo-btn-ghost" style={{ fontSize: 12, color: "var(--danger)" }}>
                    <IconX size={13} />
                  </button>
                </div>
              </div>

              {sshFor === t.id && (
                <div className="bo-card" style={{ marginTop: 12 }}>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <input className="bo-input" value={sshHost} onChange={(e) => setSshHost(e.target.value)} placeholder="host" style={{ flex: 1, minWidth: 100, fontSize: 12.5 }} />
                    <input className="bo-input" value={sshPort} onChange={(e) => setSshPort(e.target.value)} placeholder="port" style={{ width: 70, fontSize: 12.5 }} />
                    <input className="bo-input" value={sshUser} onChange={(e) => setSshUser(e.target.value)} placeholder="username" style={{ flex: 1, minWidth: 100, fontSize: 12.5 }} />
                    <input
                      className="bo-input"
                      type="password"
                      value={sshPassword}
                      onChange={(e) => setSshPassword(e.target.value)}
                      placeholder="password"
                      style={{ flex: 1, minWidth: 100, fontSize: 12.5 }}
                    />
                  </div>
                  <div style={{ display: "flex", gap: 8, marginTop: 10, justifyContent: "flex-end" }}>
                    <button onClick={() => setSshFor(null)} className="bo-btn bo-btn-ghost">
                      Cancel
                    </button>
                    <button onClick={() => saveSsh(t)} className="bo-btn bo-btn-primary">
                      Save
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
