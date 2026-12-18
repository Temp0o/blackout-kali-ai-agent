import type { AgentStepEvent, ChatMessage } from "../../shared/types";

/**
 * Plain module-level state for the current chat + the agent's activity
 * trace. ChatsPage and AgentActivityPanel both mount/unmount on every tab
 * switch (App.tsx swaps the whole page component); keeping this outside
 * React state means a conversation and its approval history survive
 * switching to another tab and back, instead of silently resetting.
 */
export const agentStore: { messages: ChatMessage[]; steps: AgentStepEvent[] } = {
  messages: [],
  steps: [],
};
