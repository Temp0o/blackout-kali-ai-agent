import type { AgentStepEvent, ChatMessage } from "../../shared/types";

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
}

/**
 * Plain module-level state for chat conversations + the agent's activity
 * trace. ChatsPage and AgentActivityPanel both mount/unmount on every tab
 * switch (App.tsx swaps the whole page component); keeping this outside
 * React state means a conversation and its approval history survive
 * switching to another tab and back, instead of silently resetting.
 *
 * Conversations are session-only (kept in memory, not written to disk) --
 * there is no backend persistence for chat history yet, so this does not
 * claim to save anything across an app restart.
 */
export const agentStore: { conversations: Conversation[]; activeId: string | null; steps: AgentStepEvent[] } = {
  conversations: [],
  activeId: null,
  steps: [],
};

export function titleFor(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user");
  if (!firstUser) return "New conversation";
  const text = firstUser.content.trim().replace(/\s+/g, " ");
  return text.length > 36 ? `${text.slice(0, 36)}…` : text || "New conversation";
}
