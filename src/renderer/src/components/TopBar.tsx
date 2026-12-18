import { useEffect, useState } from "react";
import type { TabId } from "./Sidebar";

const LABELS: Record<TabId, string> = {
  dashboard: "Dashboard",
  chats: "Chat",
  projects: "Projects",
  targets: "Targets",
  tools: "Tools",
  skills: "Skills",
  terminal: "Terminal",
  settings: "Settings",
};

/**
 * A slim bar above every page: a breadcrumb for where you are, and two
 * status pills built only from real settings/backend state (never the
 * placeholder "kali@10.10.14.2 Connected" a mockup would show).
 */
export function TopBar({ tab, onOpenPalette }: { tab: TabId; onOpenPalette: () => void }) {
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
        <span className="bo-status-pill" title="Model backend">
          <span className={`bo-dot ${backendLabel ? "bo-dot-ok" : "bo-dot-muted"}`} />
          {backendLabel ?? "No backend configured"}
        </span>
        <span className="bo-status-pill" title="Selected chat model">
          <span className={`bo-dot ${modelLabel ? "bo-dot-accent" : "bo-dot-muted"}`} />
          {modelLabel ?? "No model selected"}
        </span>
        <button className="bo-cmd-trigger" onClick={onOpenPalette}>
          <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          Quick jump
          <span className="bo-kbd">Ctrl K</span>
        </button>
      </div>
    </header>
  );
}
