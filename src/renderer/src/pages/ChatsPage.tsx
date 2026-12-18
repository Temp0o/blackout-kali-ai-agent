import { useEffect, useRef, useState } from "react";
import type { ChatMessage, Target, AgentStepEvent } from "../../../shared/types";
import { agentStore } from "../agentStore";

export function ChatsPage() {
  const [messages, setMessagesState] = useState<ChatMessage[]>(agentStore.messages);
  const setMessages = (next: ChatMessage[]) => {
    agentStore.messages = next;
    setMessagesState(next);
  };
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [targets, setTargets] = useState<Target[]>([]);
  const [targetId, setTargetId] = useState<string>("");
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.blackout?.listTargets().then(setTargets).catch(() => setTargets([]));
  }, []);

  useEffect(() => {
    return window.blackout?.onAgentStep((event: AgentStepEvent) => {
      if (event.kind === "question") setPendingQuestion(event.summary);
      if (event.kind === "final" || event.kind === "error") setPendingQuestion(null);
    });
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, busy]);

  async function sendWithHistory(next: ChatMessage[]) {
    setMessages(next);
    setBusy(true);
    try {
      const reply = await window.blackout.sendAgentMessage(next, targetId || undefined);
      setMessages([...next, { role: "assistant", content: reply }]);
    } catch (err) {
      setMessages([...next, { role: "assistant", content: `Error: ${err instanceof Error ? err.message : String(err)}` }]);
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
    <div style={{ padding: "var(--space-5) var(--space-6)", display: "flex", flexDirection: "column", height: "100%" }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, marginBottom: 14 }}>
        <div>
          <h2 className="bo-page-title">Chat</h2>
          <p className="bo-page-subtitle" style={{ maxWidth: 520 }}>
            Set a model backend in Settings first. Commands run against the selected target's execution
            backend — local host, or SSH to a remote Kali box or VM.
          </p>
        </div>
        <label style={{ fontSize: 12, color: "var(--text-1)", display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
          Target
          <select value={targetId} onChange={(e) => setTargetId(e.target.value)} style={{ fontSize: 12, padding: "5px 8px" }}>
            <option value="">Local host</option>
            {targets.map((t) => (
              <option key={t.id} value={t.id} disabled={!t.ssh}>
                {t.name}
                {!t.ssh ? " (no SSH set)" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div
        ref={scrollRef}
        style={{
          flex: 1,
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-1)",
          background: "var(--bg-1)",
          padding: "var(--space-4)",
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 10,
        }}
      >
        {messages.length === 0 && <div className="bo-empty">No messages yet. Ask about a target, a task, or a specific tool.</div>}
        {messages.map((m, i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: m.role === "user" ? "flex-end" : "flex-start" }}>
            <div
              style={{
                fontSize: 10.5,
                fontWeight: 600,
                letterSpacing: 0.03,
                textTransform: "uppercase",
                color: "var(--text-3)",
                margin: "0 2px 3px",
              }}
            >
              {m.role === "user" ? "You" : "Blackout"}
            </div>
            <div
              style={{
                maxWidth: "78%",
                background: m.role === "user" ? "var(--accent-dim)" : "var(--bg-2)",
                border: m.role === "user" ? "1px solid var(--accent-dim)" : "1px solid var(--border)",
                borderRadius: "var(--radius-2)",
                padding: "8px 12px",
                fontSize: 13,
                whiteSpace: "pre-wrap",
                color: m.role === "user" ? "var(--accent-text)" : "var(--text-0)",
              }}
            >
              {m.content}
            </div>
          </div>
        ))}
        {busy && <div className="bo-empty" style={{ padding: 0 }}>Working…</div>}
      </div>

      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
        <input
          className="bo-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Ask about a target, task, or tool…"
          style={{ fontSize: 13 }}
        />
        <button onClick={send} disabled={busy} className="bo-btn bo-btn-primary" style={{ padding: "0 18px" }}>
          Send
        </button>
      </div>

      {pendingQuestion && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(10,10,12,0.6)",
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
              border: "1px solid var(--border-strong)",
              borderRadius: "var(--radius-1)",
              padding: "var(--space-5)",
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: 8, fontSize: 13.5 }}>The agent is asking</div>
            <div style={{ color: "var(--text-1)", fontSize: 13, marginBottom: 14 }}>{pendingQuestion}</div>
            <input
              className="bo-input"
              autoFocus
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitAnswer()}
              placeholder="Your answer…"
              style={{ marginBottom: 14, fontSize: 13 }}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button onClick={() => setPendingQuestion(null)} className="bo-btn bo-btn-ghost">
                Dismiss
              </button>
              <button onClick={submitAnswer} className="bo-btn bo-btn-primary">
                Answer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
