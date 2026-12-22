// Grava no catálogo a varredura de skills (content/skills-varredura-*.json): textos próprios,
// instalações do skills.sh e estrelas do dia. Não apaga nada nem mexe em first_seen_at.
// Uso: SWEEP=content/skills-varredura-2026-12-22.json npm run seed:sweep
import { readFileSync } from "node:fs";
import { z } from "zod";
import { toArea } from "../config/areas";
import { getRepo } from "../db";
import type { SkillRow } from "../db/types";
import { logger } from "../lib/log";
import { addReading } from "../skills/catalog";

const log = logger("seed-sweep");
const https = z.string().regex(/^https:\/\//);
const item = z.object({
  full_name: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  name: z.string(),
  summary: z.string().min(10),
  purpose: z.string().min(10),
  description: z.string(),
  repo_url: https,
  stars: z.number().int().nonnegative(),
  license: z.string().nullable(),
  repo_created_at: z.string(),
  repo_updated_at: z.string(),
  install_command: z.string().nullable(),
  area: z.string(),
  author: z.string(),
  when_to_use: z.array(z.string()).min(1).max(4),
  example: z.string(),
  cautions: z.array(z.string()).max(4),
  works_with: z.array(z.string()),
  installs: z.number().int().nullable(),
  installs_source: z.string().nullable(),
  installs_url: https.nullable(),
  installs_at: z.string().nullable(),
  evidence: z.string().nullable().optional(),
  evidence_url: https.nullable().optional(),
  evidence_by_author: z.boolean().nullable().optional(),
  skill_count: z.number().int().nullable(),
});
const file = process.env.SWEEP ?? "content/skills-varredura-2026-12-22.json";
const { skills } = z.object({ skills: z.array(item) }).parse(JSON.parse(readFileSync(file, "utf8")));

const repo = getRepo();
const existing = new Map((await repo.getSkills(skills.map((s) => s.full_name))).map((s) => [s.full_name, s]));
const now = new Date();
const rows: SkillRow[] = skills.map((s) => {
  const old = existing.get(s.full_name);
  return {
    ...s,
    area: toArea(s.area),
    evidence: s.evidence ?? null,
    evidence_url: s.evidence_url ?? null,
    evidence_by_author: s.evidence_by_author ?? null,
    stars_checked_at: now.toISOString(),
    star_history: addReading(old?.star_history ?? [], s.stars, now),
    stars_growth_7d: old?.stars_growth_7d ?? null,
    removed_at: null,
  };
});
await repo.upsertSkills(rows);
log.info(`${rows.length} skills da varredura gravadas (${existing.size} já estavam no catálogo)`);
