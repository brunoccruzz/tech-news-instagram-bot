import { z } from "zod";
import { SOURCES, type Category } from "../config/sources";
import { THEMES, THEME_SLUGS, type Theme } from "../config/themes";
import type { Article, Repo } from "../db/types";
import { hoursAgo, MAX_AGE_HOURS } from "../collect";
import { chat, extractJson } from "../llm/openrouter";
import { logger } from "../lib/log";
import { loadPrompt } from "../lib/prompts";
import { truncate } from "../lib/text";
import { coverage, coverageBonus, sameStory } from "./coverage";
import { isAiLabLaunch, mentionsAi, mentionsAiLab } from "./labs";
import { isDenied } from "../collect/skills";

const log = logger("curate");

/** Máximo de notícias novas mandadas ao LLM por rodada (economiza tokens). */
export const MAX_CANDIDATES = 30;
/** Nota abaixo disso é descartada de vez. */
export const DISCARD_BELOW = 5;
export const MIN_SCORE_TO_POST = 6;
/** Título + palavras do link ("claude-opus-sonnet-5-6" vira "claude opus sonnet 5.6"), que ajudam a achar o mesmo assunto em outra língua. */
export function withSlug(a: Pick<Article, "title" | "url">): string {
  const slug = (a.url.split("/").filter(Boolean).pop() ?? "").replace(/(\d)-(\d)/g, "$1.$2").replace(/[-_]+/g, " ");
  return `${a.title} ${slug}`;
}

/** Editorias que podem virar post. Foco do perfil: só IA. */
export const POST_CATEGORIES: Category[] = ["ia"];

const OFFICIAL = new Set(SOURCES.filter((s) => s.official).map((s) => s.name));

/**
 * Bônus da nota final. Portal: repercussão (fontes que deram o mesmo assunto).
 * Novidade oficial e skill em alta quase nunca saem em vários sites, então valem como 3 fontes.
 */
export function finalBonus(a: Pick<Article, "source_name" | "theme">, otherSources: number): number {
  // Skill: meio ponto fixo, pra não passar na frente de lançamento grande do Claude ou do ChatGPT
  if (a.theme === "skills") return 0.5;
  return coverageBonus(OFFICIAL.has(a.source_name) ? Math.max(otherSources, 3) : otherSources);
}

/** No máximo 1 post de skill por dia: o resto do dia fica pras novidades. */
export const MAX_SKILL_POSTS_PER_DAY = 1;
/** Nenhum tema domina o dia: no máximo 2 notícias do mesmo tema. */
export const MAX_POSTS_PER_THEME_PER_DAY = 2;
/** "Outras" (NotebookLM, Perplexity, imagem e vídeo) só entra com novidade grande. */
export const MIN_SCORE_OUTRAS = 8;

/** Tira da disputa os temas que já bateram o limite do dia e as "outras" sem nota de novidade grande. */
export function balanceThemes(articles: Article[], todayThemes: (Theme | null | undefined)[]): Article[] {
  const count = new Map<string, number>();
  for (const t of todayThemes) if (t) count.set(t, (count.get(t) ?? 0) + 1);
  const cap = (t: Theme) => (t === "skills" ? MAX_SKILL_POSTS_PER_DAY : MAX_POSTS_PER_THEME_PER_DAY);
  return articles.filter(
    (a) => !a.theme || ((count.get(a.theme) ?? 0) < cap(a.theme) && (a.theme !== "outras" || (a.score ?? 0) >= MIN_SCORE_OUTRAS)),
  );
}

