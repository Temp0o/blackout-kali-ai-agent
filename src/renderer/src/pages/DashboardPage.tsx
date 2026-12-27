import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import type { KaliVmStatusDTO } from "../../../shared/ipc";
import type { SystemInfo } from "../../../shared/ipc";
import type { Finding, Skill, Target, ToolRecord } from "../../../shared/types";
import { getState, subscribe } from "../agentStore";
import { IconActivity, IconAlert, IconShield, IconSkill, IconTarget, IconTool } from "../components/icons";

type PillTone = "ok" | "warn" | "danger" | "muted";

interface WifiPipelineState {
  tone: PillTone;
  text: string;
}

function describeWifiPipeline(
  configured: boolean | null,
  status: KaliVmStatusDTO | null,
  monitorIface: string | null,
): WifiPipelineState {
  if (configured === null || (configured && status === null)) return { tone: "muted", text: "Checking…" };
  if (!configured) return { tone: "muted", text: "Kali VM — not set up" };
  if (status?.state === "error") return { tone: "danger", text: `Kali VM — error${status.message ? `: ${status.message}` : ""}` };
  if (status?.state === "stopped") return { tone: "muted", text: "Kali VM — stopped" };
  if (status?.state === "starting") return { tone: "warn", text: "Kali VM — starting…" };
  if (status?.state === "running" && !status.sshReady) return { tone: "warn", text: "Kali VM — connecting…" };
  if (status?.state === "running" && status.sshReady) {
    if (monitorIface) return { tone: "ok", text: `Wi-Fi adapter — ready (${monitorIface}, monitor mode)` };
    return { tone: "warn", text: "Connected — adapter in managed mode" };
  }
  return { tone: "muted", text: "Kali VM — not set up" };
}

/**
 * A real overview built only from data the app already has (system probe,
 * settings, targets, skills, the RAG knowledge base, and the shared agent
 * activity store) — no simulated charts, usage bars, or placeholder KPIs
 * standing in for something not actually tracked yet.
 */
