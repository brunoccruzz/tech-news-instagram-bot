// Aplica uma revisão manual do catálogo (content/skills-revisao-*.json): preenche os textos das skills que passaram
// e marca removed_at nas que não passaram. Acha a linha sem diferenciar maiúscula. Uso: REVIEW=... npm run seed:review
import { readFileSync } from "node:fs";
import { z } from "zod";
import { toArea } from "../config/areas";
import { getRepo } from "../db";
import { logger } from "../lib/log";

const log = logger("seed-review");
const keep = z.object({
  full_name: z.string(),
  area: z.string(),
  summary: z.string().min(10),
  purpose: z.string().min(10),
  when_to_use: z.array(z.string()).min(1).max(4),
  example: z.string(),
  cautions: z.array(z.string()).max(4),
  works_with: z.array(z.string()),
});
const file = process.env.REVIEW ?? "content/skills-revisao-2026-12-22.json";
const review = z
  .object({ keep: z.array(keep), remove: z.array(z.object({ full_name: z.string(), reason: z.string() })) })
  .parse(JSON.parse(readFileSync(file, "utf8")));

const repo = getRepo();
const byLower = new Map((await repo.skills()).map((s) => [s.full_name.toLowerCase(), s.full_name]));
let updated = 0;
let removed = 0;
const missing: string[] = [];

for (const s of review.keep) {
  const name = byLower.get(s.full_name.toLowerCase());
  if (!name) { missing.push(s.full_name); continue; }
  const { full_name: _, area, ...texts } = s;
  await repo.updateSkill(name, { ...texts, area: toArea(area), removed_at: null });
  updated++;
}
for (const r of review.remove) {
  const name = byLower.get(r.full_name.toLowerCase());
  if (!name) { missing.push(r.full_name); continue; }
  await repo.updateSkill(name, { removed_at: new Date().toISOString() });
  log.info(`removida: ${name} (${r.reason})`);
  removed++;
}
log.info(`${updated} atualizadas, ${removed} removidas${missing.length ? `, não achadas: ${missing.join(", ")}` : ""}`);
