import { useEffect, useState } from "react";
import type { Target, TargetScopeType } from "../../../shared/types";
import { IconPlus, IconServer, IconX } from "../components/icons";

const SCOPE_TYPES: { value: TargetScopeType; label: string; placeholder: string }[] = [
  { value: "host-network", label: "Host / network", placeholder: "e.g. 10.0.0.0/24 or host.example.com" },
  { value: "web-app", label: "Web application", placeholder: "e.g. https://app.staging.example.com" },
  { value: "active-directory", label: "Active Directory", placeholder: "e.g. corp.local domain, DC hostname" },
  { value: "wireless", label: "Wireless", placeholder: "e.g. SSID-X or a BSSID" },
  { value: "cloud", label: "Cloud environment", placeholder: "e.g. AWS account ID, a subscription name" },
  { value: "other", label: "Other", placeholder: "Whatever identifies it" },
];

export function TargetsPage() {
  const [targets, setTargets] = useState<Target[]>([]);
  const [name, setName] = useState("");
  const [scopeType, setScopeType] = useState<TargetScopeType>("host-network");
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
    await window.blackout.upsertTarget({ name: name.trim(), scopeType, scope: scope.trim(), notes: notes.trim() });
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
      scopeType: t.scopeType,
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
          A target is anything you're authorized to test this session — not just an IP. Pick what kind of
          thing it is below; the agent only executes commands you approve, so adding a target never starts a
          scan by itself.
        </p>
      </div>

      <div className="bo-section">
        <span className="bo-label">Add a target</span>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <label style={{ flex: "1 1 160px" }}>
              <span style={{ fontSize: 11, color: "var(--text-2)", display: "block", marginBottom: 4 }}>Name</span>
              <input className="bo-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. client-lab" />
            </label>
            <label style={{ flex: "1 1 180px" }}>
              <span style={{ fontSize: 11, color: "var(--text-2)", display: "block", marginBottom: 4 }}>Type</span>
              <select className="bo-input" value={scopeType} onChange={(e) => setScopeType(e.target.value as TargetScopeType)}>
                {SCOPE_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ flex: "1.4 1 240px" }}>
              <span style={{ fontSize: 11, color: "var(--text-2)", display: "block", marginBottom: 4 }}>Scope</span>
              <input
                className="bo-input"
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                placeholder={SCOPE_TYPES.find((t) => t.value === scopeType)?.placeholder}
              />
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
                    <span className="bo-badge">{SCOPE_TYPES.find((s) => s.value === t.scopeType)?.label ?? "Host / network"}</span>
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
