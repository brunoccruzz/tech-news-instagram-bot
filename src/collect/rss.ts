import Parser from "rss-parser";
import type { Source } from "../config/sources";
import type { Article } from "../db/types";
import { fetchWithRetry } from "../lib/http";
import { logger } from "../lib/log";
import { stripHtml, truncate } from "../lib/text";
import { normalizeUrl } from "./dedup";

const log = logger("rss");
const parser = new Parser();

export async function fetchFeed(source: Source): Promise<Article[]> {
  const res = await fetchWithRetry(
    source.url,
    { headers: { "User-Agent": "Mozilla/5.0 (compatible; tech-news-bot/0.1)" } },
    { label: `RSS ${source.name}`, timeoutMs: 15_000, retries: 1 },
  );
  if (!res.ok) throw new Error(`RSS ${source.name}: HTTP ${res.status}`);
  const feed = await parser.parseString(await res.text());

  return feed.items.flatMap((item): Article[] => {
    if (!item.link || !item.title) return [];
    const published = item.isoDate ?? item.pubDate;
    const date = published ? new Date(published) : new Date();
    const summary = stripHtml(item.contentSnippet ?? item.content ?? item.summary ?? "");
    return [
      {
        url: normalizeUrl(item.link),
        title: `${source.titlePrefix ?? ""}${stripHtml(item.title)}`,
        summary: truncate(summary, 1500),
        source_name: source.name,
        source_country: source.country,
        category: source.category,
        published_at: Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString(),
        status: "new",
      },
    ];
  });
}

/** Lê todos os feeds em paralelo. Feed com erro é logado e ignorado. */
export async function fetchAllFeeds(sources: Source[]): Promise<{ articles: Article[]; failed: string[] }> {
  const results = await Promise.allSettled(sources.map(fetchFeed));
  const articles: Article[] = [];
  const failed: string[] = [];
  results.forEach((r, i) => {
    const name = sources[i]!.name;
    if (r.status === "fulfilled") {
      log.info(`${name}: ${r.value.length} itens`);
      articles.push(...r.value);
    } else {
      log.warn(`${name}: falhou (${r.reason instanceof Error ? r.reason.message : r.reason})`);
      failed.push(name);
    }
  });
  return { articles, failed };
}
