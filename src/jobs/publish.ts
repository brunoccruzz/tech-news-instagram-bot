import { getRepo } from "../db";
import { logger } from "../lib/log";
import { publishPost } from "../publish";

// Disparado pelo webhook do Telegram (repository_dispatch) ou à mão: POST_ID=... npm run publish
const log = logger("job:publish");
const postId = process.env.POST_ID?.trim();

if (!postId) {
  log.error("POST_ID não informado");
  process.exitCode = 1;
} else {
  publishPost(getRepo(), postId).catch((err) => {
    log.error("publicação falhou", err);
    process.exitCode = 1;
  });
}
