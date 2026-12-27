import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
const BACKEND_OPTIONS = [
    { kind: "ollama", label: "Ollama (local)", defaultUrl: "http://127.0.0.1:11434" },
    { kind: "llamacpp", label: "llama.cpp server (local)", defaultUrl: "http://127.0.0.1:8080" },
    { kind: "lmstudio", label: "LM Studio (local)", defaultUrl: "http://127.0.0.1:1234" },
    { kind: "openai-compatible", label: "Remote API (OpenAI-compatible)", defaultUrl: "https://api.openai.com" },
];
export function SettingsPage() {
    const [info, setInfo] = useState(null);
    const [infoError, setInfoError] = useState(null);
    const [provider, setProvider] = useState(null);
    const [models, setModels] = useState([]);
    const [status, setStatus] = useState("");
    const [advice, setAdvice] = useState(null);
    const [embedding, setEmbedding] = useState(null);
    const [embeddingModels, setEmbeddingModels] = useState([]);
    const [indexStatus, setIndexStatus] = useState("");
    const [indexBusy, setIndexBusy] = useState(false);
    const [pullStatus, setPullStatus] = useState({});
    const [pullBusy, setPullBusy] = useState(null);
    const [requireApproval, setRequireApprovalState] = useState(true);
    const [wifiScopeGuard, setWifiScopeGuardState] = useState(true);
    const [wifiAdapters, setWifiAdapters] = useState([]);
    const [wifiAdaptersError, setWifiAdaptersError] = useState(null);
    const [wifiInterface, setWifiInterfaceState] = useState("");
    const [monitorBusy, setMonitorBusy] = useState(false);
    const [monitorStatus, setMonitorStatus] = useState("");
    const [tab, setTab] = useState("general");
    const [kaliVmConfig, setKaliVmConfig] = useState(null);
    const [kaliVmEditing, setKaliVmEditing] = useState(false);
    const [kaliVmVmxPath, setKaliVmVmxPath] = useState("");
    const [kaliVmUsername, setKaliVmUsername] = useState("");
    const [kaliVmPassword, setKaliVmPassword] = useState("");
    const [kaliVmrunPath, setKaliVmrunPath] = useState("");
    const [kaliVmAdvancedOpen, setKaliVmAdvancedOpen] = useState(false);
    const [kaliVmSaveStatus, setKaliVmSaveStatus] = useState(null);
    const [kaliVmStatus, setKaliVmStatus] = useState(null);
    const [kaliVmStarting, setKaliVmStarting] = useState(false);
    const [kaliVmProgress, setKaliVmProgress] = useState(null);
    const [kaliVmError, setKaliVmError] = useState(null);
    const kaliVmStartingRef = useRef(false);
    function refreshAdvisor() {
        window.blackout?.advisorRecommend().then(setAdvice).catch(() => setAdvice(null));
    }
    useEffect(() => {
        if (!window.blackout) {
            setInfoError("The app bridge (window.blackout) isn't available — this page only works inside the real Electron app.");
            return;
        }
        window.blackout
            .getSystemInfo()
            .then(setInfo)
            .catch((err) => setInfoError(err instanceof Error ? err.message : String(err)));
        window.blackout
            ?.getSettings()
            .then((s) => {
            setProvider(s.provider);
            setEmbedding(s.embedding);
            setRequireApprovalState(s.requireApproval);
            setWifiScopeGuardState(s.wifiScopeGuard);
            setWifiInterfaceState(s.wifiInterface ?? "");
        })
            .catch(() => { });
        refreshAdvisor();
        refreshWifiAdapters();
        refreshKaliVmConfig();
        window.blackout
            ?.kaliVmStatus()
            .then(setKaliVmStatus)
            .catch(() => { });
    }, []);
    useEffect(() => {
        const unsubscribe = window.blackout?.onKaliVmProgress((message) => setKaliVmProgress(message));
        return () => unsubscribe?.();
    }, []);
    useEffect(() => {
        const interval = setInterval(() => {
            if (kaliVmStartingRef.current)
                return;
            window.blackout
                ?.kaliVmStatus()
                .then(setKaliVmStatus)
                .catch(() => { });
        }, 5000);
        return () => clearInterval(interval);
    }, []);
    function refreshKaliVmConfig() {
        window.blackout
            ?.kaliVmGetConfig()
            .then((config) => {
            setKaliVmConfig(config);
            if (config) {
                setKaliVmVmxPath(config.vmxPath);
                setKaliVmUsername(config.guestUsername);
                setKaliVmrunPath(config.vmrunPath ?? "");
            }
            else {
                setKaliVmEditing(true);
            }
        })
            .catch(() => { });
    }
    async function pickKaliVmxFile() {
        try {
            const path = await window.blackout?.pickFile([{ name: "VMware VM", extensions: ["vmx"] }]);
            if (path)
                setKaliVmVmxPath(path);
        }
        catch (err) {
            setKaliVmSaveStatus(`Couldn't open file picker: ${err instanceof Error ? err.message : String(err)}`);
        }
    }
    async function saveKaliVmConfig() {
        setKaliVmSaveStatus("Saving…");
        try {
            await window.blackout?.kaliVmSetConfig({
                vmxPath: kaliVmVmxPath,
                guestUsername: kaliVmUsername || "kali",
                guestPassword: kaliVmPassword || undefined,
                vmrunPath: kaliVmrunPath || undefined,
            });
            setKaliVmPassword("");
            setKaliVmSaveStatus(null);
            setKaliVmEditing(false);
            refreshKaliVmConfig();
        }
        catch (err) {
            setKaliVmSaveStatus(`Failed to save: ${err instanceof Error ? err.message : String(err)}`);
        }
    }
    async function startKaliVm() {
        setKaliVmStarting(true);
        kaliVmStartingRef.current = true;
        setKaliVmError(null);
        setKaliVmProgress("Starting the Kali VM…");
        try {
            const result = await window.blackout.kaliVmStart();
            setKaliVmStatus(result);
            if (result.state === "error")
                setKaliVmError(result.message ?? "Failed to start the VM.");
        }
        catch (err) {
            setKaliVmError(err instanceof Error ? err.message : String(err));
        }
        finally {
            setKaliVmStarting(false);
            kaliVmStartingRef.current = false;
            setKaliVmProgress(null);
        }
    }
    async function stopKaliVm() {
        setKaliVmError(null);
        try {
            await window.blackout.kaliVmStop();
            const result = await window.blackout.kaliVmStatus();
            setKaliVmStatus(result);
        }
        catch (err) {
            setKaliVmError(err instanceof Error ? err.message : String(err));
        }
    }
    function refreshWifiAdapters() {
        window.blackout
            ?.listWifiAdapters()
            .then((adapters) => {
            setWifiAdapters(adapters);
            setWifiAdaptersError(null);
        })
            .catch((err) => setWifiAdaptersError(err instanceof Error ? err.message : String(err)));
    }
    async function toggleRequireApproval(next) {
        setRequireApprovalState(next);
        await window.blackout?.setRequireApproval(next);
    }
    async function toggleWifiScopeGuard(next) {
        setWifiScopeGuardState(next);
        await window.blackout?.setWifiScopeGuard(next);
    }
    async function saveWifiInterface(iface) {
        setWifiInterfaceState(iface);
        await window.blackout?.setWifiInterface(iface || undefined);
    }
    async function toggleMonitorMode(enable) {
        if (!wifiInterface)
            return;
        setMonitorBusy(true);
        setMonitorStatus(enable ? "Starting monitor mode…" : "Stopping monitor mode…");
        try {
            const output = await window.blackout.setMonitorMode(wifiInterface, enable);
            setMonitorStatus(output || (enable ? "Monitor mode started." : "Monitor mode stopped."));
            refreshWifiAdapters();
        }
        catch (err) {
            setMonitorStatus(`Failed: ${err instanceof Error ? err.message : String(err)}`);
        }
        finally {
            setMonitorBusy(false);
        }
    }
    async function pullModel(tag) {
        setPullBusy(tag);
        setPullStatus((s) => ({ ...s, [tag]: "Pulling… this can take a while for a large model." }));
        try {
            const result = await window.blackout.pullOllamaModel(tag);
            setPullStatus((s) => ({ ...s, [tag]: result.ok ? "Pulled." : `Failed: ${result.output.slice(-300)}` }));
            if (result.ok)
                refreshAdvisor();
        }
        catch (err) {
            setPullStatus((s) => ({ ...s, [tag]: `Failed: ${err instanceof Error ? err.message : String(err)}` }));
        }
        finally {
            setPullBusy(null);
        }
    }
    async function refreshEmbeddingModels() {
        try {
            setEmbeddingModels(await window.blackout.listEmbeddingModels());
        }
        catch {
            setEmbeddingModels([]);
        }
    }
    async function saveEmbedding(next) {
        setEmbedding(next);
        await window.blackout.setEmbeddingConfig(next);
    }
    async function runBuildIndex() {
        setIndexBusy(true);
        setIndexStatus("Embedding changed/new content…");
        try {
            const result = await window.blackout.buildRagIndex();
            if (result.error) {
                setIndexStatus(`Index build failed: ${result.error}`);
            }
            else {
                setIndexStatus(`Indexed ${result.totalChunks} chunks — ${result.embedded} embedded, ${result.skippedUnchanged} unchanged (skipped), ${result.removedStale} stale removed. ${result.durationMs}ms.`);
            }
        }
        catch (err) {
            setIndexStatus(`Index build failed: ${err instanceof Error ? err.message : String(err)}`);
        }
        finally {
            setIndexBusy(false);
        }
    }
    async function refreshModels() {
        setStatus("Checking backend…");
        try {
            const list = await window.blackout.listBackendModels();
            setModels(list);
            setStatus(list.length ? `Found ${list.length} model(s).` : "Backend reachable, no models found.");
        }
        catch (err) {
            setStatus(`Could not reach backend: ${err instanceof Error ? err.message : String(err)}`);
        }
    }
    async function save(next) {
        setProvider(next);
        await window.blackout.setProviderConfig(next);
    }
    return (_jsxs("div", { className: "bo-page", children: [_jsxs("div", { className: "bo-page-header", children: [_jsx("h2", { className: "bo-page-title", children: "Settings" }), _jsx("p", { className: "bo-page-subtitle", children: "Pick a model backend and switch models any time \u2014 no restart required." })] }), _jsxs("div", { className: "bo-tab-bar", children: [_jsx("button", { onClick: () => setTab("general"), className: `bo-tab-btn ${tab === "general" ? "bo-tab-active" : ""}`, children: "General" }), _jsx("button", { onClick: () => setTab("model"), className: `bo-tab-btn ${tab === "model" ? "bo-tab-active" : ""}`, children: "Model & RAG" }), _jsx("button", { onClick: () => setTab("system"), className: `bo-tab-btn ${tab === "system" ? "bo-tab-active" : ""}`, children: "System info" })] }), tab === "general" && (_jsxs(_Fragment, { children: [_jsxs("label", { className: "bo-section", style: { display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer" }, children: [_jsx("input", { type: "checkbox", checked: requireApproval, onChange: (e) => toggleRequireApproval(e.target.checked), style: { marginTop: 2 } }), _jsxs("span", { children: [_jsx("div", { style: { fontWeight: 600, fontSize: 13 }, children: "Require approval before each command" }), _jsx("div", { style: { color: "var(--text-2)", fontSize: 12, marginTop: 2 }, children: "When on (default), the agent pauses and waits for you to approve or deny every command it wants to run on the target before it runs. Turn this off only for an already-scoped, unattended lab run." })] })] }), _jsxs("label", { className: "bo-section", style: { display: "flex", alignItems: "flex-start", gap: 10, cursor: "pointer" }, children: [_jsx("input", { type: "checkbox", checked: wifiScopeGuard, onChange: (e) => toggleWifiScopeGuard(e.target.checked), style: { marginTop: 2 } }), _jsxs("span", { children: [_jsx("div", { style: { fontWeight: 600, fontSize: 13 }, children: "Block Wi-Fi attacks against an out-of-scope AP" }), _jsx("div", { style: { color: "var(--text-2)", fontSize: 12, marginTop: 2 }, children: "When on (default), a deauth/handshake-capture/crack command is blocked before it even reaches the approval step if its BSSID/SSID doesn't match a saved Wi-Fi Target. Every other command is unaffected either way. Turn this off to go back to judging every command yourself." })] })] }), _jsxs("div", { className: "bo-section", children: [_jsxs("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }, children: [_jsx("span", { className: "bo-label", style: { marginBottom: 0 }, children: "Wi-Fi adapter" }), _jsx("button", { onClick: refreshWifiAdapters, className: "bo-btn", style: { fontSize: 11.5, padding: "5px 10px" }, children: "Rescan" })] }), _jsxs("div", { style: { color: "var(--text-2)", fontSize: 12, marginBottom: 12 }, children: ["Most Wi-Fi tools (the aircrack-ng suite, hcxdumptool, reaver, and similar) need one specific monitor-mode-capable interface \u2014 pick which detected interface to use below, so the agent and Terminal don't have to guess. This reads real interfaces via ", _jsx("code", { className: "bo-mono", children: "iw dev" }), " ", "on the current execution backend \u2014 plug in your adapter (e.g. a TP-Link Archer T2U/T3U or similar chipset that supports monitor mode) and rescan."] }), wifiAdaptersError ? (_jsxs("div", { className: "bo-empty", style: { padding: 0, color: "var(--danger)" }, children: ["Couldn't list adapters: ", wifiAdaptersError] })) : wifiAdapters.length === 0 ? (_jsxs("div", { className: "bo-empty", style: { padding: 0 }, children: ["No wireless interfaces detected. This only works on a Linux execution backend with", " ", _jsx("code", { className: "bo-mono", children: "iw" }), " installed (Kali, local or over SSH) \u2014 not on Windows directly."] })) : (_jsx("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: wifiAdapters.map((a) => {
                                    const isSelected = a.iface === wifiInterface;
                                    const isMonitor = a.mode.toLowerCase().includes("monitor");
                                    return (_jsxs("div", { className: "bo-card", style: { display: "flex", alignItems: "center", justifyContent: "space-between", borderColor: isSelected ? "var(--accent)" : undefined }, children: [_jsxs("div", { children: [_jsx("div", { className: "bo-mono", style: { fontSize: 12.5, color: "var(--text-0)", fontWeight: 600 }, children: a.iface }), _jsx("span", { className: `bo-badge ${isMonitor ? "bo-badge-ok" : ""}`, style: { marginTop: 4 }, children: a.mode })] }), _jsx("div", { style: { display: "flex", gap: 6, alignItems: "center" }, children: isSelected ? (_jsx("button", { onClick: () => toggleMonitorMode(!isMonitor), disabled: monitorBusy, className: "bo-btn", style: { fontSize: 11.5 }, children: isMonitor ? "Stop monitor mode" : "Start monitor mode" })) : (_jsx("button", { onClick: () => saveWifiInterface(a.iface), className: "bo-btn bo-btn-primary", style: { fontSize: 11.5 }, children: "Use this adapter" })) })] }, a.iface));
                                }) })), monitorStatus && _jsx("div", { style: { fontSize: 11.5, color: "var(--text-2)", marginTop: 10 }, children: monitorStatus }), wifiInterface && (_jsx("div", { style: { fontSize: 11, color: "var(--text-3)", marginTop: 10 }, children: "Note: starting monitor mode via airmon-ng often renames the interface (e.g. \"wlan0\" becomes \"wlan0mon\") \u2014 rescan and pick the new name afterward if that happens." }))] }), _jsxs("div", { className: "bo-section", children: [_jsx("span", { className: "bo-label", children: "Kali VM" }), _jsx("div", { style: { color: "var(--text-2)", fontSize: 12, marginBottom: 12 }, children: "Your Kali Linux VM runs the Wi-Fi attack tools and owns the physical adapter. Start it here instead of opening VMware separately." }), kaliVmConfig && !kaliVmEditing ? (_jsxs("div", { className: "bo-card", style: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }, children: [_jsxs("div", { children: [_jsx("div", { className: "bo-mono", style: { fontSize: 12.5, color: "var(--text-0)", fontWeight: 600 }, children: kaliVmConfig.vmxPath }), _jsxs("div", { style: { color: "var(--text-2)", fontSize: 11.5, marginTop: 2 }, children: ["User: ", _jsx("span", { className: "bo-mono", children: kaliVmConfig.guestUsername }), kaliVmConfig.vmrunPath ? (_jsxs(_Fragment, { children: [" · ", "vmrun: ", _jsx("span", { className: "bo-mono", children: kaliVmConfig.vmrunPath })] })) : null] })] }), _jsx("button", { onClick: () => setKaliVmEditing(true), className: "bo-btn", style: { fontSize: 11.5 }, children: "Edit" })] })) : (_jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 10, marginBottom: 12 }, children: [_jsxs("label", { style: { fontSize: 12, color: "var(--text-1)" }, children: ["VM file (.vmx)", _jsxs("div", { style: { display: "flex", gap: 8, marginTop: 4 }, children: [_jsx("input", { className: "bo-input", value: kaliVmVmxPath, onChange: (e) => setKaliVmVmxPath(e.target.value), placeholder: "C:\\\\path\\\\to\\\\kali-linux.vmx", style: { flex: 1, fontSize: 13 } }), _jsx("button", { onClick: pickKaliVmxFile, className: "bo-btn", style: { fontSize: 11.5 }, children: "Browse\u2026" })] })] }), _jsxs("label", { style: { fontSize: 12, color: "var(--text-1)" }, children: ["Guest username", _jsx("input", { className: "bo-input", value: kaliVmUsername, onChange: (e) => setKaliVmUsername(e.target.value), placeholder: "kali", style: { marginTop: 4, fontSize: 13 } })] }), _jsxs("label", { style: { fontSize: 12, color: "var(--text-1)" }, children: ["Guest password", _jsx("input", { className: "bo-input", type: "password", value: kaliVmPassword, onChange: (e) => setKaliVmPassword(e.target.value), placeholder: kaliVmConfig?.hasPassword ? "unchanged" : "kali", style: { marginTop: 4, fontSize: 13 } })] }), _jsxs("div", { children: [_jsx("button", { onClick: () => setKaliVmAdvancedOpen((v) => !v), className: "bo-btn bo-btn-ghost", style: { fontSize: 11.5 }, children: kaliVmAdvancedOpen ? "Hide advanced" : "Advanced" }), kaliVmAdvancedOpen && (_jsxs("label", { style: { fontSize: 12, color: "var(--text-1)", display: "block", marginTop: 8 }, children: ["vmrun.exe path", _jsx("input", { className: "bo-input", value: kaliVmrunPath, onChange: (e) => setKaliVmrunPath(e.target.value), placeholder: "auto-detected", style: { marginTop: 4, fontSize: 13 } })] }))] }), _jsxs("div", { style: { display: "flex", gap: 8, alignItems: "center" }, children: [_jsx("button", { onClick: saveKaliVmConfig, disabled: !kaliVmVmxPath, className: "bo-btn bo-btn-primary", style: { fontSize: 11.5 }, children: "Save" }), kaliVmConfig && (_jsx("button", { onClick: () => setKaliVmEditing(false), className: "bo-btn bo-btn-ghost", style: { fontSize: 11.5 }, children: "Cancel" }))] }), kaliVmSaveStatus && _jsx("div", { style: { fontSize: 11.5, color: "var(--text-2)" }, children: kaliVmSaveStatus })] })), kaliVmConfig && (_jsxs("div", { className: "bo-card", style: { display: "flex", alignItems: "center", justifyContent: "space-between" }, children: [_jsx("div", { children: (() => {
                                            const state = kaliVmStatus?.state ?? "stopped";
                                            if (kaliVmStarting) {
                                                return (_jsxs(_Fragment, { children: [_jsx("span", { className: "bo-badge", children: "Starting\u2026" }), kaliVmProgress && _jsx("div", { style: { color: "var(--text-2)", fontSize: 11.5, marginTop: 6 }, children: kaliVmProgress })] }));
                                            }
                                            if (state === "error") {
                                                return (_jsxs(_Fragment, { children: [_jsx("span", { className: "bo-badge", style: { color: "var(--danger)" }, children: "Error" }), (kaliVmError ?? kaliVmStatus?.message) && (_jsx("div", { style: { color: "var(--danger)", fontSize: 11.5, marginTop: 6 }, children: kaliVmError ?? kaliVmStatus?.message }))] }));
                                            }
                                            if (state === "running") {
                                                if (kaliVmStatus?.sshReady === false) {
                                                    return (_jsxs(_Fragment, { children: [_jsx("span", { className: "bo-badge", children: "SSH not ready" }), kaliVmStatus.ip && _jsxs("div", { style: { color: "var(--text-2)", fontSize: 11.5, marginTop: 6 }, children: ["IP: ", kaliVmStatus.ip] })] }));
                                                }
                                                return (_jsxs(_Fragment, { children: [_jsx("span", { className: "bo-badge bo-badge-ok", children: "Running" }), kaliVmStatus?.ip && _jsxs("div", { style: { color: "var(--text-2)", fontSize: 11.5, marginTop: 6 }, children: ["IP: ", kaliVmStatus.ip] })] }));
                                            }
                                            return _jsx("span", { className: "bo-badge", children: "Stopped" });
                                        })() }), kaliVmStatus?.state === "running" ? (_jsx("button", { onClick: stopKaliVm, className: "bo-btn", style: { fontSize: 11.5 }, children: "Stop VM" })) : (_jsx("button", { onClick: startKaliVm, disabled: kaliVmStarting, className: "bo-btn bo-btn-primary", style: { fontSize: 11.5 }, children: kaliVmStarting ? "Starting…" : "Start VM" }))] }))] })] })), tab === "model" && (_jsxs(_Fragment, { children: [provider && (_jsxs("div", { className: "bo-section", children: [_jsx("span", { className: "bo-label", children: "Model backend" }), _jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 10 }, children: [_jsxs("label", { style: { fontSize: 12, color: "var(--text-1)" }, children: ["Backend", _jsx("select", { className: "bo-input", value: provider.kind, onChange: (e) => {
                                                    const opt = BACKEND_OPTIONS.find((o) => o.kind === e.target.value);
                                                    save({ ...provider, kind: opt.kind, label: opt.label, baseUrl: opt.defaultUrl });
                                                }, style: { marginTop: 4, fontSize: 13 }, children: BACKEND_OPTIONS.map((o) => (_jsx("option", { value: o.kind, children: o.label }, o.kind))) })] }), _jsxs("label", { style: { fontSize: 12, color: "var(--text-1)" }, children: ["Base URL", _jsx("input", { className: "bo-input", value: provider.baseUrl, onChange: (e) => save({ ...provider, baseUrl: e.target.value }), style: { marginTop: 4, fontSize: 13 } })] }), provider.kind === "openai-compatible" && (_jsxs("label", { style: { fontSize: 12, color: "var(--text-1)" }, children: ["API key", _jsx("input", { className: "bo-input", type: "password", value: provider.apiKey ?? "", onChange: (e) => save({ ...provider, apiKey: e.target.value }), style: { marginTop: 4, fontSize: 13 } })] })), _jsxs("div", { style: { display: "flex", gap: 8, alignItems: "center" }, children: [_jsx("button", { onClick: refreshModels, className: "bo-btn", children: "Check / list models" }), models.length > 0 && (_jsxs("select", { className: "bo-input", value: provider.selectedModel ?? "", onChange: (e) => save({ ...provider, selectedModel: e.target.value }), style: { flex: 1, fontSize: 13 }, children: [_jsx("option", { value: "", children: "Select a model\u2026" }), models.map((m) => (_jsx("option", { value: m, children: m }, m)))] }))] }), status && _jsx("div", { style: { fontSize: 12, color: "var(--text-2)" }, children: status })] })] })), embedding && (_jsxs("div", { className: "bo-section", children: [_jsx("span", { className: "bo-label", children: "RAG embedding model" }), _jsxs("div", { style: { color: "var(--text-2)", fontSize: 12, marginBottom: 10 }, children: ["Used for semantic (meaning-based) retrieval over the Kali tool knowledge base, combined with keyword search. A model is never downloaded automatically \u2014 pull one first with", " ", _jsxs("code", { className: "bo-mono", children: ["ollama pull ", embedding.model] }), " (or pick a different one you already have, e.g. ", _jsx("code", { className: "bo-mono", children: "mxbai-embed-large" }), ", ", _jsx("code", { className: "bo-mono", children: "all-minilm" }), ")."] }), _jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 10 }, children: [_jsxs("label", { style: { fontSize: 12, color: "var(--text-1)" }, children: ["Ollama base URL", _jsx("input", { className: "bo-input", value: embedding.baseUrl, onChange: (e) => saveEmbedding({ ...embedding, baseUrl: e.target.value }), style: { marginTop: 4, fontSize: 13 } })] }), _jsxs("div", { style: { display: "flex", gap: 8, alignItems: "center" }, children: [_jsx("button", { onClick: refreshEmbeddingModels, className: "bo-btn", children: "List available models" }), embeddingModels.length > 0 ? (_jsx("select", { className: "bo-input", value: embedding.model, onChange: (e) => saveEmbedding({ ...embedding, model: e.target.value }), style: { flex: 1, fontSize: 13 }, children: embeddingModels.map((m) => (_jsx("option", { value: m, children: m }, m))) })) : (_jsx("input", { className: "bo-input", value: embedding.model, onChange: (e) => saveEmbedding({ ...embedding, model: e.target.value }), placeholder: "model name", style: { flex: 1, fontSize: 13 } }))] }), _jsx("div", { children: _jsx("button", { onClick: runBuildIndex, disabled: indexBusy, className: "bo-btn bo-btn-primary", children: indexBusy ? "Building index…" : "Build / update RAG index" }) }), indexStatus && _jsx("div", { style: { fontSize: 12, color: "var(--text-2)" }, children: indexStatus })] })] })), advice && (_jsxs("div", { className: "bo-section", children: [_jsxs("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }, children: [_jsx("span", { className: "bo-label", style: { marginBottom: 0 }, children: "Hardware-aware model advisor" }), _jsx("button", { onClick: refreshAdvisor, className: "bo-btn", style: { fontSize: 11.5, padding: "5px 10px" }, children: "Reassess" })] }), _jsxs("div", { style: { color: "var(--text-2)", fontSize: 12, marginBottom: 12 }, children: [advice.hardware.gpus.length > 0
                                        ? advice.hardware.gpus.map((g) => `${g.name}${g.vramGB ? ` (~${g.vramGB}GB VRAM)` : " (VRAM unknown)"}`).join(", ")
                                        : "No GPU detected", " · ", advice.hardware.totalRamGB, "GB RAM \u00B7 ", advice.hardware.cpuCores, " cores", advice.hardware.freeDiskGB != null ? ` · ${advice.hardware.freeDiskGB}GB free disk` : ""] }), ["chat", "embedding"].map((kind) => {
                                const pick = advice[kind];
                                return (_jsxs("div", { className: "bo-card", style: { marginBottom: 8 }, children: [_jsxs("div", { style: { fontWeight: 600, fontSize: 12, textTransform: "capitalize", color: "var(--text-0)" }, children: [kind, " model"] }), _jsxs("div", { style: { color: "var(--text-1)", fontSize: 12.5, margin: "4px 0" }, children: ["Recommended: ", _jsx("strong", { className: "bo-mono", style: { color: "var(--text-0)" }, children: pick.recommendedTag }), " ", pick.alreadyInstalled ? (_jsx("span", { style: { color: "var(--text-2)", fontSize: 11 }, children: "(already installed)" })) : (_jsxs("span", { style: { color: "var(--text-2)", fontSize: 11 }, children: ["(~", pick.needsDownloadGB, "GB download)"] }))] }), _jsx("div", { style: { color: "var(--text-2)", fontSize: 12, marginBottom: 8 }, children: pick.reasoning }), !pick.alreadyInstalled && (_jsx("button", { onClick: () => pullModel(pick.recommendedTag), disabled: pullBusy === pick.recommendedTag, className: "bo-btn", style: { fontSize: 11.5 }, children: pullBusy === pick.recommendedTag ? "Pulling…" : `Pull "${pick.recommendedTag}" via Ollama` })), pullStatus[pick.recommendedTag] && _jsx("div", { style: { fontSize: 11, color: "var(--text-2)", marginTop: 6 }, children: pullStatus[pick.recommendedTag] })] }, kind));
                            })] }))] })), tab === "system" && (_jsxs("div", { className: "bo-section", style: { marginBottom: 0 }, children: [_jsx("span", { className: "bo-label", children: "System info" }), info ? (_jsx("pre", { className: "bo-mono", style: { margin: 0, whiteSpace: "pre-wrap", color: "var(--text-1)" }, children: JSON.stringify(info, null, 2) })) : infoError ? (_jsxs("span", { style: { color: "var(--danger)", fontSize: 12.5 }, children: ["Couldn't load system info: ", infoError] })) : (_jsxs("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: [_jsx("span", { className: "bo-skeleton" }), _jsx("span", { className: "bo-skeleton", style: { maxWidth: 200 } }), _jsx("span", { className: "bo-skeleton", style: { maxWidth: 120 } })] }))] }))] }));
}
