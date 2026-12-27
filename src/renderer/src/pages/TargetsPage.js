import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { IconPlus, IconRefresh, IconServer, IconX } from "../components/icons";
const SCOPE_TYPES = [
    { value: "host-network", label: "Host / network", placeholder: "e.g. 10.0.0.0/24 or host.example.com" },
    { value: "web-app", label: "Web application", placeholder: "e.g. https://app.staging.example.com" },
    { value: "active-directory", label: "Active Directory", placeholder: "e.g. corp.local domain, DC hostname" },
    { value: "wireless", label: "Wi-Fi", placeholder: "e.g. SSID-X or a BSSID" },
    { value: "cloud", label: "Cloud environment", placeholder: "e.g. AWS account ID, a subscription name" },
    { value: "other", label: "Other", placeholder: "Whatever identifies it" },
];
export function TargetsPage() {
    const [targets, setTargets] = useState([]);
    const [name, setName] = useState("");
    const [scopeType, setScopeType] = useState("host-network");
    const [scope, setScope] = useState("");
    const [notes, setNotes] = useState("");
    const [sshFor, setSshFor] = useState(null);
    const [sshHost, setSshHost] = useState("");
    const [sshPort, setSshPort] = useState("22");
    const [sshUser, setSshUser] = useState("");
    const [sshPassword, setSshPassword] = useState("");
    const [wifiAdapters, setWifiAdapters] = useState([]);
    const [wifiAdaptersError, setWifiAdaptersError] = useState(null);
    const [wifiAdaptersLoaded, setWifiAdaptersLoaded] = useState(false);
    const [selectedIface, setSelectedIface] = useState("");
    const [scanning, setScanning] = useState(false);
    const [scanError, setScanError] = useState(null);
    const [scanResults, setScanResults] = useState(null);
    const [selectedBssids, setSelectedBssids] = useState(new Set());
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
        }
        catch (err) {
            setWifiAdapters([]);
            setWifiAdaptersError(err instanceof Error ? err.message : String(err));
        }
        finally {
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
        if (!selectedIface)
            return;
        setScanning(true);
        setScanError(null);
        try {
            const results = await window.blackout.wifiScan(selectedIface, 15);
            setScanResults(results);
            setSelectedBssids(new Set());
        }
        catch (err) {
            setScanError(err instanceof Error ? err.message : String(err));
        }
        finally {
            setScanning(false);
        }
    }
    function toggleBssid(bssid) {
        setSelectedBssids((prev) => {
            const next = new Set(prev);
            if (next.has(bssid))
                next.delete(bssid);
            else
                next.add(bssid);
            return next;
        });
    }
    async function addSelectedWirelessTargets() {
        if (!scanResults || selectedBssids.size === 0)
            return;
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
        }
        finally {
            setAddingWireless(false);
        }
    }
    async function add() {
        if (!name.trim())
            return;
        await window.blackout.upsertTarget({ name: name.trim(), scopeType, scope: scope.trim(), notes: notes.trim() });
        setName("");
        setScope("");
        setNotes("");
        refresh();
    }
    async function remove(id) {
        await window.blackout.deleteTarget(id);
        refresh();
    }
    function startSsh(t) {
        setSshFor(t.id);
        setSshHost(t.ssh?.host ?? "");
        setSshPort(String(t.ssh?.port ?? 22));
        setSshUser(t.ssh?.username ?? "");
        setSshPassword("");
    }
    async function saveSsh(t) {
        await window.blackout.upsertTarget({
            id: t.id,
            name: t.name,
            scopeType: t.scopeType,
            scope: t.scope,
            notes: t.notes,
            ssh: { host: sshHost.trim(), port: Number(sshPort) || 22, username: sshUser.trim(), password: sshPassword || undefined },
        });
        setSshFor(null);
        refresh();
    }
    return (_jsxs("div", { className: "bo-page", children: [_jsxs("div", { className: "bo-page-header", children: [_jsx("h2", { className: "bo-page-title", children: "Targets" }), _jsx("p", { className: "bo-page-subtitle", style: { maxWidth: 560 }, children: "A target is anything you're authorized to test this session \u2014 not just an IP. Pick what kind of thing it is below; the agent only executes commands you approve, so adding a target never starts a scan by itself." })] }), _jsxs("div", { className: "bo-section", children: [_jsx("span", { className: "bo-label", children: "Add a target" }), _jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 10 }, children: [_jsxs("div", { style: { display: "flex", gap: 10, flexWrap: "wrap" }, children: [_jsxs("label", { style: { flex: "1 1 160px" }, children: [_jsx("span", { style: { fontSize: 11, color: "var(--text-2)", display: "block", marginBottom: 4 }, children: "Name" }), _jsx("input", { className: "bo-input", value: name, onChange: (e) => setName(e.target.value), placeholder: "e.g. client-lab" })] }), _jsxs("label", { style: { flex: "1 1 180px" }, children: [_jsx("span", { style: { fontSize: 11, color: "var(--text-2)", display: "block", marginBottom: 4 }, children: "Type" }), _jsx("select", { className: "bo-input", value: scopeType, onChange: (e) => setScopeType(e.target.value), children: SCOPE_TYPES.map((t) => (_jsx("option", { value: t.value, children: t.label }, t.value))) })] }), scopeType !== "wireless" && (_jsxs("label", { style: { flex: "1.4 1 240px" }, children: [_jsx("span", { style: { fontSize: 11, color: "var(--text-2)", display: "block", marginBottom: 4 }, children: "Scope" }), _jsx("input", { className: "bo-input", value: scope, onChange: (e) => setScope(e.target.value), placeholder: SCOPE_TYPES.find((t) => t.value === scopeType)?.placeholder })] }))] }), _jsxs("label", { children: [_jsx("span", { style: { fontSize: 11, color: "var(--text-2)", display: "block", marginBottom: 4 }, children: "Notes (optional)" }), _jsx("input", { className: "bo-input", value: notes, onChange: (e) => setNotes(e.target.value), placeholder: "Authorization reference, engagement window, anything worth remembering" })] }), scopeType === "wireless" ? (_jsxs("div", { className: "bo-card", style: { display: "flex", flexDirection: "column", gap: 10 }, children: [_jsx("div", { style: { fontSize: 11.5, color: "var(--text-2)" }, children: "A Wi-Fi access point isn't something you type an address for \u2014 scan for it with the Kali VM's Wi-Fi adapter and pick it from what's actually there." }), wifiAdaptersError ? (_jsxs("div", { className: "bo-empty", style: { padding: 0, color: "var(--danger)" }, children: ["Couldn't list wireless interfaces: ", wifiAdaptersError] })) : wifiAdapters.length === 0 ? (_jsx("div", { className: "bo-empty", style: { padding: 0 }, children: "No wireless interface found \u2014 make sure the Kali VM is running and the Wi-Fi adapter is attached (see Settings \u2192 Kali VM)." })) : (_jsxs("div", { style: { display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }, children: [_jsx("select", { className: "bo-input", style: { flex: "1 1 180px" }, value: selectedIface, onChange: (e) => setSelectedIface(e.target.value), children: wifiAdapters.map((a) => (_jsxs("option", { value: a.iface, children: [a.iface, " (", a.mode, ")"] }, a.iface))) }), _jsxs("button", { onClick: loadWifiAdapters, className: "bo-btn bo-btn-ghost", style: { fontSize: 11.5 }, children: [_jsx(IconRefresh, { size: 12 }), " Rescan interfaces"] })] })), _jsx("div", { children: _jsx("button", { onClick: scanWifi, disabled: scanning || !selectedIface, className: "bo-btn bo-btn-primary", children: scanning ? "Scanning… (15s)" : scanResults ? "Scan again" : "Scan for networks" }) }), scanError && _jsxs("div", { style: { color: "var(--danger)", fontSize: 11.5 }, children: ["Scan failed: ", scanError] }), scanning && (_jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: [_jsx("span", { className: "bo-skeleton" }), _jsx("span", { className: "bo-skeleton" }), _jsx("span", { className: "bo-skeleton" })] })), !scanning && scanResults && (_jsx("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: scanResults.length === 0 ? (_jsx("div", { className: "bo-empty", style: { padding: 0 }, children: "No networks found in range during the scan." })) : (scanResults.map((net) => (_jsxs("label", { className: "bo-card", style: { display: "flex", alignItems: "center", gap: 10, cursor: "pointer", padding: "8px 10px" }, children: [_jsx("input", { type: "checkbox", checked: selectedBssids.has(net.bssid), onChange: () => toggleBssid(net.bssid) }), _jsx("span", { style: { flex: 1, fontSize: 12.5, fontWeight: 600 }, children: net.essid.trim() || "(hidden)" }), _jsx("span", { className: "bo-mono", style: { fontSize: 11, color: "var(--text-2)" }, children: net.bssid }), _jsxs("span", { className: "bo-badge", children: ["ch ", net.channel, " \u00B7 ", net.privacy, " \u00B7 ", net.powerDbm != null ? `${net.powerDbm} dBm` : "— dBm"] })] }, net.bssid)))) })), scanResults && scanResults.length > 0 && (_jsx("div", { children: _jsxs("button", { onClick: addSelectedWirelessTargets, disabled: addingWireless || selectedBssids.size === 0, className: "bo-btn bo-btn-primary", children: [_jsx(IconPlus, { size: 14 }), addingWireless ? "Adding…" : `Add selected as targets (${selectedBssids.size})`] }) }))] })) : (_jsx("div", { children: _jsxs("button", { onClick: add, className: "bo-btn bo-btn-primary", children: [_jsx(IconPlus, { size: 14 }), "Add target"] }) }))] })] }), targets.length === 0 ? (_jsx("div", { className: "bo-empty", children: "No targets yet." })) : (_jsx("div", { style: { display: "flex", flexDirection: "column", gap: 10 }, children: targets.map((t) => (_jsxs("div", { className: "bo-section", style: { marginBottom: 0 }, children: [_jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start" }, children: [_jsxs("div", { children: [_jsxs("div", { style: { display: "flex", alignItems: "center", gap: 8 }, children: [_jsx("span", { style: { fontWeight: 600, fontSize: 13.5 }, children: t.name }), _jsx("span", { className: "bo-badge", children: SCOPE_TYPES.find((s) => s.value === t.scopeType)?.label ?? "Host / network" }), t.ssh ? (_jsxs("span", { className: "bo-badge bo-badge-ok", children: [_jsx(IconServer, { size: 11 }), " SSH configured"] })) : (_jsx("span", { className: "bo-badge", children: "Local only" }))] }), _jsxs("div", { style: { color: "var(--text-1)", fontSize: 12, marginTop: 6 }, children: ["Scope: ", t.scope || "—"] }), t.notes && _jsx("div", { style: { color: "var(--text-2)", fontSize: 11.5, marginTop: 2 }, children: t.notes }), t.ssh && (_jsxs("div", { className: "bo-mono", style: { color: "var(--text-2)", fontSize: 11.5, marginTop: 2 }, children: [t.ssh.username, "@", t.ssh.host, ":", t.ssh.port ?? 22] }))] }), _jsxs("div", { style: { display: "flex", gap: 6, flexShrink: 0 }, children: [_jsx("button", { onClick: () => startSsh(t), className: "bo-btn bo-btn-ghost", style: { fontSize: 12 }, children: t.ssh ? "Edit SSH" : "Set SSH" }), _jsx("button", { onClick: () => remove(t.id), className: "bo-btn bo-btn-ghost", style: { fontSize: 12, color: "var(--danger)" }, children: _jsx(IconX, { size: 13 }) })] })] }), sshFor === t.id && (_jsxs("div", { className: "bo-card", style: { marginTop: 12 }, children: [_jsxs("div", { style: { display: "flex", gap: 6, flexWrap: "wrap" }, children: [_jsx("input", { className: "bo-input", value: sshHost, onChange: (e) => setSshHost(e.target.value), placeholder: "host", style: { flex: 1, minWidth: 100, fontSize: 12.5 } }), _jsx("input", { className: "bo-input", value: sshPort, onChange: (e) => setSshPort(e.target.value), placeholder: "port", style: { width: 70, fontSize: 12.5 } }), _jsx("input", { className: "bo-input", value: sshUser, onChange: (e) => setSshUser(e.target.value), placeholder: "username", style: { flex: 1, minWidth: 100, fontSize: 12.5 } }), _jsx("input", { className: "bo-input", type: "password", value: sshPassword, onChange: (e) => setSshPassword(e.target.value), placeholder: "password", style: { flex: 1, minWidth: 100, fontSize: 12.5 } })] }), _jsxs("div", { style: { display: "flex", gap: 8, marginTop: 10, justifyContent: "flex-end" }, children: [_jsx("button", { onClick: () => setSshFor(null), className: "bo-btn bo-btn-ghost", children: "Cancel" }), _jsx("button", { onClick: () => saveSsh(t), className: "bo-btn bo-btn-primary", children: "Save" })] })] }))] }, t.id))) }))] }));
}
