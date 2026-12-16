import { useEffect, useState, type ReactNode } from "react";
import type { SystemInfo } from "../../../shared/ipc";
import type { Target, ToolRecord } from "../../../shared/types";
import { IconCpu, IconFolder, IconServer, IconShield, IconTarget, IconTool } from "../components/icons";

/**
 * A real overview built only from data the app already has (system probe,
 * settings, targets, RAG knowledge base) — no simulated charts or
 * placeholder metrics standing in for something not actually tracked yet.
 */
export function DashboardPage() {
  const [info, setInfo] = useState<SystemInfo | null>(null);
  const [requireApproval, setRequireApproval] = useState<boolean | null>(null);
  const [providerLabel, setProviderLabel] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);
  const [embeddingModel, setEmbeddingModel] = useState<string | null>(null);
  const [targets, setTargets] = useState<Target[]>([]);
  const [tools, setTools] = useState<ToolRecord[]>([]);
  const [categories, setCategories] = useState<string[]>([]);

  useEffect(() => {
    window.blackout?.getSystemInfo().then(setInfo).catch(() => setInfo(null));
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
  }, []);

  const sshTargets = targets.filter((t) => t.ssh).length;

  return (
    <div className="bo-page">
      <div className="bo-page-header">
        <h2 className="bo-page-title">Dashboard</h2>
        <p className="bo-page-subtitle">Current system, model, and engagement status at a glance.</p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12, marginBottom: 12 }}>
        <StatCard icon={<IconCpu size={15} />} label="System">
          {info ? (
            <>
              {info.cpuModel} · {info.cpuCores} cores
              <br />
              {info.totalMemGB}GB RAM{info.gpu ? ` · ${info.gpu}` : ""}
              <br />
              {info.platform}
              {info.isKali ? " (Kali)" : ""} · {info.arch}
            </>
          ) : (
            "Loading…"
          )}
        </StatCard>

        <StatCard icon={<IconServer size={15} />} label="Model backend">
          {providerLabel ? (
            <>
              {providerLabel}
              <br />
              Chat: {selectedModel || "none selected"}
              <br />
              Embedding: {embeddingModel || "none set"}
            </>
          ) : (
            "Loading…"
          )}
        </StatCard>

        <StatCard icon={<IconTarget size={15} />} label="Targets">
          {targets.length} tracked
          <br />
          {sshTargets} with SSH configured
        </StatCard>

        <StatCard icon={<IconTool size={15} />} label="Knowledge base">
          {tools.length} tools
          <br />
          {categories.length} categories
        </StatCard>

        <StatCard icon={<IconShield size={15} />} label="Approval mode">
          {requireApproval === null ? "Loading…" : requireApproval ? "Approval required before each command" : "Auto-run (unattended)"}
        </StatCard>

        <StatCard icon={<IconFolder size={15} />} label="Projects">
          Not implemented yet
        </StatCard>
      </div>
    </div>
  );
}

function StatCard({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="bo-section" style={{ marginBottom: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--text-2)", marginBottom: 10 }}>
        {icon}
        <span style={{ fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.05 }}>{label}</span>
      </div>
      <div style={{ fontSize: 12.5, color: "var(--text-1)", lineHeight: 1.6 }}>{children}</div>
    </div>
  );
}
