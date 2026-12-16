import { promises as fs } from "node:fs";
import path from "node:path";
import type { Skill } from "../../shared/types.js";

/**
 * Skills (§8) are plain Markdown files under `skills/`, each with a small
 * frontmatter-ish header the agent and UI can parse, and a body of
 * instructions the model follows when the skill is invoked. Directly
 * editable by the user with any text editor — nothing opaque. The two
 * premade Wi-Fi skills ship here; skill *synthesis* from real agent runs
 * (writing a new file here from a completed task) is a later increment on
 * top of this storage layer.
 */

function skillsDir(): string {
  return path.resolve(process.cwd(), "skills");
}

function parseSkillFile(filePath: string, raw: string): Skill {
  const nameMatch = raw.match(/^#\s*(.+)$/m);
  const descMatch = raw.match(/^>\s*(.+)$/m);
  return {
    id: path.basename(filePath, ".md"),
    name: nameMatch?.[1]?.trim() ?? path.basename(filePath, ".md"),
    description: descMatch?.[1]?.trim() ?? "",
    instructions: raw,
    builtIn: true,
    filePath,
  };
}

export async function listSkills(): Promise<Skill[]> {
  const dir = skillsDir();
  let files: string[] = [];
  try {
    files = (await fs.readdir(dir)).filter((f) => f.endsWith(".md"));
  } catch {
    return [];
  }
  const skills: Skill[] = [];
  for (const file of files) {
    const full = path.join(dir, file);
    const raw = await fs.readFile(full, "utf8");
    skills.push(parseSkillFile(full, raw));
  }
  return skills;
}

export async function readSkill(id: string): Promise<Skill | null> {
  const full = path.join(skillsDir(), `${id}.md`);
  try {
    const raw = await fs.readFile(full, "utf8");
    return parseSkillFile(full, raw);
  } catch {
    return null;
  }
}

/** Overwrites a skill file's contents — this is what makes built-ins directly editable. */
export async function writeSkill(id: string, instructions: string): Promise<void> {
  const full = path.join(skillsDir(), `${id}.md`);
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, instructions, "utf8");
}
