/** Data models shared between main and renderer. */

export interface ToolCommand {
  cmd: string;
  explanation: string;
  example: string;
}

export interface ToolInstallation {
  aptPackage?: string;
  command?: string;
  dependencies?: string[];
  preinstalledOnKali?: boolean;
}

export interface ToolTroubleshootingEntry {
  issue: string;
  fix: string;
}

/** v2 provenance/maintainability fields (rag/SCHEMA.md) — all optional so every pre-v2 record stays valid. */
export interface ToolRecord {
  name: string;
  category: string;
  summary: string;
  useCases: string[];
  commands: ToolCommand[];
  related: string[];
  installation?: ToolInstallation;
  prerequisites?: string;
  expectedOutput?: string;
  troubleshooting?: ToolTroubleshootingEntry[];
  sourceUrls?: string[];
  version?: string;
  lastVerified?: string;
  confidence?: "verified" | "unverified";
  /** Headless-Kali classification (rag/SCHEMA.md); omitted means "cli" — fully usable with no display. */
  interfaceType?: "cli" | "gui-with-cli-alternative" | "gui-with-automation-interface" | "gui-only";
  /** Set when interfaceType is "gui-with-cli-alternative": the CLI tool to use instead over a headless backend. */
  cliAlternative?: string;
  /** Set for any non-"cli" interfaceType: the actual headless flag/endpoint, or why there isn't one. */
  headlessNotes?: string;
}

export interface ChatMessage {
  role: "user" | "assistant" | "system" | "tool";
  content: string;
}

export interface AgentStepEvent {
  runId: string;
  kind: "thinking" | "tool-call" | "tool-result" | "question" | "final" | "error" | "approval-request";
  summary: string;
  detail?: string;
  timestamp: number;
  /** Set only on "approval-request": the id to echo back via respondToApproval(). */
  requestId?: string;
}

export interface TargetSshConfig {
  host: string;
  port?: number;
  username: string;
  password?: string;
  privateKey?: string;
}

export type TargetScopeType = "host-network" | "web-app" | "active-directory" | "wireless" | "cloud" | "other";

export interface Target {
  id: string;
  name: string;
  /** What kind of thing "scope" below actually names -- scope is free text
   *  either way, but this stops the UI defaulting to an IP/CIDR assumption
   *  for a target that's really a URL, a domain, an SSID, etc. */
  scopeType: TargetScopeType;
  scope: string;
  notes: string;
  createdAt: number;
  /** When set, agent commands against this target run over SSH instead of locally (§5/§10). */
  ssh?: TargetSshConfig;
}

export type FindingSeverity = "info" | "low" | "medium" | "high" | "critical";
export type FindingStatus = "open" | "fixed" | "cannot-confirm";

export interface Finding {
  id: string;
  targetId: string;
  title: string;
  /** The agent's FINAL answer / narrative, kept verbatim so later review
   *  shows exactly what was claimed, not a paraphrase. */
  detail: string;
  severity?: FindingSeverity;
  status: FindingStatus;
  createdAt: number;
  updatedAt: number;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  /** References into real entities elsewhere (Targets, Skills) -- a project
   *  only groups and labels data that already exists, it never duplicates it. */
  targetIds: string[];
  skillIds: string[];
}

export interface Skill {
  id: string;
  name: string;
  description: string;
  instructions: string;
  builtIn: boolean;
  filePath: string;
}
