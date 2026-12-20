import { env, requireEnv } from "../config/env";
import { fetchWithRetry } from "../lib/http";
import { logger } from "../lib/log";

// Aponta o bot do Telegram para a Edge Function. Roda pelo workflow setup-supabase.
const log = logger("job:set-webhook");
const url = `${requireEnv("SUPABASE_URL")}/functions/v1/telegram-webhook`;
const res = await fetchWithRetry(
  `https://api.telegram.org/bot${requireEnv("TELEGRAM_BOT_TOKEN")}/setWebhook`,
  {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, secret_token: requireEnv("TELEGRAM_WEBHOOK_SECRET"), allowed_updates: ["callback_query"] }),
  },
  { label: "Telegram setWebhook" },
);
const json = (await res.json()) as { ok: boolean; description?: string };
if (!json.ok) {
  log.error(`setWebhook falhou: ${json.description}`);
  process.exitCode = 1;
} else {
  log.info(`webhook apontado para ${url} (${env().GH_REPO})`);
}
