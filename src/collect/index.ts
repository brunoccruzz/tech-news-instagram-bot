import { SOURCES } from "../config/sources";
import type { Repo } from "../db/types";
import { logger } from "../lib/log";
import { dedupe } from "./dedup";
import { fetchAllFeeds } from "./rss";
import { refreshStale, updateCatalog, skillTrendReason } from "../skills/catalog";
import { fetchTrendingRepos, MAX_SKILLS, toArticle } from "./skills";

const log = logger("collect");
export const MAX_AGE_HOURS = 48;

export function hoursAgo(h: number, now = new Date()): string {
  return new Date(now.getTime() - h * 3600_000).toISOString();
}

/** Passo 1: lê os feeds, descarta velhas e duplicadas e salva as novas. */
export async function collect(repo: Repo): Promise<{ inserted: number; failed: string[] }> {
  const [{ articles, failed }, trending] = await Promise.all([
    fetchAllFeeds(SOURCES.filter((s) => s.enabled !== false)),
    fetchTrendingRepos(),
  ]);
  // Skills: atualiza o catálogo (aba Skills do site) e as 5 mais rápidas viram candidatas a post
  try {
    const catalog = await updateCatalog(repo, trending);
    const reason = new Map(catalog.map((s) => [s.full_name, skillTrendReason(s)]));
    articles.push(...trending.slice(0, MAX_SKILLS).map((r) => toArticle(r, new Date(), reason.get(r.full_name))));
    await refreshStale(repo);
  } catch (err) {
    log.warn(`catálogo de skills falhou: ${err instanceof Error ? err.message : err}`);
  }
  const cutoff = hoursAgo(MAX_AGE_HOURS);
  const fresh = articles
    .filter((a) => a.published_at >= cutoff)
    .sort((a, b) => b.published_at.localeCompare(a.published_at));

  // Compara com o que já foi coletado nos últimos 3 dias
  const known = await repo.recentArticles(hoursAgo(72));
  const unique = dedupe(fresh, known);
  // As repetidas de outras fontes também são salvas, como descartadas: não viram post,
  // mas contam na repercussão da notícia (src/curate/coverage.ts)
  const echoes = fresh.filter((a) => !unique.includes(a)).map((a) => ({ ...a, status: "discarded" as const }));
  const inserted = await repo.insertArticles([...unique, ...echoes]);
  log.info(`${articles.length} lidas, ${fresh.length} recentes, ${unique.length} únicas, ${inserted} novas salvas`);
  return { inserted, failed };
}
