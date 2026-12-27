import { promises as fs } from "node:fs";
import path from "node:path";
import { app } from "electron";
function projectsPath() {
    const base = app?.isReady?.() ? app.getPath("userData") : path.resolve(process.cwd(), "local-data");
    return path.join(base, "projects.json");
}
export async function listProjects() {
    try {
        const raw = await fs.readFile(projectsPath(), "utf8");
        return JSON.parse(raw);
    }
    catch {
        return [];
    }
}
export async function upsertProject(project) {
    const projects = await listProjects();
    if (project.id) {
        const idx = projects.findIndex((p) => p.id === project.id);
        if (idx >= 0) {
            projects[idx] = { ...projects[idx], ...project, id: project.id };
            await save(projects);
            return projects[idx];
        }
    }
    const created = {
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
export async function deleteProject(id) {
    const projects = (await listProjects()).filter((p) => p.id !== id);
    await save(projects);
}
async function save(projects) {
    const p = projectsPath();
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, JSON.stringify(projects, null, 2), "utf8");
}
