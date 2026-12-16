import { useEffect, useState } from "react";
import type { ChatMessage, Target } from "../../../shared/types";

export function ChatsPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [targets, setTargets] = useState<Target[]>([]);
  const [targetId, setTargetId] = useState<string>("");

  useEffect(() => {
    window.blackout?.listTargets().then(setTargets).catch(() => setTargets([]));
  }, []);

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    const next: ChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      const reply = await window.blackout.sendAgentMessage(next, targetId || undefined);
      setMessages([...next, { role: "assistant", content: reply }]);
    } catch (err) {
      setMessages([
        ...next,
        { role: "assistant", content: `Error: ${err instanceof Error ? err.message : String(err)}` },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ padding: 24, display: "flex", flexDirection: "column", height: "100%" }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
        <h2 style={{ margin: "0 0 4px" }}>Chats</h2>
        <label style={{ fontSize: 12, color: "var(--text-1)" }}>
          Target:{" "}
          <select
            value={targetId}
            onChange={(e) => setTargetId(e.target.value)}
            style={{
              background: "var(--bg-2)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius)",
              color: "var(--text-0)",
              fontSize: 12,
              padding: "4px 8px",
            }}
          >
            <option value="">Local host</option>
            {targets.map((t) => (
              <option key={t.id} value={t.id} disabled={!t.ssh}>
                {t.name}{!t.ssh ? " (no SSH set)" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p style={{ color: "var(--text-1)", margin: "0 0 16px" }}>
        Set a model backend in Settings first. Commands run against the selected target's
        execution backend — local host, or SSH to a remote Kali box/VM (§5/§10).
      </p>

      <div
        style={{
          flex: 1,
          border: "1px solid var(--border)",
          borderRadius: "var(--radius)",
          background: "var(--bg-1)",
          padding: 16,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        {messages.length === 0 && <div style={{ color: "var(--text-2)", fontSize: 13 }}>No messages yet.</div>}
        {messages.map((m, i) => (
          <div
            key={i}
            style={{
              alignSelf: m.role === "user" ? "flex-end" : "flex-start",
              maxWidth: "80%",
              background: m.role === "user" ? "var(--accent-dim)" : "var(--bg-2)",
              borderRadius: "var(--radius)",
              padding: "8px 12px",
              fontSize: 13.5,
              whiteSpace: "pre-wrap",
            }}
          >
            {m.content}
          </div>
        ))}
        {busy && <div style={{ color: "var(--text-2)", fontSize: 13 }}>Thinking…</div>}
      </div>

      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Ask about a target, task, or tool…"
          style={{
            flex: 1,
            padding: "9px 12px",
            background: "var(--bg-2)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius)",
            color: "var(--text-0)",
            fontSize: 13.5,
          }}
        />
        <button
          onClick={send}
          disabled={busy}
          style={{
            padding: "0 16px",
            background: "var(--accent)",
            border: "none",
            borderRadius: "var(--radius)",
            color: "#fff",
            fontSize: 13.5,
            cursor: busy ? "default" : "pointer",
            opacity: busy ? 0.6 : 1,
          }}
        >
          Send
        </button>
      </div>
    </div>
  );
}
