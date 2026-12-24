export interface CommandResult {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  timedOut: boolean;
}

/**
 * Where agent-driven commands actually run (§5): the local Kali host, or a
 * remote Kali box/VM/WSL instance over SSH. The agent core and the Execute
 * tool (src/main/agent/tools.ts) talk to this interface only — never to
 * child_process or ssh2 directly — so the Windows virtualization path (§10)
 * is just another backend, not special-cased logic in the agent.
 */
export interface ExecutionBackend {
  readonly label: string;
  runCommand(command: string, opts?: { timeoutMs?: number; pty?: boolean }): Promise<CommandResult>;
  dispose(): Promise<void>;
}
