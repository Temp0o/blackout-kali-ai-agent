import { useEffect, useState } from "react";
import type { Target, TargetScopeType } from "../../../shared/types";
import type { WifiNetworkDTO } from "../../../shared/ipc";
import type { WifiAdapter } from "../../../main/wifiAdapters";
import { IconPlus, IconRefresh, IconServer, IconX } from "../components/icons";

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

  const [wifiAdapters, setWifiAdapters] = useState<WifiAdapter[]>([]);
  const [wifiAdaptersError, setWifiAdaptersError] = useState<string | null>(null);
  const [wifiAdaptersLoaded, setWifiAdaptersLoaded] = useState(false);
  const [selectedIface, setSelectedIface] = useState("");
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanResults, setScanResults] = useState<WifiNetworkDTO[] | null>(null);
  const [selectedBssids, setSelectedBssids] = useState<Set<string>>(new Set());
  const [addingWireless, setAddingWireless] = useState(false);

  function refresh() {
    window.blackout?.listTargets().then(setTargets).catch(() => setTargets([]));
  }

  useEffect(refresh, []);

  async function loadWifiAdapters() {
    setWifiAdaptersError(null);
    try {
      const adapters = await window.blackout.listWifiAdapters();
      setWifiAdapters(adapters);
      if (adapters.length > 0 && !adapters.some((a) => a.iface === selectedIface)) {
        setSelectedIface(adapters[0].iface);
      }
    } catch (err) {
      setWifiAdapters([]);
      setWifiAdaptersError(err instanceof Error ? err.message : String(err));
    } finally {
      setWifiAdaptersLoaded(true);
    }
  }

  useEffect(() => {
    if (scopeType === "wireless" && !wifiAdaptersLoaded) {
      loadWifiAdapters();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeType]);

  async function scanWifi() {
    if (!selectedIface) return;
    setScanning(true);
    setScanError(null);
    try {
      const results = await window.blackout.wifiScan(selectedIface, 15);
      setScanResults(results);
      setSelectedBssids(new Set());
    } catch (err) {
      setScanError(err instanceof Error ? err.message : String(err));
    } finally {
      setScanning(false);
    }
  }

  function toggleBssid(bssid: string) {
    setSelectedBssids((prev) => {
      const next = new Set(prev);
      if (next.has(bssid)) next.delete(bssid);
      else next.add(bssid);
      return next;
    });
  }

  async function addSelectedWirelessTargets() {
    if (!scanResults || selectedBssids.size === 0) return;
    setAddingWireless(true);
    try {
      const selected = scanResults.filter((n) => selectedBssids.has(n.bssid));
      for (const net of selected) {
        const label = net.essid.trim() || `(hidden) ${net.bssid}`;
        const autoNote = `BSSID ${net.bssid} · channel ${net.channel} · ${net.privacy}`;
        const trimmedNotes = notes.trim();
        await window.blackout.upsertTarget({
          name: label,
          scopeType: "wireless",
          scope: net.essid.trim() || net.bssid,
          notes: trimmedNotes ? `${trimmedNotes} — ${autoNote}` : autoNote,
        });
      }
      setSelectedBssids(new Set());
      setScanResults(null);
      setNotes("");
      refresh();
    } finally {
      setAddingWireless(false);
    }
  }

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
            {scopeType !== "wireless" && (
              <label style={{ flex: "1.4 1 240px" }}>
                <span style={{ fontSize: 11, color: "var(--text-2)", display: "block", marginBottom: 4 }}>Scope</span>
                <input
                  className="bo-input"
                  value={scope}
                  onChange={(e) => setScope(e.target.value)}
                  placeholder={SCOPE_TYPES.find((t) => t.value === scopeType)?.placeholder}
                />
              </label>
            )}
          </div>
          <label>
            <span style={{ fontSize: 11, color: "var(--text-2)", display: "block", marginBottom: 4 }}>Notes (optional)</span>
            <input className="bo-input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Authorization reference, engagement window, anything worth remembering" />
          </label>

          {scopeType === "wireless" ? (
            <div className="bo-card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ fontSize: 11.5, color: "var(--text-2)" }}>
                A Wi-Fi access point isn't something you type an address for — scan for it with the Kali VM's
                Wi-Fi adapter and pick it from what's actually there.
              </div>

              {wifiAdaptersError ? (
                <div className="bo-empty" style={{ padding: 0, color: "var(--danger)" }}>
                  Couldn't list wireless interfaces: {wifiAdaptersError}
                </div>
              ) : wifiAdapters.length === 0 ? (
                <div className="bo-empty" style={{ padding: 0 }}>
                  No wireless interface found — make sure the Kali VM is running and the Wi-Fi adapter is
                  attached (see Settings → Kali VM).
                </div>
              ) : (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <select className="bo-input" style={{ flex: "1 1 180px" }} value={selectedIface} onChange={(e) => setSelectedIface(e.target.value)}>
                    {wifiAdapters.map((a) => (
                      <option key={a.iface} value={a.iface}>
                        {a.iface} ({a.mode})
                      </option>
                    ))}
                  </select>
                  <button onClick={loadWifiAdapters} className="bo-btn bo-btn-ghost" style={{ fontSize: 11.5 }}>
                    <IconRefresh size={12} /> Rescan interfaces
                  </button>
                </div>
              )}

              <div>
                <button onClick={scanWifi} disabled={scanning || !selectedIface} className="bo-btn bo-btn-primary">
                  {scanning ? "Scanning… (15s)" : scanResults ? "Scan again" : "Scan for networks"}
                </button>
              </div>

              {scanError && <div style={{ color: "var(--danger)", fontSize: 11.5 }}>Scan failed: {scanError}</div>}

              {scanning && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <span className="bo-skeleton" />
                  <span className="bo-skeleton" />
                  <span className="bo-skeleton" />
                </div>
              )}

              {!scanning && scanResults && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {scanResults.length === 0 ? (
                    <div className="bo-empty" style={{ padding: 0 }}>No networks found in range during the scan.</div>
                  ) : (
                    scanResults.map((net) => (
                      <label
                        key={net.bssid}
                        className="bo-card"
                        style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", padding: "8px 10px" }}
                      >
                        <input type="checkbox" checked={selectedBssids.has(net.bssid)} onChange={() => toggleBssid(net.bssid)} />
                        <span style={{ flex: 1, fontSize: 12.5, fontWeight: 600 }}>{net.essid.trim() || "(hidden)"}</span>
                        <span className="bo-mono" style={{ fontSize: 11, color: "var(--text-2)" }}>{net.bssid}</span>
                        <span className="bo-badge">
                          ch {net.channel} · {net.privacy} · {net.powerDbm != null ? `${net.powerDbm} dBm` : "— dBm"}
                        </span>
                      </label>
                    ))
                  )}
                </div>
              )}

              {scanResults && scanResults.length > 0 && (
                <div>
                  <button onClick={addSelectedWirelessTargets} disabled={addingWireless || selectedBssids.size === 0} className="bo-btn bo-btn-primary">
                    <IconPlus size={14} />
                    {addingWireless ? "Adding…" : `Add selected as targets (${selectedBssids.size})`}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div>
              <button onClick={add} className="bo-btn bo-btn-primary">
                <IconPlus size={14} />
                Add target
              </button>
            </div>
          )}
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