export function DashboardPage() {
  const [info, setInfo] = useState<SystemInfo | null>(null);
  const [infoLoaded, setInfoLoaded] = useState(false);
  const [requireApproval, setRequireApproval] = useState<boolean | null>(null);
  const [providerLabel, setProviderLabel] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [embeddingModel, setEmbeddingModel] = useState<string | null>(null);
  const [targets, setTargets] = useState<Target[]>([]);
  const [tools, setTools] = useState<ToolRecord[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [findings, setFindings] = useState<Finding[]>([]);
  const [kaliConfigured, setKaliConfigured] = useState<boolean | null>(null);
  const [kaliStatus, setKaliStatus] = useState<KaliVmStatusDTO | null>(null);
  const [monitorIface, setMonitorIface] = useState<string | null>(null);
  const { steps } = useSyncExternalStore(subscribe, getState);

  useEffect(() => {
    let cancelled = false;

    const pollWifiPipeline = () => {
      window.blackout
        ?.kaliVmGetConfig()
        .then((config) => {
          if (cancelled) return;
          setKaliConfigured(!!config);
          if (!config) {
            setKaliStatus(null);
            setMonitorIface(null);
            return;
          }
          window.blackout
            ?.kaliVmStatus()
            .then((status) => {
              if (cancelled) return;
              setKaliStatus(status);
              if (status.state === "running" && status.sshReady) {
                window.blackout
                  ?.listWifiAdapters()
                  .then((adapters) => {
                    if (cancelled) return;
                    setMonitorIface(adapters.find((a) => a.mode === "monitor")?.iface ?? null);
                  })
                  .catch(() => !cancelled && setMonitorIface(null));
              } else {
                setMonitorIface(null);
              }
            })
            .catch(() => !cancelled && setKaliStatus({ state: "error", message: "Status check failed" }));
        })
        .catch(() => !cancelled && setKaliConfigured(false));
    };

    pollWifiPipeline();
    const interval = setInterval(pollWifiPipeline, 7000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    window.blackout
      ?.getSystemInfo()
      .then(setInfo)
      .catch(() => setInfo(null))
      .finally(() => setInfoLoaded(true));
    window.blackout
      ?.getSettings()
      .then((s) => {
        setProviderLabel(s.provider.label);
        setSelectedModel(s.provider.selectedModel ?? null);
        setEmbeddingModel(s.embedding.model);
        setRequireApproval(s.requireApproval);
      })
      .catch(() => {});
    window.blackout?.listTargets().then(setTargets).catch(() => setTargets([]));
    window.blackout?.ragSearch("").then(setTools).catch(() => setTools([]));
    window.blackout?.ragListCategories().then(setCategories).catch(() => setCategories([]));
    window.blackout?.listSkills().then(setSkills).catch(() => setSkills([]));
    window.blackout?.listFindings().then(setFindings).catch(() => setFindings([]));
  }, []);

  const sshTargets = targets.filter((t) => t.ssh).length;
  const openFindings = findings.filter((f) => f.status === "open").length;

  return (
    <div className="bo-page">
      <div className="bo-page-header">
        <div>
          <h2 className="bo-page-title">Dashboard</h2>
          <p className="bo-page-subtitle">Current system, model, and engagement status at a glance.</p>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, marginBottom: 12 }}>
        <Kpi icon={<IconTarget size={14} />} label="Targets" value={String(targets.length)} sub={`${sshTargets} with SSH configured`} />
        <Kpi icon={<IconTool size={14} />} label="Tools indexed" value={String(tools.length)} sub={`${categories.length} categories`} />
        <Kpi icon={<IconSkill size={14} />} label="Skills" value={String(skills.length)} sub={skills.length ? "Reusable playbooks" : "None yet"} />
        <Kpi icon={<IconAlert size={14} />} label="Findings" value={String(findings.length)} sub={findings.length ? `${openFindings} open` : "None saved yet"} />
        {requireApproval === null ? (
          <div className="bo-section" style={{ marginBottom: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7, color: "var(--text-2)", marginBottom: 10 }}>
              <IconShield size={14} />
              <span style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>Approval mode</span>
            </div>
            <span className="bo-skeleton" style={{ height: "1.4em", maxWidth: 80 }} />
          </div>
        ) : (
          <Kpi
            icon={<IconShield size={14} />}
            label="Approval mode"
            value={requireApproval ? "Required" : "Auto-run"}
            sub={requireApproval ? "Per-command gate on" : "Unattended"}
          />
        )}
      </div>

      <div className="bo-section" style={{ marginBottom: 10 }}>
        <span className="bo-label">Runtime status</span>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <StatusRow label="Model backend" ok={!!providerLabel} value={providerLabel ? `${providerLabel}${selectedModel ? ` · ${selectedModel}` : " · no model selected"}` : "Not configured"} />
          <StatusRow label="Embedding model" ok={!!embeddingModel} value={embeddingModel ?? "Not configured"} />
          <StatusRow label="Command approval" ok={requireApproval === true} value={requireApproval === null ? "Loading…" : requireApproval ? "Required before execution" : "Auto-run"} />
          <PillStatusRow label="Wi-Fi hacking pipeline" {...describeWifiPipeline(kaliConfigured, kaliStatus, monitorIface)} />
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "0 2px", marginBottom: 12, fontSize: 11, color: "var(--text-3)", flexWrap: "wrap" }}>
        {info ? (
          <>
            <span>{info.platform}{info.isKali ? " (Kali)" : ""} · {info.arch}</span>
            <span>·</span>
            <span>{info.cpuModel} ({info.cpuCores} cores)</span>
            <span>·</span>
            <span>{info.totalMemGB} GB RAM</span>
            {info.gpu && (
              <>
                <span>·</span>
                <span>{info.gpu}</span>
              </>
            )}
          </>
        ) : infoLoaded ? (
          <span>System info unavailable.</span>
        ) : (
          <span className="bo-skeleton" style={{ height: "1em", maxWidth: 260 }} />
        )}
      </div>

      <div className="bo-section" style={{ marginBottom: 0 }}>
        <span className="bo-label">Agent activity</span>
        {steps.length === 0 ? (
          <div className="bo-empty" style={{ padding: 0 }}>
            No agent activity yet. Start a conversation on the Chat page.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {steps.slice(-6).map((s, i) => (
              <div key={i} style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12 }}>
                <IconActivity size={12} style={{ marginTop: 2, flexShrink: 0, color: "var(--text-2)" }} />
                <span style={{ color: "var(--text-1)" }}>{s.summary}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Kpi({ icon, label, value, sub }: { icon: ReactNode; label: string; value: string; sub: string }) {
  return (
    <div className="bo-section" style={{ marginBottom: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 7, color: "var(--text-2)", marginBottom: 10 }}>
        {icon}
        <span style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</span>
      </div>
      <div style={{ fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em", color: "var(--text-0)" }}>{value}</div>
      <div style={{ fontSize: 11, color: "var(--text-2)", marginTop: 3, fontFamily: "var(--mono)" }}>{sub}</div>
    </div>
  );
}

function StatusRow({ label, ok, value }: { label: string; ok: boolean; value: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 10px", background: "var(--bg-canvas)", border: "1px solid var(--border)", borderRadius: "var(--radius-control)" }}>
      <div>
        <div style={{ fontWeight: 500, fontSize: 12.5, color: "var(--text-0)" }}>{label}</div>
        <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-2)" }}>{value}</div>
      </div>
      <span className={`bo-badge ${ok ? "bo-badge-ok" : ""}`}>
        <span className={`bo-dot ${ok ? "bo-dot-ok" : "bo-dot-muted"}`} />
        {ok ? "Ready" : "Not set"}
      </span>
    </div>
  );
}

const PILL_BADGE_CLASS: Record<PillTone, string> = {
  ok: "bo-badge-ok",
  warn: "bo-badge-warn",
  danger: "bo-badge-danger",
  muted: "",
};

const PILL_DOT_CLASS: Record<PillTone, string> = {
  ok: "bo-dot-ok",
  warn: "bo-dot-warn",
  danger: "bo-dot-danger",
  muted: "bo-dot-muted",
};

function PillStatusRow({ label, tone, text }: { label: string; tone: PillTone; text: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "8px 10px", background: "var(--bg-canvas)", border: "1px solid var(--border)", borderRadius: "var(--radius-control)" }}>
      <div style={{ fontWeight: 500, fontSize: 12.5, color: "var(--text-0)" }}>{label}</div>
      <span className={`bo-badge ${PILL_BADGE_CLASS[tone]}`}>
        <span className={`bo-dot ${PILL_DOT_CLASS[tone]}`} />
        {text}
      </span>
    </div>
  );
}