const scoresSchema = z.object({
  scores: z.array(
    z.object({
      i: z.number().int(),
      score: z.number().min(0).max(10),
      category: z.enum(["ia", "cyber", "hardware", "geral"]),
      theme: z.enum([...THEME_SLUGS, "fora"]).catch("fora"),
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
    if (OFFICIAL.has(a.source_name) || /claude|chatgpt|openai|anthropic|codex|gemini|deepmind|cursor|copilot|notebooklm|perplexity|\bgpt-?\d/i.test(t)) return 3;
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
    .map(
      (a, i) =>
        `${i} | ${a.source_name}${OFFICIAL.has(a.source_name) ? " (OFICIAL)" : ""} (${a.source_country}) | outras fontes: ${cover(a)} | ${a.title} | ${truncate(a.summary, 200)}`,
    )
    .join("\n");
}

/** Pede a nota ao LLM numa chamada só, para todas as candidatas. */
async function scoreWithLlm(
  articles: Article[],
  cover: (a: Article) => number,
  postedTitles: string[] = [],
): Promise<Map<number, { score: number; category: Category; theme: Theme | "fora" }>> {
  const prompt = loadPrompt("curate", {
    lista: formatList(articles, cover),
    postados: postedTitles.length > 0 ? postedTitles.map((t) => `- ${t}`).join("\n") : "(nenhum)",
  });
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const raw = await chat([{ role: "user", content: prompt }], { temperature: 0.2, maxTokens: 6000 });
      const parsed = scoresSchema.parse(extractJson(raw));
      return new Map(parsed.scores.map((s) => [s.i, { score: s.score, category: s.category, theme: s.theme }]));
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
/** Notícia fresca: publicada nas últimas 24h. Só vai até 48h (MAX_AGE_HOURS) quando não há nada bom mais novo. */
export const FRESH_HOURS = 24;

export function pickArticle(
  scored: Article[],
  opts: { hadBrToday: boolean; bonus?: (a: Article) => number; now?: Date },
): Article | undefined {
  const final = (a: Article) => (a.score ?? 0) + (opts.bonus?.(a) ?? 0);
  const all = scored
    .filter((a) => (a.score ?? 0) >= MIN_SCORE_TO_POST && POST_CATEGORIES.includes(a.category) && a.theme != null)
    .sort((a, b) => final(b) - final(a));
  const freshSince = hoursAgo(FRESH_HOURS, opts.now ?? new Date());
  const fresh = all.filter((a) => a.published_at >= freshSince);
  const eligible = fresh.length > 0 ? fresh : all;
  const best = eligible[0];
  if (!best || opts.hadBrToday || best.source_country === "BR") return best;

  const bestBr = eligible.find((a) => a.source_country === "BR");
  if (!bestBr) return best;
  return final(best) - final(bestBr) <= 1 ? bestBr : best;
}

/** Dá nota às novas e devolve as candidatas (sem assunto já postado) e a função de bônus. */
export async function scorePool(repo: Repo, now = new Date()) {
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

  const posted = (await repo.postsSince(hoursAgo(48, now))).filter((p) => p.status !== "failed");
  if (unscored.length > 0) {
    const scores = await scoreWithLlm(unscored, cover, posted.map((p) => p.title));
    for (const [i, s] of scores) {
      const article = unscored[i];
      if (!article?.id) continue;
      // Bônus de 1 ponto pra lançamento de lab de IA, além do que o prompt já pede
      const score = isAiLabLaunch(`${article.title} ${article.summary}`) ? Math.min(10, s.score + 1) : s.score;
      // Skill vem com tema do coletor; o resto, da curadoria. "fora" não vira post.
      const theme: Theme | null = article.theme ?? (s.theme in THEMES ? (s.theme as Theme) : null);
      const category: Category = theme ? "ia" : s.category;
      article.score = score;
      article.category = category;
      article.theme = theme;
      await repo.updateArticle(article.id, {
        score,
        category,
        theme,
        status: score < DISCARD_BELOW ? "discarded" : "new",
      });
    }
  }

  // Não repete assunto que já virou post nas últimas 48h (mesma notícia vinda de outro site)
  const scored = pool.filter(
    (a) =>
      a.score != null && a.score >= DISCARD_BELOW &&
      !(a.theme === "skills" && isDenied({ full_name: a.url.replace(/^https:\/\/github\.com\//, ""), description: a.summary ?? null })) &&
      !posted.some((p) => sameStory(a.title, p.title) || sameStory(withSlug(a), p.title)),
  );
  const bonus = (a: Article) => finalBonus(a, cover(a));
  return { scored, cover, bonus };
}

/** Lista ordenada pela nota final, só das que podem virar post (pra conferir a seleção). */
export function rankEligible(scored: Article[], bonus: (a: Article) => number): { article: Article; final: number }[] {
  return scored
    .filter((a) => (a.score ?? 0) >= MIN_SCORE_TO_POST && POST_CATEGORIES.includes(a.category) && a.theme != null)
    .map((article) => ({ article, final: (article.score ?? 0) + bonus(article) }))
    .sort((a, b) => b.final - a.final);
}

/** Passo 2: dá nota às novas e devolve a escolhida (já marcada como selected). */
export async function curate(repo: Repo, now = new Date()): Promise<Article | undefined> {
  const { scored, cover, bonus } = await scorePool(repo, now);
  const today = (await repo.postsSince(startOfDayBrt(now))).filter((p) => p.status !== "rejected" && p.status !== "failed");
  const hadBrToday = today.some((p) => p.source_country === "BR");
  const pool = balanceThemes(scored, today.map((p) => p.theme));
  const chosen = pickArticle(pool, { hadBrToday, bonus, now });

  if (!chosen?.id) {
    log.info("nenhuma notícia com nota suficiente nesta rodada");
    return undefined;
  }
  await repo.updateArticle(chosen.id, { status: "selected" });
  log.info(`escolhida: [${chosen.score}, +${cover(chosen)} fontes, tema ${chosen.theme}] ${chosen.title} (${chosen.source_name})`);
  return chosen;
}
