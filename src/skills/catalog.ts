// Catálogo de skills (aba Skills do site): estrelas com histórico, crescimento em 7 dias,
// resumo em português e comando de instalação quando o README traz um.
import { z } from "zod";
import { AREAS, toArea, type Area } from "../config/areas";
import { githubHeaders, licenseId, type RepoInfo } from "../collect/skills";
import type { Repo, SkillRow } from "../db/types";
import { fetchWithRetry } from "../lib/http";
import { logger } from "../lib/log";
import { chat, extractJson } from "../llm/openrouter";
import { truncate } from "../lib/text";

const log = logger("skills");
const MAX_HISTORY = 30;
const DAY = 86_400_000;

type History = SkillRow["star_history"];

/** Acrescenta a leitura de hoje (uma por 12h no máximo) e guarda as 30 últimas. */
export function addReading(history: History, stars: number, now = new Date()): History {
  const last = history.at(-1);
  const fresh = !last || now.getTime() - new Date(last.at).getTime() >= DAY / 2;
  const next = fresh ? [...history, { at: now.toISOString(), stars }] : [...history.slice(0, -1), { at: last.at, stars }];
  return next.slice(-MAX_HISTORY);
}

/**
 * Estrelas ganhas em 7 dias, pela leitura mais antiga com pelo menos 7 dias.
 * Repositório com menos de 7 dias de vida: todas as estrelas contam. Sem histórico suficiente: null.
 */
export function growth7d(history: History, stars: number, createdAt: string, now = new Date()): number | null {
  if (now.getTime() - new Date(createdAt).getTime() <= 7 * DAY) return stars;
  const old = [...history].reverse().find((h) => now.getTime() - new Date(h.at).getTime() >= 7 * DAY);
  return old ? stars - old.stars : null;
}

/** Comando de instalar, só se o README trouxer um de verdade. */
export function extractInstall(readme: string): string | null {
  const patterns = [
    /\/plugin\s+marketplace\s+add\s+[\w./@-]+/i,
    /\/plugin\s+install\s+[\w./@:-]+/i,
    /claude\s+plugin\s+install\s+[\w./@:-]+/i,
    /npx\s+(?:-y\s+)?skills\s+add\s+[\w./@:-]+/i,
    /npx\s+(?:-y\s+)?[\w@./-]*skill[\w@./-]*\s+(?:add|install)\s+[\w./@:-]+/i,
  ];
  for (const p of patterns) {
    const m = readme.match(p);
    if (m) return m[0].trim();
  }
  return null;
}

async function fetchReadme(fullName: string): Promise<string> {
  const res = await fetchWithRetry(
    `https://api.github.com/repos/${fullName}/readme`,
    { headers: { ...githubHeaders(), Accept: "application/vnd.github.raw" } },
    { label: "GitHub README", retries: 1 },
  );
  return res.ok ? (await res.text()).slice(0, 40_000) : "";
}

const summariesSchema = z.object({
  skills: z.array(z.object({ full_name: z.string(), summary: z.string().min(5).max(200), purpose: z.string().min(5).max(300), area: z.unknown().optional() })),
});

/** Resumo e "para que serve" em português, numa chamada só pra todas as skills novas. */
async function summarize(items: { full_name: string; description: string; readme: string }[]) {
  if (items.length === 0) return new Map<string, { summary: string; purpose: string; area: Area }>();
  const list = items
    .map((s) => `### ${s.full_name}\nDescrição: ${s.description}\nREADME (trecho): ${truncate(s.readme.replace(/\s+/g, " "), 1200)}`)
    .join("\n\n");
  const prompt =
    "Para cada skill do Claude abaixo (repositório do GitHub), escreva em português do Brasil, tom simples:\n" +
    '- "summary": o que a skill faz, em UMA frase curta (até 20 palavras).\n' +
    '- "purpose": para que serve na prática, pra quem é útil (até 35 palavras).\n' +
    `- "area": a área principal, uma destas chaves: ${Object.keys(AREAS).join(", ")}.\n` +
    "Use só o que está na descrição e no README. Não invente recursos, números nem diga que é segura ou oficial.\n\n" +
    `${list}\n\nResponda só com JSON: {"skills":[{"full_name":"dono/repo","summary":"...","purpose":"...","area":"codigo"}]}`;
  try {
    const raw = await chat([{ role: "user", content: prompt }], { temperature: 0.2, maxTokens: 4000 });
    const parsed = summariesSchema.parse(extractJson(raw));
    return new Map(parsed.skills.map((s) => [s.full_name, { summary: s.summary, purpose: s.purpose, area: toArea(s.area) }]));
  } catch (err) {
    log.warn(`resumo das skills falhou: ${err instanceof Error ? err.message : err}`);
    return new Map<string, { summary: string; purpose: string; area: Area }>();
  }
}

