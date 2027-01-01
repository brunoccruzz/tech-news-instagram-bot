import { join } from "node:path";
import { collect } from "../collect";
import { env } from "../config/env";
import { curate, startOfDayBrt } from "../curate";
import { publishHeld } from "../publish/held";
import { getRepo } from "../db";
import { logger } from "../lib/log";
import { publishPost } from "../publish";
import { renderCarousel } from "../render/render";
import { publicPhoto, uploadImages } from "../storage";
import { alert, formatPreview, sendAlbum, sendApproval, sendMessage } from "../telegram";
import { draftNews } from "../news";
import { buildCaption } from "../write/caption";
import { repoName } from "../write";

const log = logger("generate");

/**
 * Orquestra a rodada: collect → curate → lê a fonte → escreve → checa contra a fonte → foto → render → upload.
 * Passou nas checagens e SITE_AUTOPUBLISH ligado: vai ao site. Telegram só se TELEGRAM_POSTS estiver ligado.
 */
async function main(): Promise<void> {
  const { DRY_RUN, AUTO_PUBLISH, LLM_MODEL, SUPABASE_URL, TELEGRAM_POSTS, SITE_AUTOPUBLISH } = env();
  log.info(`início da rodada (SITE_AUTOPUBLISH=${SITE_AUTOPUBLISH}, TELEGRAM_POSTS=${TELEGRAM_POSTS}, DRY_RUN=${DRY_RUN}, modelo ${LLM_MODEL})`);
  const repo = getRepo();

  // Antes de tudo, pra sair mesmo quando a rodada não acha novidade. Erro aqui não derruba a rodada.
  if (SITE_AUTOPUBLISH) await publishHeld(repo, env().SITE_MAX_PER_DAY).catch((err) => log.error("não deu pra publicar a guardada", err));

  const { failed } = await collect(repo);
  if (failed.length > 0) log.warn(`feeds com erro: ${failed.join(", ")}`);

  const article = await curate(repo);
  if (!article?.id) return;

  let postId: string | undefined;
  try {
    const draft = await draftNews(repo, article);
    if (!draft.post) {
      // Fonte não lida: nada é escrito, a notícia fica de fora
      log.warn(`notícia barrada: ${draft.blocked}`);
      return;
    }
    const content = draft.post;
    const caption = buildCaption(content);
    // O blog dá mais destaque pra notícia que saiu em mais sites
    const sourceCount = draft.sourceCount ?? 1;
    const skill = article.theme === "skills" ? (await repo.getSkills([repoName(article.url)]))[0] : undefined;
    const slides = {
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
    };
    postId = await repo.insertPost({
      article_id: article.id,
      headline: content.headline,
      slides,
      caption,
      image_urls: [],
      status: "draft",
      theme: article.theme ?? null,
      repo_url: article.theme === "skills" ? article.url.replace(/^http:/, "https:") : null,
      trend_reason: article.trend_reason ?? null,
      check_report: draft.report,
      error: draft.blocked ?? null,
    });

    // Passo 4: render
    const outDir = join("out", postId);
    const photo = draft.photo?.url ? { url: draft.photo.url, credit: draft.photo.credit } : undefined;
    const files = await renderCarousel(content, outDir, photo);

    // Passo 5: upload (sem Supabase, as imagens ficam só no artefato do workflow)
    const imageUrls = await uploadImages(postId, files);
    // O blog usa a foto limpa, sem a manchete por cima
    const blogPhoto = photo && (await publicPhoto(postId, photo));
    await repo.updatePost(postId, {
      image_urls: imageUrls,
      slides: { ...slides, photo: blogPhoto },
    });

    // Blog: só vai ao ar se passou na checagem, com o automático ligado e dentro do limite do dia
    // Skill não conta no limite: a curadoria já segura em 1 por dia
    if (!draft.ok) {
      await repo.updatePost(postId, { status: "failed" });
      log.warn(`post ${postId} barrado: ${draft.blocked}`);
    } else if (SITE_AUTOPUBLISH && (article.theme === "skills" || (await repo.sitePublishedSince(startOfDayBrt())) < env().SITE_MAX_PER_DAY)) {
      await repo.updatePost(postId, { site_published_at: new Date().toISOString() });
      log.info(`post ${postId} publicado no site`);
    } else {
      log.info(`post ${postId} passou, mas não foi ao site (${SITE_AUTOPUBLISH ? "limite do dia, fica guardado pra amanhã" : "SITE_AUTOPUBLISH desligado"})`);
    }
    if (!TELEGRAM_POSTS) return;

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
