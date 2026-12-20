import { collect } from "../collect";
import { env } from "../config/env";
import { curate } from "../curate";
import { getRepo } from "../db";
import { logger } from "../lib/log";
import { alert, formatPreview, sendMessage } from "../telegram";
import { buildCaption } from "../write/caption";
import { writePost } from "../write";

const log = logger("generate");

/** Orquestra a rodada. Fase 1: collect → curate → write → prévia em texto no Telegram. */
async function main(): Promise<void> {
  const { DRY_RUN, LLM_MODEL } = env();
  log.info(`início da rodada (DRY_RUN=${DRY_RUN}, modelo ${LLM_MODEL})`);
  const repo = getRepo();

  const { failed } = await collect(repo);
  if (failed.length > 0) log.warn(`feeds com erro: ${failed.join(", ")}`);

  const article = await curate(repo);
  if (!article?.id) return;

  let postId: string | undefined;
  try {
    const content = await writePost(article);
    const caption = buildCaption(content);
    postId = await repo.insertPost({
      article_id: article.id,
      headline: content.headline,
      slides: { ...content, caption: undefined },
      caption,
      image_urls: [],
      status: "draft",
    });
    const preview = formatPreview(content, caption, article.score);
    try {
      await sendMessage(preview);
    } catch (err) {
      // Não perde o post: mostra no log e segue com o erro
      log.warn("prévia não foi pro Telegram, segue no log:");
      console.log(`\n${preview.replace(/<[^>]+>/g, "")}\n`);
      throw err;
    }
    log.info(`post ${postId} gerado e enviado pra avaliação`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (postId) await repo.updatePost(postId, { status: "failed", error: msg });
    await alert(`Falha ao gerar post de "${article.title}": ${msg}`);
    throw err;
  }
}

main().catch((err) => {
  log.error("rodada falhou", err);
  process.exitCode = 1;
});
