import type { CSSProperties } from "react";
import {
  IconChat,
  IconDashboard,
  IconFolder,
  IconLogo,
  IconSettings,
  IconSkill,
  IconTarget,
  IconTerminal,
  IconTool,
} from "./icons";

export type TabId = "dashboard" | "chats" | "projects" | "tools" | "targets" | "skills" | "terminal" | "settings";

type Tab = {
  id: TabId;
  label: string;
  icon: (p: { size?: number; style?: CSSProperties }) => JSX.Element;
  shortcut: string;
};

const GROUPS: { label: string; tabs: Tab[] }[] = [
  {
    label: "Workspace",
    tabs: [
      { id: "dashboard", label: "Dashboard", icon: IconDashboard, shortcut: "1" },
      { id: "chats", label: "Chat", icon: IconChat, shortcut: "2" },
      { id: "projects", label: "Projects", icon: IconFolder, shortcut: "3" },
      { id: "targets", label: "Targets", icon: IconTarget, shortcut: "4" },
    ],
  },
  {
    label: "Capabilities",
    tabs: [
      { id: "tools", label: "Tools", icon: IconTool, shortcut: "5" },
      { id: "skills", label: "Skills", icon: IconSkill, shortcut: "6" },
      { id: "terminal", label: "Terminal", icon: IconTerminal, shortcut: "7" },
    ],
  },
  {
    label: "System",
    tabs: [{ id: "settings", label: "Settings", icon: IconSettings, shortcut: "8" }],
  },
];

export const ALL_TABS: Tab[] = GROUPS.flatMap((g) => g.tabs);

export function Sidebar({ active, onSelect }: { active: TabId; onSelect: (t: TabId) => void }) {
  return (
    <nav
      style={{
        width: 212,
        background: "var(--bg-sidebar)",
        borderRight: "1px solid var(--border)",
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          height: "var(--header-h)",
          padding: "0 14px",
          display: "flex",
          alignItems: "center",
          gap: 9,
          borderBottom: "1px solid var(--border)",
          flexShrink: 0,
        }}
      >
        <IconLogo size={19} />
        <span style={{ fontWeight: 600, fontSize: 13.5, letterSpacing: "-0.02em", color: "var(--text-0)" }}>
          Blackout
        </span>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "10px 8px", display: "flex", flexDirection: "column", gap: 2 }}>
        {GROUPS.map((group) => (
          <div key={group.label}>
            <div
              style={{
                fontSize: 10,
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: "var(--text-3)",
                padding: "10px 10px 4px",
              }}
            >
              {group.label}
            </div>
            {group.tabs.map((t) => {
              const isActive = t.id === active;
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => onSelect(t.id)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    width: "100%",
                    padding: "7px 10px",
                    marginBottom: 2,
                    border: "1px solid " + (isActive ? "var(--border)" : "transparent"),
                    borderRadius: "var(--radius-control)",
                    background: isActive ? "var(--bg-active)" : "transparent",
                    color: isActive ? "var(--text-0)" : "var(--text-1)",
                    textAlign: "left",
                    cursor: "pointer",
                    fontSize: 12.5,
                    fontWeight: isActive ? 500 : 400,
                  }}
                  onMouseEnter={(e) => {
                    if (!isActive) e.currentTarget.style.background = "var(--bg-hover)";
                  }}
                  onMouseLeave={(e) => {
                    if (!isActive) e.currentTarget.style.background = "transparent";
                  }}
                >
                  <span style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
                    <Icon size={15} style={{ color: isActive ? "var(--accent)" : undefined, flexShrink: 0 }} />
                    {t.label}
                  </span>
                  <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-3)" }}>{t.shortcut}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </nav>
  );
}
