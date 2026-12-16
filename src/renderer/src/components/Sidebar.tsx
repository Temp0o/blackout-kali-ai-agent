import { IconChat, IconDashboard, IconFolder, IconSettings, IconShield, IconSkill, IconTarget, IconTerminal, IconTool } from "./icons";

export type TabId = "dashboard" | "chats" | "projects" | "tools" | "targets" | "skills" | "terminal" | "settings";

const TABS: { id: TabId; label: string; icon: (p: { size?: number }) => JSX.Element }[] = [
  { id: "dashboard", label: "Dashboard", icon: IconDashboard },
  { id: "chats", label: "Chat", icon: IconChat },
  { id: "projects", label: "Projects", icon: IconFolder },
  { id: "tools", label: "Tools", icon: IconTool },
  { id: "targets", label: "Targets", icon: IconTarget },
  { id: "skills", label: "Skills", icon: IconSkill },
  { id: "terminal", label: "Terminal", icon: IconTerminal },
  { id: "settings", label: "Settings", icon: IconSettings },
];

export function Sidebar({ active, onSelect }: { active: TabId; onSelect: (t: TabId) => void }) {
  return (
    <nav
      style={{
        width: 196,
        background: "var(--bg-1)",
        borderRight: "1px solid var(--border)",
        display: "flex",
        flexDirection: "column",
        padding: "var(--space-3)",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "var(--space-2) var(--space-2) var(--space-5)",
          color: "var(--text-0)",
        }}
      >
        <IconShield size={17} style={{ color: "var(--accent)" }} />
        <span style={{ fontWeight: 600, fontSize: 13.5, letterSpacing: 0.2 }}>Blackout</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
        {TABS.map((t) => {
          const isActive = t.id === active;
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => onSelect(t.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "7px 10px",
                border: "none",
                borderRadius: "var(--radius-3)",
                background: isActive ? "var(--bg-3)" : "transparent",
                color: isActive ? "var(--text-0)" : "var(--text-1)",
                textAlign: "left",
                cursor: "pointer",
                fontSize: 12.5,
                fontWeight: isActive ? 600 : 400,
              }}
              onMouseEnter={(e) => {
                if (!isActive) e.currentTarget.style.background = "var(--bg-2)";
              }}
              onMouseLeave={(e) => {
                if (!isActive) e.currentTarget.style.background = "transparent";
              }}
            >
              <Icon size={15} />
              {t.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
