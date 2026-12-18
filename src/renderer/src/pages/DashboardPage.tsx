import { useEffect, useState, type ReactNode } from "react";
import type { SystemInfo } from "../../../shared/ipc";
import type { AgentStepEvent, Skill, Target, ToolRecord } from "../../../shared/types";
import { agentStore } from "../agentStore";
import { IconActivity, IconShield, IconSkill, IconTarget, IconTool } from "../components/icons";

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
  const [steps] = useState<AgentStepEvent[]>(agentStore.steps);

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
  }, []);

  const sshTargets = targets.filter((t) => t.ssh).length;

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

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12, marginBottom: 12 }}>
        <div className="bo-section" style={{ marginBottom: 0 }}>
          <span className="bo-label">System</span>
          {info ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 12.5 }}>
              <SpecRow label="Platform" value={`${info.platform}${info.isKali ? " (Kali)" : ""} · ${info.arch}`} />
              <SpecRow label="CPU" value={`${info.cpuModel} · ${info.cpuCores} cores`} />
              <SpecRow label="Memory" value={`${info.totalMemGB} GB RAM`} />
              {info.gpu && <SpecRow label="GPU" value={info.gpu} />}
            </div>
          ) : infoLoaded ? (
            <span className="bo-empty" style={{ padding: 0 }}>
              System info unavailable.
            </span>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <span className="bo-skeleton" />
              <span className="bo-skeleton" style={{ maxWidth: 180 }} />
              <span className="bo-skeleton" style={{ maxWidth: 100 }} />
            </div>
          )}
        </div>

        <div className="bo-section" style={{ marginBottom: 0 }}>
          <span className="bo-label">Runtime status</span>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <StatusRow label="Model backend" ok={!!providerLabel} value={providerLabel ? `${providerLabel}${selectedModel ? ` · ${selectedModel}` : " · no model selected"}` : "Not configured"} />
            <StatusRow label="Embedding model" ok={!!embeddingModel} value={embeddingModel ?? "Not configured"} />
            <StatusRow label="Command approval" ok={requireApproval === true} value={requireApproval === null ? "Loading…" : requireApproval ? "Required before execution" : "Auto-run"} />
          </div>
        </div>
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

function SpecRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
      <span style={{ color: "var(--text-2)" }}>{label}</span>
      <span style={{ color: "var(--text-0)", fontFamily: "var(--mono)", fontSize: 12 }}>{value}</span>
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
