/** Data models shared between main and renderer. */

export interface ToolCommand {
  cmd: string;
  explanation: string;
  example: string;
}

export interface ToolRecord {
  name: string;
  category: string;
  summary: string;
  useCases: string[];
  commands: ToolCommand[];
  related: string[];
}

export interface ChatMessage {
  role: "user" | "assistant" | "system" | "tool";
  content: string;
}

export interface AgentStepEvent {
  runId: string;
  kind: "thinking" | "tool-call" | "tool-result" | "question" | "final" | "error";
  summary: string;
  detail?: string;
  timestamp: number;
}

export interface Target {
  id: string;
  name: string;
  scope: string;
  notes: string;
  createdAt: number;
}

export interface Skill {
  id: string;
  name: string;
  description: string;
  instructions: string;
  builtIn: boolean;
  filePath: string;
}
