import { promises as fs } from "node:fs";
import path from "node:path";
import { app } from "electron";
import type { Target } from "../shared/types.js";

function targetsPath(): string {
  const base = app?.isReady?.() ? app.getPath("userData") : path.resolve(process.cwd(), "local-data");
  return path.join(base, "targets.json");
}

export async function listTargets(): Promise<Target[]> {
  try {
    const raw = await fs.readFile(targetsPath(), "utf8");
    const targets = JSON.parse(raw) as Target[];
    // Targets saved before scopeType existed default to "host-network" --
    // the assumption the UI always made implicitly, now made explicit.
    return targets.map((t) => ({ ...t, scopeType: t.scopeType ?? "host-network" }));
  } catch {
    return [];
  }
}

export async function upsertTarget(target: Omit<Target, "id" | "createdAt"> & { id?: string }): Promise<Target> {
  const targets = await listTargets();
  if (target.id) {
    const idx = targets.findIndex((t) => t.id === target.id);
    if (idx >= 0) {
      targets[idx] = { ...targets[idx], ...target, id: target.id };
      await save(targets);
      return targets[idx];
    }
  }
  const created: Target = {
    id: crypto.randomUUID(),
    name: target.name,
    scopeType: target.scopeType ?? "host-network",
    scope: target.scope,
    notes: target.notes,
    createdAt: Date.now(),
  };
  targets.push(created);
  await save(targets);
  return created;
}

export async function deleteTarget(id: string): Promise<void> {
  const targets = (await listTargets()).filter((t) => t.id !== id);
  await save(targets);
}

async function save(targets: Target[]): Promise<void> {
  const p = targetsPath();
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, JSON.stringify(targets, null, 2), "utf8");
}
