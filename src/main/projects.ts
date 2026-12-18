import { promises as fs } from "node:fs";
import path from "node:path";
import { app } from "electron";
import type { Project } from "../shared/types.js";

function projectsPath(): string {
  const base = app?.isReady?.() ? app.getPath("userData") : path.resolve(process.cwd(), "local-data");
  return path.join(base, "projects.json");
}

export async function listProjects(): Promise<Project[]> {
  try {
    const raw = await fs.readFile(projectsPath(), "utf8");
    return JSON.parse(raw) as Project[];
  } catch {
    return [];
  }
}

export async function upsertProject(
  project: Omit<Project, "id" | "createdAt"> & { id?: string },
): Promise<Project> {
  const projects = await listProjects();
  if (project.id) {
    const idx = projects.findIndex((p) => p.id === project.id);
    if (idx >= 0) {
      projects[idx] = { ...projects[idx], ...project, id: project.id };
      await save(projects);
      return projects[idx];
    }
  }
  const created: Project = {
    id: crypto.randomUUID(),
    name: project.name,
    description: project.description,
    targetIds: project.targetIds ?? [],
    skillIds: project.skillIds ?? [],
    createdAt: Date.now(),
  };
  projects.push(created);
  await save(projects);
  return created;
}

export async function deleteProject(id: string): Promise<void> {
  const projects = (await listProjects()).filter((p) => p.id !== id);
  await save(projects);
}

async function save(projects: Project[]): Promise<void> {
  const p = projectsPath();
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, JSON.stringify(projects, null, 2), "utf8");
}
