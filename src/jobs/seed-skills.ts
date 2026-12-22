// Põe no catálogo as skills de um carrossel (ex: o de estreia), com a área do time e a data do post.
// Uso: CAROUSEL=content/skills-times-2026-12-22.json npm run seed:skills
import { readFileSync } from "node:fs";
import { toArea } from "../config/areas";
import { githubHeaders, type RepoInfo } from "../collect/skills";
import { getRepo } from "../db";
import { fetchWithRetry } from "../lib/http";
import { logger } from "../lib/log";
import { skillsCarouselSchema } from "../render/skills-carousel";
import { updateCatalog } from "../skills/catalog";

const log = logger("seed-skills");
const file = process.env.CAROUSEL ?? "content/skills-times-2026-12-22.json";
const carousel = skillsCarouselSchema.parse(JSON.parse(readFileSync(file, "utf8")));
const repo = getRepo();

const area = new Map<string, string>();
const what = new Map<string, string>();
const infos: RepoInfo[] = [];
for (const team of carousel.teams) {
  for (const s of team.skills) {
    area.set(s.repo, toArea(team.area));
    what.set(s.repo, s.what);
    const res = await fetchWithRetry(`https://api.github.com/repos/${s.repo}`, { headers: githubHeaders() }, { label: "GitHub repo", retries: 1 });
    if (!res.ok) {
      log.warn(`${s.repo}: GitHub respondeu ${res.status}, fica de fora`);
      continue;
    }
    infos.push((await res.json()) as RepoInfo);
  }
}
const rows = await updateCatalog(repo, infos);
const postedAt = new Date(`${carousel.stars_at}T12:00:00-03:00`).toISOString();
for (const r of rows) {
  const a = area.get(r.full_name);
  const spotlight = carousel.spotlight?.includes(r.full_name);
  await repo.updateSkill(r.full_name, { area: a ?? r.area ?? null, summary: r.summary ?? what.get(r.full_name) ?? null, ...(spotlight ? {} : { last_posted_at: postedAt }) });
}
log.info(`${rows.length} skills do carrossel no catálogo (${file})`);
