import { publisherName } from "../config/publisher";
// Monta uma notícia pro blog: lê a fonte, escreve, checa contra a fonte e escolhe a foto.
// Usado pela rodada normal (generate) e pelo teste de qualidade (quality-test).
import { hoursAgo } from "../collect";
import { strictCoverage } from "../curate/coverage";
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
  /** Quantos sites deram a mesma notícia, contando a principal (critério rígido). */
  sourceCount?: number;
}

export async function draftNews(repo: Repo, article: Article): Promise<NewsDraft> {
  const source = await fetchSource(article.url);
  const report: NewsDraft["report"] = { source_read: source.ok, source_chars: source.text.length, source_reason: source.reason };
  if (!source.ok) return { ok: false, blocked: `fonte não lida: ${source.reason}`, report };

  const written = await writePost(article, source.text);
  const checked = await verifyPost(article, source.text, written);
  Object.assign(report, { verdict: checked.verdict, rounds: checked.rounds, issues: checked.issues, history: checked.history });

  const post = checked.post;
  // Só a fonte que o redator leu aparece como fonte; as outras viram só a contagem ("Saiu em N sites")
  if (post.article) post.article.sources = [{ name: publisherName(article.source_name), url: article.url }];
  const sourceCount = 1 + strictCoverage(article, await repo.recentArticles(hoursAgo(72)));
  const photo = await newsPhoto(article, source.image, post.image_query, post.category);

  if (checked.verdict !== "pass") return { ok: false, blocked: `checagem reprovou: ${checked.issues.join(" | ")}`, post, photo, report, sourceText: source.text, sourceCount };
  return { ok: true, post, photo, report, sourceText: source.text, sourceCount };
}
