import { exec } from "node:child_process";
import { promisify } from "node:util";
import os from "node:os";

const execAsync = promisify(exec);

export interface GpuInfo {
  name: string;
  vramGB: number | null; // null when we couldn't determine it
  vendor: "nvidia" | "amd" | "intel" | "apple" | "unknown";
}

export interface HardwareProfile {
  platform: NodeJS.Platform;
  totalRamGB: number;
  cpuModel: string;
  cpuCores: number;
  gpus: GpuInfo[];
  freeDiskGB: number | null;
}

/**
 * Best-effort hardware probe for the model advisor (§1). Deliberately
 * cautious: GPU/VRAM detection on a general-purpose desktop, cross-platform,
 * without a native addon, is inherently approximate (Windows' own
 * Win32_VideoController.AdapterRAM is known to misreport on many modern
 * GPUs due to a 32-bit overflow). Every value here is a *signal* the
 * recommender weighs, never treated as exact — and the recommender always
 * degrades to a conservative, CPU-only assumption rather than guessing high
 * when a reading is missing or looks implausible.
 */
export async function probeHardware(): Promise<HardwareProfile> {
  const [gpus, freeDiskGB] = await Promise.all([detectGpus(), detectFreeDisk()]);
  return {
    platform: process.platform,
    totalRamGB: Math.round(os.totalmem() / 1024 / 1024 / 1024),
    cpuModel: os.cpus()[0]?.model ?? "unknown",
    cpuCores: os.cpus().length,
    gpus,
    freeDiskGB,
  };
}

function classifyVendor(name: string): GpuInfo["vendor"] {
  const n = name.toLowerCase();
  if (n.includes("nvidia") || n.includes("geforce") || n.includes("rtx") || n.includes("gtx")) return "nvidia";
  if (n.includes("amd") || n.includes("radeon")) return "amd";
  if (n.includes("apple") || n.includes("m1") || n.includes("m2") || n.includes("m3") || n.includes("m4")) return "apple";
  if (n.includes("intel")) return "intel";
  return "unknown";
}

async function detectGpus(): Promise<GpuInfo[]> {
  // Prefer nvidia-smi when present: it reports real VRAM, not the unreliable
  // OS-level figure. Safe to attempt on any platform; just fails silently
  // (caught below) when there's no NVIDIA GPU/driver.
  try {
    const { stdout } = await execAsync("nvidia-smi --query-gpu=name,memory.total --format=csv,noheader,nounits", {
      timeout: 5000,
    });
    const gpus = stdout
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [name, vram] = line.split(",").map((s) => s.trim());
        return { name, vramGB: Math.round(Number(vram) / 1024), vendor: "nvidia" as const };
      });
    if (gpus.length > 0) return gpus;
  } catch {
    // no nvidia-smi / no NVIDIA GPU — fall through
  }

  if (process.platform === "win32") {
    try {
      const { stdout } = await execAsync(
        'powershell -NoProfile -Command "Get-CimInstance Win32_VideoController | Select-Object Name,AdapterRAM | ConvertTo-Json"',
        { timeout: 8000 },
      );
      const parsed = JSON.parse(stdout);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      return list
        .filter((g) => g?.Name)
        .map((g) => ({
          name: g.Name,
          // AdapterRAM is frequently wrong/absent on modern GPUs (known
          // Windows reporting bug) — treat a 0 or absurd value as unknown
          // rather than trusting it.
          vramGB: g.AdapterRAM > 0 && g.AdapterRAM < 64 * 1024 ** 3 ? Math.round(g.AdapterRAM / 1024 ** 3) : null,
          vendor: classifyVendor(g.Name),
        }));
    } catch {
      return [];
    }
  }

  if (process.platform === "linux") {
    try {
      const { stdout } = await execAsync("lspci | grep -i 'vga\\|3d controller'", { timeout: 5000 });
      return stdout
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((line) => {
          const name = line.split(":").slice(2).join(":").trim() || line;
          return { name, vramGB: null, vendor: classifyVendor(name) };
        });
    } catch {
      return [];
    }
  }

  return [];
}

async function detectFreeDisk(): Promise<number | null> {
  try {
    if (process.platform === "win32") {
      const { stdout } = await execAsync(
        'powershell -NoProfile -Command "(Get-PSDrive -PSProvider FileSystem | Where-Object {$_.Name -eq (Get-Location).Drive.Name}).Free"',
        { timeout: 5000 },
      );
      const bytes = Number(stdout.trim());
      return Number.isFinite(bytes) ? Math.round(bytes / 1024 ** 3) : null;
    }
    const { stdout } = await execAsync("df -k . | tail -1 | awk '{print $4}'", { timeout: 5000 });
    const kb = Number(stdout.trim());
    return Number.isFinite(kb) ? Math.round(kb / 1024 / 1024) : null;
  } catch {
    return null;
  }
}
