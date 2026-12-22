import { toBlogPost } from "../blog/content";
import { postPath } from "../blog/html";
import { env } from "../config/env";
import { getRepo } from "../db";
import { escapeHtml } from "../lib/text";
import { logger } from "../lib/log";
import { sendMessage } from "../telegram";

// Avisa no Telegram que o post aprovado (POST_ID) entrou no blog.
const log = logger("blog:aviso");

async function main(): Promise<void> {
  const row = await getRepo().getPost(process.env.POST_ID?.trim() ?? "");
  const post = row && toBlogPost(row);
  if (!post) {
    log.warn("post não entrou no blog, nada a avisar");
    return;
  }
  const url = `${env().BLOG_URL.replace(/\/$/, "")}${postPath(post)}`;
  await sendMessage(`No ar no blog: <a href="${escapeHtml(url)}">${escapeHtml(post.headline)}</a>`);
}

main().catch((err) => {
  log.error("aviso do blog falhou", err);
  process.exitCode = 1;
});
