import { getRepo } from "../db";
import { logger } from "../lib/log";
import { refreshToken } from "../publish/instagram";
import { currentToken, TOKEN_EXPIRES_KEY, TOKEN_KEY } from "../publish/token";
import { alert } from "../telegram";

// Cron semanal: renova o token do Instagram e salva em settings
const log = logger("job:refresh-token");

try {
  const repo = getRepo();
  const { token, expiresAt } = await refreshToken(await currentToken(repo));
  await repo.setSetting(TOKEN_KEY, token);
  await repo.setSetting(TOKEN_EXPIRES_KEY, expiresAt);
  log.info(`token renovado, expira em ${expiresAt}`);
} catch (err) {
  log.error("refresh falhou", err);
  await alert(`Falha ao renovar o token do Instagram: ${err instanceof Error ? err.message : err}`);
  process.exitCode = 1;
}
