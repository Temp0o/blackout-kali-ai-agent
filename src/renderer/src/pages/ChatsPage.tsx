import { useEffect, useRef, useState } from "react";
import type { AgentStepEvent, ChatMessage, Target } from "../../../shared/types";
import { agentStore, titleFor, type Conversation } from "../agentStore";
import { IconChat, IconPlay } from "../components/icons";

function newConversation(): Conversation {
  return { id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, title: "New conversation", messages: [] };
}

export function ChatsPage() {
  const [conversations, setConversationsState] = useState<Conversation[]>(agentStore.conversations);
  const [activeId, setActiveIdState] = useState<string | null>(agentStore.activeId);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [targets, setTargets] = useState<Target[]>([]);
  const [targetId, setTargetId] = useState<string>("");
  const [modelLabel, setModelLabel] = useState<string | null>(null);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [answer, setAnswer] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  const active = conversations.find((c) => c.id === activeId) ?? null;
  const messages = active?.messages ?? [];

  function setConversations(updater: Conversation[] | ((prev: Conversation[]) => Conversation[])) {
    setConversationsState((prev) => {
      const next = typeof updater === "function" ? (updater as (p: Conversation[]) => Conversation[])(prev) : updater;
      agentStore.conversations = next;
      return next;
    });
  }
  function setActiveId(id: string | null) {
    agentStore.activeId = id;
    setActiveIdState(id);
  }

  useEffect(() => {
    window.blackout?.listTargets().then(setTargets).catch(() => setTargets([]));
    window.blackout
      ?.getSettings()
      .then((s) => setModelLabel(s.provider.selectedModel ?? null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    return window.blackout?.onAgentStep((event: AgentStepEvent) => {
      if (event.kind === "question") setPendingQuestion(event.summary);
      if (event.kind === "final" || event.kind === "error") setPendingQuestion(null);
    });
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages.length, busy]);

  function updateConversation(id: string, messages: ChatMessage[]) {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, messages, title: c.title === "New conversation" ? titleFor(messages) : c.title } : c)));
  }

  function startNewConversation() {
    const conv = newConversation();
    setConversations((prev) => [conv, ...prev]);
    setActiveId(conv.id);
  }

  async function sendWithHistory(history: ChatMessage[]) {
    let convId = activeId;
    if (!convId) {
      const conv = newConversation();
      convId = conv.id;
      setActiveId(convId);
      setConversations((prev) => [{ ...conv, messages: history, title: titleFor(history) }, ...prev]);
    } else {
      updateConversation(convId, history);
    }
    setBusy(true);
    try {
      const reply = await window.blackout.sendAgentMessage(history, targetId || undefined);
      updateConversation(convId, [...history, { role: "assistant", content: reply }]);
    } catch (err) {
      updateConversation(convId, [...history, { role: "assistant", content: `Error: ${err instanceof Error ? err.message : String(err)}` }]);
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
    <div style={{ display: "flex", height: "100%", overflow: "hidden" }}>
      <aside style={{ width: 232, minWidth: 232, background: "var(--bg-sidebar)", borderRight: "1px solid var(--border)", display: "flex", flexDirection: "column" }}>
        <div style={{ padding: 12, borderBottom: "1px solid var(--border)" }}>
          <button onClick={startNewConversation} className="bo-btn bo-btn-primary" style={{ width: "100%" }}>
            New conversation
          </button>
        </div>
        <div style={{ flex: 1, overflowY: "auto", padding: 8, display: "flex", flexDirection: "column", gap: 3 }}>
          {conversations.length === 0 && (
            <div className="bo-empty" style={{ fontSize: 12 }}>
              No conversations yet this session.
            </div>
          )}
          {conversations.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveId(c.id)}
              style={{
                textAlign: "left",
                padding: "9px 10px",
                borderRadius: "var(--radius-control)",
                border: "1px solid " + (c.id === activeId ? "var(--border)" : "transparent"),
                background: c.id === activeId ? "var(--bg-active)" : "transparent",
                cursor: "pointer",
              }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 500, color: "var(--text-0)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {c.title}
              </div>
              <div style={{ fontSize: 11, color: "var(--text-3)", fontFamily: "var(--mono)", marginTop: 2 }}>{c.messages.length} msgs</div>
            </button>
          ))}
        </div>
      </aside>

      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <div style={{ padding: "14px 20px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16 }}>
          <div>
            <h2 className="bo-page-title" style={{ fontSize: 16 }}>
              {active?.title ?? "Chat"}
            </h2>
            <p className="bo-page-subtitle" style={{ maxWidth: 480, fontSize: 12 }}>
              Commands run against the selected target's execution backend — local host, or SSH to a remote Kali box.
            </p>
          </div>
          <label style={{ fontSize: 12, color: "var(--text-1)", display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
            Target
            <select value={targetId} onChange={(e) => setTargetId(e.target.value)} className="bo-input" style={{ fontSize: 12, padding: "5px 8px", width: "auto" }}>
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

        <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", padding: "20px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
          {messages.length === 0 && (
            <div className="bo-empty" style={{ textAlign: "center", margin: "auto", maxWidth: 420 }}>
              <IconChat size={28} style={{ color: "var(--text-3)", marginBottom: 10 }} />
              <div>No messages yet. Ask about a target, a task, or a specific tool.</div>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} style={{ display: "flex", gap: 10, maxWidth: 760 }}>
              <div
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: "var(--radius-control)",
                  border: "1px solid var(--border)",
                  background: m.role === "user" ? "var(--bg-panel)" : "var(--bg-sidebar)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 10.5,
                  fontWeight: 600,
                  color: m.role === "user" ? "var(--text-1)" : "var(--accent)",
                  flexShrink: 0,
                }}
              >
                {m.role === "user" ? "OP" : "BO"}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 11.5, fontWeight: 600, color: "var(--text-0)", marginBottom: 4 }}>
                  {m.role === "user" ? "Operator" : "Blackout"}
                </div>
                <div style={{ fontSize: 13, color: "var(--text-1)", lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{m.content}</div>
              </div>
            </div>
          ))}
          {busy && (
            <div className="bo-empty" style={{ padding: 0 }}>
              Working…
            </div>
          )}
        </div>

        <div style={{ padding: "12px 20px 16px", borderTop: "1px solid var(--border)", background: "var(--bg-sidebar)" }}>
          <div className="bo-section" style={{ marginBottom: 0, maxWidth: 820, margin: "0 auto" }}>
            <textarea
              className="bo-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
              placeholder="Ask about a target, task, or tool…"
              rows={2}
              style={{ resize: "none", border: "none", padding: 0, background: "transparent" }}
            />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 8, paddingTop: 8, borderTop: "1px solid var(--border)" }}>
              <span className="bo-badge" style={{ fontSize: 10.5 }}>
                {modelLabel ?? "No model selected"}
              </span>
              <button onClick={send} disabled={busy} className="bo-btn bo-btn-primary">
                Send
                <IconPlay size={12} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {pendingQuestion && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}>
          <div style={{ width: 420, background: "var(--bg-panel)", border: "1px solid var(--border-strong)", borderRadius: "var(--radius-modal)", padding: "var(--space-5)", animation: "bo-pop 150ms var(--ease)" }}>
            <div style={{ fontWeight: 600, marginBottom: 8, fontSize: 13.5, color: "var(--text-0)" }}>The agent is asking</div>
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
