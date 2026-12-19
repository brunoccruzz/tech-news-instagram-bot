import { SOURCES } from "../config/sources";
import { fetchAllFeeds } from "../collect/rss";
import { logger } from "../lib/log";

// Valida os feeds sem gravar nada e sem gastar LLM: `npm run dev:collect`
const log = logger("check-feeds");
const { articles, failed } = await fetchAllFeeds(SOURCES);
log.info(`${articles.length} itens lidos de ${SOURCES.length - failed.length}/${SOURCES.length} feeds`);
if (failed.length > 0) {
  log.warn(`com erro: ${failed.join(", ")}`);
  process.exitCode = 1;
}
