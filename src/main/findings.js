import { promises as fs } from "node:fs";
import path from "node:path";
import { app } from "electron";
function findingsPath() {
    const base = app?.isReady?.() ? app.getPath("userData") : path.resolve(process.cwd(), "local-data");
    return path.join(base, "findings.json");
}
export async function listFindings() {
    try {
        const raw = await fs.readFile(findingsPath(), "utf8");
        return JSON.parse(raw);
    }
    catch {
        return [];
    }
}
export async function upsertFinding(finding) {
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
    const created = {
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
export async function deleteFinding(id) {
    const findings = (await listFindings()).filter((f) => f.id !== id);
    await save(findings);
}
async function save(findings) {
    const p = findingsPath();
    await fs.mkdir(path.dirname(p), { recursive: true });
    await fs.writeFile(p, JSON.stringify(findings, null, 2), "utf8");
}
