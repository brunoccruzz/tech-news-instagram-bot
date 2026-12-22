import { join } from "node:path";
import { collect } from "../collect";
import { env } from "../config/env";
import { curate } from "../curate";
import { coverage } from "../curate/coverage";
import { getRepo } from "../db";
import { findBackground } from "../images";
import { logger } from "../lib/log";
import { publishPost } from "../publish";
import { renderCarousel } from "../render/render";
import { publicPhoto, uploadImages } from "../storage";
import { alert, formatPreview, sendAlbum, sendApproval, sendMessage } from "../telegram";
import { buildCaption } from "../write/caption";
import { repoName, writePost } from "../write";

const log = logger("generate");

/** Orquestra a rodada: collect → curate → write → render → upload → aprovação (ou publicação automática). */
async function main(): Promise<void> {
  const { DRY_RUN, AUTO_PUBLISH, LLM_MODEL, SUPABASE_URL } = env();
  log.info(`início da rodada (DRY_RUN=${DRY_RUN}, AUTO_PUBLISH=${AUTO_PUBLISH}, modelo ${LLM_MODEL})`);
  const repo = getRepo();

  const { failed } = await collect(repo);
  if (failed.length > 0) log.warn(`feeds com erro: ${failed.join(", ")}`);

  const article = await curate(repo);
  if (!article?.id) return;

  let postId: string | undefined;
  try {
    const content = await writePost(article);
    const caption = buildCaption(content);
    // O blog dá mais destaque pra notícia que saiu em mais sites
    const recent = await repo.recentArticles(new Date(Date.now() - 72 * 3600_000).toISOString());
    const sourceCount = 1 + coverage(article, recent);
    const skill = article.theme === "skills" ? (await repo.getSkills([repoName(article.url)]))[0] : undefined;
    postId = await repo.insertPost({
      article_id: article.id,
      headline: content.headline,
      slides: {
        ...content,
        caption: undefined,
        source_count: sourceCount,
        // Dados da skill pro site (aba Skills); install só se veio do README
        skill: skill
          ? {
              name: skill.name,
              purpose: skill.purpose ?? undefined,
              stars: skill.stars,
              stars_at: skill.stars_checked_at,
              stars_week: skill.stars_growth_7d ?? undefined,
              install: skill.install_command ?? undefined,
            }
          : undefined,
      },
      caption,
      image_urls: [],
      status: "draft",
      theme: article.theme ?? null,
      repo_url: article.theme === "skills" ? article.url.replace(/^http:/, "https:") : null,
      trend_reason: article.trend_reason ?? null,
    });

    // Passo 4: render
    const outDir = join("out", postId);
    const photo = await findBackground(content.image_query, { scene: content.image_prompt, outDir: join(outDir, "fonte"), category: content.category });
    const files = await renderCarousel(content, outDir, photo);

    // Passo 5: upload (sem Supabase, as imagens ficam só no artefato do workflow)
    const imageUrls = await uploadImages(postId, files);
    // O blog usa a foto limpa, sem a manchete por cima
    const blogPhoto = photo && (await publicPhoto(postId, photo));
    await repo.updatePost(postId, {
      image_urls: imageUrls,
      slides: { ...content, caption: undefined, source_count: sourceCount, photo: blogPhoto },
    });

    const preview = formatPreview(content, caption, article.score);
    const canApprove = Boolean(SUPABASE_URL) && imageUrls.length > 0;
    const autoOk = AUTO_PUBLISH && content.category !== "cyber" && canApprove;

    if (autoOk) {
      // Modo automático: cyber nunca entra aqui
      await repo.updatePost(postId, { status: "approved" });
      await sendAlbum(files);
      await sendMessage(`${preview}\n\n<i>Modo automático: publicando.</i>`);
      await publishPost(repo, postId);
      return;
    }

    // Passo 6: prévia no Telegram
    try {
      await sendAlbum(files);
      if (canApprove) {
        const messageId = await sendApproval(postId, preview);
        await repo.updatePost(postId, { status: "pending_approval", telegram_message_id: messageId ?? null });
      } else {
        await sendMessage(`${preview}\n\n<i>Aprovação desligada até o Supabase estar configurado.</i>`);
      }
    } catch (err) {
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
