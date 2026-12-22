import { z } from "zod";
import type { Category } from "../config/sources";
import type { Article, Repo } from "../db/types";
import { hoursAgo, MAX_AGE_HOURS } from "../collect";
import { chat, extractJson } from "../llm/openrouter";
import { logger } from "../lib/log";
import { loadPrompt } from "../lib/prompts";
import { truncate } from "../lib/text";
import { coverage, coverageBonus, sameStory } from "./coverage";
import { isAiLabLaunch, mentionsAi, mentionsAiLab } from "./labs";

const log = logger("curate");

/** Máximo de notícias novas mandadas ao LLM por rodada (economiza tokens). */
export const MAX_CANDIDATES = 30;
/** Nota abaixo disso é descartada de vez. */
export const DISCARD_BELOW = 5;
export const MIN_SCORE_TO_POST = 6;
/** Editorias que podem virar post. Foco do perfil: só IA. */
export const POST_CATEGORIES: Category[] = ["ia"];

const scoresSchema = z.object({
  scores: z.array(
    z.object({
      i: z.number().int(),
      score: z.number().min(0).max(10),
      category: z.enum(["ia", "cyber", "hardware", "geral"]),
    }),
  ),
});

/** Máximo de notícias da mesma fonte por rodada, pra um feed grande não ocupar todas as vagas. */
export const MAX_PER_SOURCE = 4;

/** Escolhe quais notícias sem nota vão pro LLM: as mais novas, garantindo espaço pras brasileiras. */
export function pickCandidates(articles: Article[], max = MAX_CANDIDATES, perSource = MAX_PER_SOURCE): Article[] {
  const count = new Map<string, number>();
  // Notícias que citam labs de IA (OpenAI, Anthropic...) entram primeiro, depois as outras de IA, depois as mais novas
  const rank = (a: Article) => {
    const t = `${a.title} ${a.summary}`;
    return mentionsAiLab(t) ? 2 : mentionsAi(t) ? 1 : 0;
  };
  const sorted = [...articles]
    .sort((a, b) => rank(b) - rank(a) || b.published_at.localeCompare(a.published_at))
    .filter((a) => {
      const n = count.get(a.source_name) ?? 0;
      count.set(a.source_name, n + 1);
      return n < perSource;
    });
  const br = sorted.filter((a) => a.source_country === "BR").slice(0, Math.ceil(max / 2));
  const rest = sorted.filter((a) => !br.includes(a)).slice(0, max - br.length);
  return [...br, ...rest];
}

function formatList(articles: Article[], cover: (a: Article) => number): string {
  return articles
    .map((a, i) => `${i} | ${a.source_name} (${a.source_country}) | outras fontes: ${cover(a)} | ${a.title} | ${truncate(a.summary, 160)}`)
    .join("\n");
}

/** Pede a nota ao LLM numa chamada só, para todas as candidatas. */
async function scoreWithLlm(
  articles: Article[],
  cover: (a: Article) => number,
): Promise<Map<number, { score: number; category: Category }>> {
  const prompt = loadPrompt("curate", { lista: formatList(articles, cover) });
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const raw = await chat([{ role: "user", content: prompt }], { temperature: 0.2, maxTokens: 6000 });
      const parsed = scoresSchema.parse(extractJson(raw));
      return new Map(parsed.scores.map((s) => [s.i, { score: s.score, category: s.category }]));
    } catch (err) {
      log.warn(`notas inválidas (tentativa ${attempt + 1}/3): ${err instanceof Error ? err.message : err}`);
    }
  }
  throw new Error("curadoria falhou: o LLM não devolveu notas válidas");
}

/** Início do dia em Brasília (UTC-3), em ISO. */
export function startOfDayBrt(now = new Date()): string {
  const brt = new Date(now.getTime() - 3 * 3600_000);
  brt.setUTCHours(0, 0, 0, 0);
  return new Date(brt.getTime() + 3 * 3600_000).toISOString();
}

/**
 * Escolhe a notícia do post: só editorias de POST_CATEGORIES, ordenadas pela nota + bônus de repercussão.
 * Regra do "1 brasileira por dia": se ainda não saiu post BR hoje, prefere uma BR quando ela está perto da melhor.
 */
export function pickArticle(
  scored: Article[],
  opts: { hadBrToday: boolean; bonus?: (a: Article) => number },
): Article | undefined {
  const final = (a: Article) => (a.score ?? 0) + (opts.bonus?.(a) ?? 0);
  const eligible = scored
    .filter((a) => (a.score ?? 0) >= MIN_SCORE_TO_POST && POST_CATEGORIES.includes(a.category))
    .sort((a, b) => final(b) - final(a));
  const best = eligible[0];
  if (!best || opts.hadBrToday || best.source_country === "BR") return best;

  const bestBr = eligible.find((a) => a.source_country === "BR");
  if (!bestBr) return best;
  return final(best) - final(bestBr) <= 1 ? bestBr : best;
}

/** Passo 2: dá nota às novas e devolve a escolhida (já marcada como selected). */
export async function curate(repo: Repo, now = new Date()): Promise<Article | undefined> {
  const pool = await repo.newArticles(hoursAgo(MAX_AGE_HOURS, now));
  const unscored = pickCandidates(pool.filter((a) => a.score == null));
  log.info(`${pool.length} notícias na fila, ${unscored.length} sem nota vão pro LLM`);

  // Repercussão: compara com tudo que foi coletado nas últimas 72h, inclusive as já descartadas
  const recent = await repo.recentArticles(hoursAgo(72, now));
  const coverCache = new Map<string, number>();
  const cover = (a: Article) => {
    const key = a.id ?? a.url;
    if (!coverCache.has(key)) coverCache.set(key, coverage(a, recent));
    return coverCache.get(key)!;
  };

  if (unscored.length > 0) {
    const scores = await scoreWithLlm(unscored, cover);
    for (const [i, s] of scores) {
      const article = unscored[i];
      if (!article?.id) continue;
      // Bônus de 1 ponto pra lançamento de lab de IA, além do que o prompt já pede
      const score = isAiLabLaunch(`${article.title} ${article.summary}`) ? Math.min(10, s.score + 1) : s.score;
      article.score = score;
      article.category = s.category;
      await repo.updateArticle(article.id, {
        score,
        category: s.category,
        status: score < DISCARD_BELOW ? "discarded" : "new",
      });
    }
  }

  // Não repete assunto que já virou post nas últimas 48h (mesma notícia vinda de outro site)
  const posted = (await repo.postsSince(hoursAgo(48, now))).filter((p) => p.status !== "failed");
  const scored = pool.filter(
    (a) => a.score != null && a.score >= DISCARD_BELOW && !posted.some((p) => sameStory(a.title, p.title)),
  );
  const today = await repo.postsSince(startOfDayBrt(now));
  const hadBrToday = today.some((p) => p.source_country === "BR" && p.status !== "rejected" && p.status !== "failed");
  const chosen = pickArticle(scored, { hadBrToday, bonus: (a) => coverageBonus(cover(a)) });

  if (!chosen?.id) {
    log.info("nenhuma notícia com nota suficiente nesta rodada");
    return undefined;
  }
  await repo.updateArticle(chosen.id, { status: "selected" });
  log.info(`escolhida: [${chosen.score}, +${cover(chosen)} fontes] ${chosen.title} (${chosen.source_name})`);
  return chosen;
}
