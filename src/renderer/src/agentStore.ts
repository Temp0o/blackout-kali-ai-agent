import type { AgentStepEvent, ChatMessage } from "../../shared/types";

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  /** When set, this conversation belongs to that project (see ProjectsPage) --
   *  session-only tagging, same as the conversation itself. */
  projectId?: string;
}

/**
 * Conversations and the agent's activity trace live outside React state, in
 * one external store, so the Sidebar (which shows conversation history
 * inline under the Chat nav item) and ChatsPage (which drives the actual
 * send/receive logic) always agree on the same data without prop-drilling
 * it through App.tsx, and it survives ChatsPage unmounting on tab switch.
 * Session-only: there is no backend persistence for chat history yet.
 */
interface State {
  conversations: Conversation[];
  activeId: string | null;
  steps: AgentStepEvent[];
}

let state: State = { conversations: [], activeId: null, steps: [] };
const listeners = new Set<() => void>();

function notify() {
  for (const l of listeners) l();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// Returns the current snapshot. useSyncExternalStore compares this by
// reference to decide whether to re-render, so every mutation below
// replaces `state` with a brand new object instead of mutating it in
// place -- mutating in place would keep the same reference and silently
// stop re-renders in any component that has no other reason to re-render.
export function getState(): State {
  return state;
}

export function setConversations(updater: Conversation[] | ((prev: Conversation[]) => Conversation[])): void {
  const conversations = typeof updater === "function" ? (updater as (p: Conversation[]) => Conversation[])(state.conversations) : updater;
  state = { ...state, conversations };
  notify();
}

export function setActiveId(id: string | null): void {
  state = { ...state, activeId: id };
  notify();
}

export function pushStep(event: AgentStepEvent): void {
  state = { ...state, steps: [...state.steps.slice(-49), event] };
  notify();
}

export function updateStep(requestId: string, patch: Partial<AgentStepEvent>): void {
  state = { ...state, steps: state.steps.map((s) => (s.requestId === requestId ? { ...s, ...patch } : s)) };
  notify();
}

export function newConversation(): Conversation {
  return { id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, title: "New conversation", messages: [] };
}

export function startNewConversation(projectId?: string): string {
  const conv = newConversation();
  if (projectId) conv.projectId = projectId;
  setConversations((prev) => [conv, ...prev]);
  setActiveId(conv.id);
  return conv.id;
}

export function deleteConversation(id: string): void {
  setConversations((prev) => prev.filter((c) => c.id !== id));
  if (state.activeId === id) setActiveId(null);
}

export function setConversationProject(id: string, projectId: string | undefined): void {
  setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, projectId } : c)));
}

export function titleFor(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user");
  if (!firstUser) return "New conversation";
  const text = firstUser.content.trim().replace(/\s+/g, " ");
  return text.length > 36 ? `${text.slice(0, 36)}…` : text || "New conversation";
}