/** Atualiza o catálogo com as skills em alta desta rodada e devolve as linhas atualizadas. */
export async function updateCatalog(repo: Repo, repos: RepoInfo[], now = new Date()): Promise<SkillRow[]> {
  if (repos.length === 0) return [];
  const existing = new Map((await repo.getSkills(repos.map((r) => r.full_name))).map((s) => [s.full_name, s]));

  const readmes = new Map<string, string>();
  for (const r of repos) {
    const old = existing.get(r.full_name);
    if (!old?.summary || old.install_command == null) {
      readmes.set(r.full_name, await fetchReadme(r.full_name).catch(() => ""));
    }
  }
  const summaries = await summarize(
    repos
      .filter((r) => !existing.get(r.full_name)?.summary || !existing.get(r.full_name)?.area)
      .map((r) => ({ full_name: r.full_name, description: r.description ?? "", readme: readmes.get(r.full_name) ?? "" })),
  );

  const rows: SkillRow[] = repos.map((r) => {
    const old = existing.get(r.full_name);
    const history = addReading(old?.star_history ?? [], r.stargazers_count, now);
    const sum = summaries.get(r.full_name);
    return {
      full_name: r.full_name,
      name: r.full_name.split("/")[1] ?? r.full_name,
      summary: old?.summary ?? sum?.summary ?? null,
      purpose: old?.purpose ?? sum?.purpose ?? null,
      area: old?.area ?? sum?.area ?? null,
      // Quem foi tirado (revisão manual ou repositório sumido) continua fora mesmo voltando na busca
      removed_at: old?.removed_at ?? null,
      description: r.description ?? "",
      repo_url: r.html_url.replace(/^http:/, "https:"),
      stars: r.stargazers_count,
      stars_checked_at: now.toISOString(),
      stars_growth_7d: growth7d(history, r.stargazers_count, r.created_at, now),
      star_history: history,
      install_command: old?.install_command ?? extractInstall(readmes.get(r.full_name) ?? ""),
      license: licenseId(r),
      repo_created_at: r.created_at,
    };
  });
  await repo.upsertSkills(rows);
  log.info(`catálogo: ${rows.length} skills atualizadas`);
  return rows;
}

/** Quantas skills antigas têm as estrelas relidas por rodada. */
export const REFRESH_PER_RUN = 40;

/**
 * Relê as estrelas das skills com leitura mais antiga (as que saíram do "em alta" também).
 * Repositório que sumiu (404/451) ganha removed_at: o site esconde, a linha fica.
 */
export async function refreshStale(repo: Repo, limit = REFRESH_PER_RUN, now = new Date()): Promise<{ updated: number; removed: number }> {
  const stale = await repo.staleSkills(limit);
  let updated = 0;
  let removed = 0;
  for (const s of stale) {
    if (now.getTime() - new Date(s.stars_checked_at).getTime() < DAY / 2) continue;
    try {
      const res = await fetchWithRetry(`https://api.github.com/repos/${s.full_name}`, { headers: githubHeaders() }, { label: "GitHub repo", retries: 1 });
      if (res.status === 404 || res.status === 451) {
        await repo.updateSkill(s.full_name, { removed_at: now.toISOString() });
        removed++;
        continue;
      }
      if (!res.ok) continue;
      const r = (await res.json()) as RepoInfo;
      const history = addReading(s.star_history ?? [], r.stargazers_count, now);
      await repo.updateSkill(s.full_name, {
        stars: r.stargazers_count,
        stars_checked_at: now.toISOString(),
        star_history: history,
        stars_growth_7d: growth7d(history, r.stargazers_count, s.repo_created_at, now),
        description: r.description ?? s.description,
        license: licenseId(r) ?? s.license,
      });
      updated++;
    } catch (err) {
      log.warn(`não deu pra reler ${s.full_name}: ${err instanceof Error ? err.message : err}`);
    }
  }
  if (stale.length) log.info(`catálogo: ${updated} skills antigas relidas, ${removed} marcadas como fora do ar`);
  return { updated, removed };
}

/** Motivo de estar em alta, pro post e pro card do site. */
export function skillTrendReason(s: SkillRow, now = new Date()): string {
  const fmt = (n: number) => n.toLocaleString("pt-BR");
  const days = Math.max(1, Math.round((now.getTime() - new Date(s.repo_created_at).getTime()) / DAY));
  if (days > 7 && s.stars_growth_7d != null) return `+${fmt(s.stars_growth_7d)} estrelas no GitHub em 7 dias`;
  return `${fmt(s.stars)} estrelas no GitHub em ${days} ${days === 1 ? "dia" : "dias"}`;
}
