import { useEffect, useState } from "react";
import type { TabId } from "./Sidebar";
import { IconCpu, IconSearch, IconServer } from "./icons";

const LABELS: Record<TabId, string> = {
  dashboard: "Dashboard",
  chats: "Chat",
  projects: "Projects",
  targets: "Targets",
  findings: "Findings",
  tools: "Tools",
  skills: "Skills",
  terminal: "Terminal",
  settings: "Settings",
};

/**
 * A slim bar above every page: a breadcrumb for where you are, and two
 * status pills built only from real settings/backend state (never the
 * placeholder "kali@10.10.14.2 Connected" a mockup would show). Both pills
 * jump straight to Settings, where they're actually configured.
 */
export function TopBar({ tab, onOpenPalette, onNavigate }: { tab: TabId; onOpenPalette: () => void; onNavigate: (t: TabId) => void }) {
  const [backendLabel, setBackendLabel] = useState<string | null>(null);
  const [modelLabel, setModelLabel] = useState<string | null>(null);

  useEffect(() => {
    window.blackout
      ?.getSettings()
      .then((s) => {
        setBackendLabel(s.provider.label);
        setModelLabel(s.provider.selectedModel ?? null);
      })
      .catch(() => {});
  }, [tab]);

  return (
    <header
      style={{
        height: "var(--header-h)",
        minHeight: "var(--header-h)",
        background: "var(--bg-sidebar)",
        borderBottom: "1px solid var(--border)",
        padding: "0 18px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, whiteSpace: "nowrap" }}>
        <span style={{ color: "var(--text-3)" }}>Blackout</span>
        <span style={{ color: "var(--border-strong)" }}>/</span>
        <span style={{ color: "var(--text-0)", fontWeight: 550 }}>{LABELS[tab]}</span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button className="bo-status-pill" onClick={() => onNavigate("settings")} title="Model backend — click to configure">
          <IconServer size={11} style={{ color: backendLabel ? "var(--ok)" : "var(--text-3)" }} />
          <span style={{ color: "var(--text-3)" }}>Backend</span>
          <span style={{ color: backendLabel ? "var(--text-0)" : "var(--text-2)" }}>{backendLabel ?? "not set"}</span>
        </button>
        <button className="bo-status-pill" onClick={() => onNavigate("settings")} title="Selected chat model — click to configure">
          <IconCpu size={11} style={{ color: modelLabel ? "var(--accent)" : "var(--text-3)" }} />
          <span style={{ color: "var(--text-3)" }}>Model</span>
          <span style={{ color: modelLabel ? "var(--text-0)" : "var(--text-2)" }}>{modelLabel ?? "not set"}</span>
        </button>
        <button className="bo-cmd-trigger" onClick={onOpenPalette}>
          <IconSearch size={13} />
          Quick jump
          <span className="bo-kbd">Ctrl K</span>
        </button>
      </div>
    </header>
  );
}
