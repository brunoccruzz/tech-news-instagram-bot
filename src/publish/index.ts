import { env } from "../config/env";
import type { Repo } from "../db/types";
import { logger } from "../lib/log";
import { escapeHtml } from "../lib/text";
import { alert, sendMessage } from "../telegram";
import { publishCarousel } from "./instagram";
import { currentToken } from "./token";

const log = logger("publish");

/** Publica um post aprovado. Em DRY_RUN só simula. */
export async function publishPost(repo: Repo, postId: string): Promise<void> {
  const post = await repo.getPost(postId);
  if (!post) throw new Error(`post ${postId} não encontrado`);
  if (post.status === "published") {
    log.info(`post ${postId} já foi publicado, nada a fazer`);
    return;
  }
  if (post.status !== "approved") throw new Error(`post ${postId} está "${post.status}", não "approved"`);

  if (env().DRY_RUN) {
    log.info(`DRY_RUN: publicaria ${post.image_urls.length} imagens de "${post.headline}"`);
    await sendMessage(`<b>DRY_RUN</b>: o post "${escapeHtml(post.headline)}" seria publicado agora.`);
    return;
  }

  try {
    const mediaId = await publishCarousel(post.image_urls, post.caption, await currentToken(repo));
    await repo.updatePost(postId, { status: "published", ig_media_id: mediaId, published_at: new Date().toISOString() });
    await sendMessage(`Publicado no Instagram: <b>${escapeHtml(post.headline)}</b>`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await repo.updatePost(postId, { status: "failed", error: msg });
    await alert(`Falha ao publicar "${post.headline}": ${msg}`);
    throw err;
  }
}
