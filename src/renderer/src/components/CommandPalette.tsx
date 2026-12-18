import { useEffect, useRef, useState } from "react";
import { ALL_TABS, type TabId } from "./Sidebar";

/** Ctrl/Cmd+K quick-jump palette — real navigation only, no stubbed actions. */
export function CommandPalette({ open, onClose, onNavigate }: { open: boolean; onClose: () => void; onNavigate: (t: TabId) => void }) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  if (!open) return null;

  const filtered = ALL_TABS.filter((t) => t.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,0.6)",
        zIndex: 50,
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        paddingTop: "12vh",
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: 460,
          maxWidth: "92vw",
          background: "var(--bg-panel)",
          border: "1px solid var(--border-strong)",
          borderRadius: "var(--radius-modal)",
          overflow: "hidden",
          animation: "bo-pop 150ms var(--ease)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ padding: 12, borderBottom: "1px solid var(--border)" }}>
          <input
            ref={inputRef}
            className="bo-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page..."
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "Enter" && filtered[0]) {
                onNavigate(filtered[0].id);
                onClose();
              }
            }}
          />
        </div>
        <div style={{ maxHeight: 300, overflowY: "auto", padding: 6 }}>
          {filtered.length === 0 && <div className="bo-empty" style={{ textAlign: "center" }}>No matching page.</div>}
          {filtered.map((t) => {
            const Icon = t.icon;
            return (
              <div
                key={t.id}
                onClick={() => {
                  onNavigate(t.id);
                  onClose();
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "8px 10px",
                  borderRadius: "var(--radius-control)",
                  cursor: "pointer",
                  color: "var(--text-1)",
                  fontSize: 12.5,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = "var(--bg-hover)";
                  e.currentTarget.style.color = "var(--text-0)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "transparent";
                  e.currentTarget.style.color = "var(--text-1)";
                }}
              >
                <span style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <Icon size={14} />
                  {t.label}
                </span>
                <span className="bo-kbd">{t.shortcut}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
