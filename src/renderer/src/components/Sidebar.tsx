export type TabId = "chats" | "projects" | "tools" | "targets" | "terminal" | "settings";

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: "chats", label: "Chats", icon: "💬" },
  { id: "projects", label: "Projects", icon: "🗂" },
  { id: "tools", label: "Tools", icon: "🛠" },
  { id: "targets", label: "Targets", icon: "🎯" },
  { id: "terminal", label: "Terminal", icon: "⌨" },
  { id: "settings", label: "Settings", icon: "⚙" },
];

export function Sidebar({ active, onSelect }: { active: TabId; onSelect: (t: TabId) => void }) {
  return (
    <nav
      style={{
        width: 200,
        background: "var(--bg-1)",
        borderRight: "1px solid var(--border)",
        display: "flex",
        flexDirection: "column",
        padding: "12px 8px",
        flexShrink: 0,
      }}
    >
      <div style={{ padding: "8px 10px 18px", fontWeight: 600, letterSpacing: 0.5 }}>Blackout</div>
      {TABS.map((t) => {
        const isActive = t.id === active;
        return (
          <button
            key={t.id}
            onClick={() => onSelect(t.id)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "9px 10px",
              marginBottom: 2,
              border: "none",
              borderRadius: "var(--radius)",
              background: isActive ? "var(--bg-3)" : "transparent",
              color: isActive ? "var(--text-0)" : "var(--text-1)",
              textAlign: "left",
              cursor: "pointer",
              fontSize: 13.5,
            }}
          >
            <span aria-hidden>{t.icon}</span>
            {t.label}
          </button>
        );
      })}
    </nav>
  );
}
