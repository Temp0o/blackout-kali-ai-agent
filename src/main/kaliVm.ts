import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fsSync from "node:fs";

const execFileP = promisify(execFile);

export interface KaliVmConfig {
  /** Absolute path to the VM's .vmx file. */
  vmxPath: string;
  guestUsername: string;
  /** Stored locally, same trust model as a Target's own SSH password
   *  (targets.json already stores these in plain local JSON) -- this is a
   *  single-user local lab VM's own login, not a remote credential. */
  guestPassword: string;
  /** Path to vmrun.exe -- auto-detected if unset. */
  vmrunPath?: string;
}

export type KaliVmState = "stopped" | "starting" | "running" | "error";

export interface KaliVmStatus {
  state: KaliVmState;
  ip?: string;
  sshReady?: boolean;
  message?: string;
}

const COMMON_VMRUN_PATHS = [
  "C:\\Program Files (x86)\\VMware\\VMware Workstation\\vmrun.exe",
  "C:\\Program Files\\VMware\\VMware Workstation\\vmrun.exe",
  "C:\\Program Files (x86)\\VMware\\VMware Player\\vmrun.exe",
];

export async function findVmrun(configured?: string): Promise<string | null> {
  if (configured && fsSync.existsSync(configured)) return configured;
  for (const p of COMMON_VMRUN_PATHS) if (fsSync.existsSync(p)) return p;
  return null;
}

async function runVmrun(vmrunPath: string, args: string[], timeoutMs = 30_000): Promise<string> {
  const { stdout } = await execFileP(vmrunPath, ["-T", "ws", ...args], { timeout: timeoutMs });
  return stdout;
}

/** Is this specific .vmx among vmrun's currently-running VMs? */
export async function isVmRunning(vmrunPath: string, vmxPath: string): Promise<boolean> {
  const out = await runVmrun(vmrunPath, ["list"]);
  return out.toLowerCase().includes(vmxPath.toLowerCase());
}

/** Starts the VM headlessly and waits for a guest IP (requires VMware Tools
 *  in the guest, which the official Kali VMware image ships with). */
export async function startKaliVm(cfg: KaliVmConfig, onProgress?: (msg: string) => void): Promise<string> {
  const vmrunPath = await findVmrun(cfg.vmrunPath);
  if (!vmrunPath) throw new Error("vmrun.exe not found -- is VMware Workstation/Player installed? Set its path in Settings.");

  const already = await isVmRunning(vmrunPath, cfg.vmxPath);
  if (!already) {
    onProgress?.("Starting the Kali VM...");
    await runVmrun(vmrunPath, ["start", cfg.vmxPath, "nogui"], 60_000);
  } else {
    onProgress?.("VM already running...");
  }

  onProgress?.("Waiting for the guest IP address...");
  const ip = (await runVmrun(vmrunPath, ["getGuestIPAddress", cfg.vmxPath, "-wait"], 120_000)).trim();
  if (!ip) throw new Error("VM started but never reported a guest IP (VMware Tools may not be running in the guest).");
  return ip;
}

/** Enables and starts sshd inside the guest via VMware's guest-ops channel
 *  (not a network connection -- works even before SSH itself is up), using
 *  the exact "echo password | sudo -S ..." pattern since runProgramInGuest
 *  has no interactive stdin to answer a sudo password prompt directly. */
export async function enableSshInGuest(cfg: KaliVmConfig): Promise<void> {
  const vmrunPath = await findVmrun(cfg.vmrunPath);
  if (!vmrunPath) throw new Error("vmrun.exe not found.");
  const pw = cfg.guestPassword.replace(/'/g, "'\\''");
  const script = `echo '${pw}' | sudo -S systemctl enable --now ssh`;
  await runVmrun(vmrunPath, ["-gu", cfg.guestUsername, "-gp", cfg.guestPassword, "runProgramInGuest", cfg.vmxPath, "/bin/bash", "-c", script], 30_000);
}

export async function stopKaliVm(cfg: KaliVmConfig): Promise<void> {
  const vmrunPath = await findVmrun(cfg.vmrunPath);
  if (!vmrunPath) throw new Error("vmrun.exe not found.");
  await runVmrun(vmrunPath, ["stop", cfg.vmxPath, "soft"], 60_000);
}

export async function getKaliVmStatus(cfg: KaliVmConfig): Promise<KaliVmStatus> {
  const vmrunPath = await findVmrun(cfg.vmrunPath);
  if (!vmrunPath) return { state: "error", message: "vmrun.exe not found." };
  const running = await isVmRunning(vmrunPath, cfg.vmxPath);
  if (!running) return { state: "stopped" };
  try {
    const ip = (await runVmrun(vmrunPath, ["getGuestIPAddress", cfg.vmxPath], 10_000)).trim();
    return { state: "running", ip: ip || undefined };
  } catch {
    return { state: "running" };
  }
}
