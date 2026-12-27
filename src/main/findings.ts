import { promises as fs } from "node:fs";
import path from "node:path";
import { app } from "electron";
import type { Finding } from "../shared/types.js";

function findingsPath(): string {
  const base = app?.isReady?.() ? app.getPath("userData") : path.resolve(process.cwd(), "local-data");
  return path.join(base, "findings.json");
}

export async function listFindings(): Promise<Finding[]> {
  try {
    const raw = await fs.readFile(findingsPath(), "utf8");
    return JSON.parse(raw) as Finding[];
  } catch {
    return [];
  }
}

export async function upsertFinding(
  finding: Omit<Finding, "id" | "createdAt" | "updatedAt"> & { id?: string },
): Promise<Finding> {
  const findings = await listFindings();
  const now = Date.now();
  if (finding.id) {
    const idx = findings.findIndex((f) => f.id === finding.id);
    if (idx >= 0) {
      findings[idx] = { ...findings[idx], ...finding, id: finding.id, updatedAt: now };
      await save(findings);
      return findings[idx];
    }
  }
  const created: Finding = {
    id: crypto.randomUUID(),
    targetId: finding.targetId,
    title: finding.title,
    detail: finding.detail,
    severity: finding.severity,
    status: finding.status ?? "open",
    createdAt: now,
    updatedAt: now,
  };
  findings.push(created);
  await save(findings);
  return created;
}

export async function deleteFinding(id: string): Promise<void> {
  const findings = (await listFindings()).filter((f) => f.id !== id);
  await save(findings);
}

async function save(findings: Finding[]): Promise<void> {
  const p = findingsPath();
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, JSON.stringify(findings, null, 2), "utf8");
}
