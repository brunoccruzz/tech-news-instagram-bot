import { hoursAgo } from "../collect";
import { startOfDayBrt } from "../curate";
import { sameStory, sameStoryStrict } from "../curate/coverage";
import type { PostWithArticle, Repo } from "../db/types";
import { logger } from "../lib/log";

const log = logger("guardadas");

/** Depois disso a notícia guardada ficou velha e não sai mais. */
export const HELD_MAX_HOURS = 48;

/** O assunto já está no site? Nos últimos 3 dias vale o critério frouxo da curadoria; até 7 dias, só assunto quase idêntico. */
export function alreadyOnSite(held: PostWithArticle, onSite: PostWithArticle[], now = new Date()): boolean {
  const same = (fn: typeof sameStory, p: PostWithArticle) => fn(held.article.title, p.article.title) || fn(held.headline, p.headline);
  return onSite.some((p) => {
    const at = p.created_at ?? "";
    return (at >= hoursAgo(72, now) && same(sameStory, p)) || (at >= hoursAgo(7 * 24, now) && same(sameStoryStrict, p));
  });
}

/**
 * Publica uma notícia que passou na checagem num dia anterior e ficou de fora pelo limite.
 * Só uma por rodada, pra sobrar vaga pra novidade do dia.
 */
export async function publishHeld(repo: Repo, maxPerDay: number, now = new Date()): Promise<string | undefined> {
  const today = startOfDayBrt(now);
  const held = (await repo.heldPosts(hoursAgo(HELD_MAX_HOURS, now))).filter((p) => (p.created_at ?? "") < today);
  if (held.length === 0 || (await repo.sitePublishedSince(today)) >= maxPerDay) return undefined;
  const onSite = await repo.approvedPosts();
  const next = held.find((p) => !alreadyOnSite(p, onSite, now));
  if (!next?.id) {
    log.info(`${held.length} guardada(s), mas o assunto já saiu no site`);
    return undefined;
  }
  await repo.updatePost(next.id, { site_published_at: now.toISOString() });
  log.info(`post ${next.id} estava guardado e foi pro site`);
  return next.id;
}
