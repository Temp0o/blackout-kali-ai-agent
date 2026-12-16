import { useEffect, useState } from "react";
import type { ChatMessage, Target, AgentStepEvent } from "../../../shared/types";

export function ChatsPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [targets, setTargets] = useState<Target[]>([]);
  const [targetId, setTargetId] = useState<string>("");
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");

  useEffect(() => {
    window.blackout?.listTargets().then(setTargets).catch(() => setTargets([]));
  }, []);

  // The agent core (§5) surfaces a clarifying question as a "question" step
  // event; show it as a small pop-up dialog — modeled on Claude Code's own
  // permission/question prompts — rather than just another chat bubble.
  useEffect(() => {
    return window.blackout?.onAgentStep((event: AgentStepEvent) => {
      if (event.kind === "question") setPendingQuestion(event.summary);
      if (event.kind === "final" || event.kind === "error") setPendingQuestion(null);
    });
  }, []);

  async function sendWithHistory(next: ChatMessage[]) {
    setMessages(next);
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

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    await sendWithHistory([...messages, { role: "user", content: text }]);
  }

  async function submitAnswer() {
    const text = answer.trim();
    if (!text) return;
    setPendingQuestion(null);
    setAnswer("");
    await sendWithHistory([...messages, { role: "user", content: text }]);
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

      {pendingQuestion && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 50,
          }}
        >
          <div
            style={{
              width: 420,
              background: "var(--bg-1)",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius)",
              padding: 20,
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: 8 }}>The agent is asking</div>
            <div style={{ color: "var(--text-1)", fontSize: 13.5, marginBottom: 14 }}>{pendingQuestion}</div>
            <input
              autoFocus
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitAnswer()}
              placeholder="Your answer…"
              style={{
                width: "100%",
                padding: "9px 12px",
                marginBottom: 12,
                background: "var(--bg-2)",
                border: "1px solid var(--border)",
                borderRadius: "var(--radius)",
                color: "var(--text-0)",
                fontSize: 13.5,
              }}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button onClick={() => setPendingQuestion(null)} style={{ background: "transparent", border: "none", color: "var(--text-2)", cursor: "pointer", fontSize: 13 }}>
                Dismiss
              </button>
              <button
                onClick={submitAnswer}
                style={{ padding: "7px 14px", background: "var(--accent)", border: "none", borderRadius: "var(--radius)", color: "#fff", fontSize: 13, cursor: "pointer" }}
              >
                Answer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
