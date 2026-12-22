import { publisherName } from "../config/publisher";
// Monta uma notícia pro blog: lê a fonte, escreve, checa contra a fonte e escolhe a foto.
// Usado pela rodada normal (generate) e pelo teste de qualidade (quality-test).
import { hoursAgo } from "../collect";
import { sameStory } from "../curate/coverage";
import type { Article, Repo } from "../db/types";
import { newsPhoto, type NewsPhoto } from "../images/news";
import { fetchSource } from "../source";
import { verifyPost } from "../verify";
import { writePost } from "../write";
import type { PostContent } from "../write/schema";

/** No máximo isso por dia no site, mesmo que mais notícias passem. */
export const SITE_MAX_PER_DAY = 6;

export interface NewsDraft {
  ok: boolean;
  /** Por que não vai ao ar (fonte não lida, checagem reprovou...). */
  blocked?: string;
  post?: PostContent;
  photo?: NewsPhoto;
  report: {
    source_read: boolean;
    source_chars: number;
    source_reason?: string;
    verdict?: "pass" | "fail";
    rounds?: number;
    issues?: string[];
    history?: string[];
  };
  sourceText?: string;
}

/** Outras fontes que deram a mesma notícia nas últimas 72h (a principal fica em primeiro). */
async function otherSources(repo: Repo, article: Article): Promise<{ name: string; url: string }[]> {
  const recent = await repo.recentArticles(hoursAgo(72));
  const seen = new Set([article.source_name]);
  const out: { name: string; url: string }[] = [];
  for (const r of recent) {
    if (seen.has(r.source_name) || !/^https:\/\//.test(r.url) || !sameStory(article.title, r.title)) continue;
    seen.add(r.source_name);
    out.push({ name: publisherName(r.source_name), url: r.url });
  }
  return out.slice(0, 4);
}

export async function draftNews(repo: Repo, article: Article): Promise<NewsDraft> {
  const source = await fetchSource(article.url);
  const report: NewsDraft["report"] = { source_read: source.ok, source_chars: source.text.length, source_reason: source.reason };
  if (!source.ok) return { ok: false, blocked: `fonte não lida: ${source.reason}`, report };

  const written = await writePost(article, source.text);
  const checked = await verifyPost(article, source.text, written);
  Object.assign(report, { verdict: checked.verdict, rounds: checked.rounds, issues: checked.issues, history: checked.history });

  const post = checked.post;
  if (post.article) post.article.sources = [{ name: publisherName(article.source_name), url: article.url }, ...(await otherSources(repo, article))];
  const photo = await newsPhoto(article, source.image, post.image_query, post.category);

  if (checked.verdict !== "pass") return { ok: false, blocked: `checagem reprovou: ${checked.issues.join(" | ")}`, post, photo, report, sourceText: source.text };
  return { ok: true, post, photo, report, sourceText: source.text };
}
