import { Client } from "ssh2";
import type { CommandResult, ExecutionBackend } from "./types.js";

const DEFAULT_TIMEOUT_MS = 2 * 60 * 1000;

export interface SshConnectionConfig {
  host: string;
  port?: number;
  username: string;
  password?: string;
  privateKey?: string; // PEM contents, not a path — caller reads the file.
  passphrase?: string;
}

/**
 * Runs commands on a remote Kali box/VM over SSH (§5) — the path used both
 * for a real remote Kali target and for the Windows virtualization story
 * (§10), where the "remote" host is a local WSL2/VM instance reachable over
 * SSH on localhost. One-shot exec per command for now; a persistent
 * interactive PTY channel (for tools that need a live terminal, e.g. a
 * running `msfconsole` session) is the next increment on this file.
 */
export class SshExecutionBackend implements ExecutionBackend {
  readonly label: string;
  private client: Client | null = null;
  private connectPromise: Promise<Client> | null = null;

  constructor(private readonly cfg: SshConnectionConfig) {
    this.label = `ssh:${cfg.username}@${cfg.host}`;
  }

  private connect(): Promise<Client> {
    if (this.connectPromise) return this.connectPromise;
    this.connectPromise = new Promise((resolve, reject) => {
      const client = new Client();
      client
        .on("ready", () => {
          // A drop after this point (VM reboot, network blip) must not
          // leave runCommand replaying forever against a dead connection --
          // clear the cache so the next call reconnects from scratch.
          client.on("close", () => {
            if (this.client === client) {
              this.client = null;
              this.connectPromise = null;
            }
          });
          resolve(client);
        })
        .on("error", (err) => reject(err))
        .connect({
          host: this.cfg.host,
          port: this.cfg.port ?? 22,
          username: this.cfg.username,
          password: this.cfg.password,
          privateKey: this.cfg.privateKey,
          passphrase: this.cfg.passphrase,
          readyTimeout: 15_000,
        });
    });
    return this.connectPromise;
  }

  async runCommand(command: string, opts?: { timeoutMs?: number; pty?: boolean }): Promise<CommandResult> {
    const timeoutMs = opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const client = await this.connect();
    this.client = client;

    return new Promise((resolve, reject) => {
      // ncurses-based tools (airodump-ng, airmon-ng and the rest of the
      // aircrack-ng suite) open /dev/tty directly for their UI and hang
      // forever on a plain exec channel -- there is no controlling terminal
      // at all without a pty, so the open just never returns. Verified: the
      // exact same command sat with zero bytes of output for 50s+ without a
      // pty, and completed normally the moment one was requested. A pty
      // merges the remote process's stdout+stderr into one stream (that's
      // how a real terminal works), so callers that need the two kept
      // separate must not pass pty: true.
      const execOpts = opts?.pty ? { pty: true as const } : undefined;
      client.exec(command, execOpts ?? {}, (err, stream) => {
        if (err) return reject(err);
        let stdout = "";
        let stderr = "";
        let timedOut = false;

        const timer = setTimeout(() => {
          timedOut = true;
          stream.close();
        }, timeoutMs);

        stream
          .on("close", (code: number | null) => {
            clearTimeout(timer);
            resolve({ stdout, stderr, exitCode: code, timedOut });
          })
          .on("data", (d: Buffer) => (stdout += d.toString()))
          .stderr.on("data", (d: Buffer) => (stderr += d.toString()));
      });
    });
  }

  async dispose(): Promise<void> {
    this.client?.end();
    this.client = null;
    this.connectPromise = null;
  }
}
