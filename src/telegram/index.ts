import { env } from "../config/env";
import { CATEGORY_LABEL } from "../config/sources";
import { fetchWithRetry } from "../lib/http";
import { logger } from "../lib/log";
import { truncate } from "../lib/text";
import type { PostContent } from "../write/schema";

const log = logger("telegram");
const TG_LIMIT = 4096;
const SLIDE_LABEL = { context: "Contexto", impact: "Por que importa", protect: "Como se proteger" } as const;

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Envia texto (HTML) pro chat configurado. Sem Telegram configurado, imprime no console. */
export async function sendMessage(html: string): Promise<void> {
  const { TELEGRAM_BOT_TOKEN: token, TELEGRAM_CHAT_ID: chatId } = env();
  const text = truncate(html, TG_LIMIT);
  if (!token || !chatId) {
    log.warn("Telegram não configurado, mostrando no console:");
    console.log(`\n${text.replace(/<[^>]+>/g, "")}\n`);
    return;
  }
  const res = await fetchWithRetry(
    `https://api.telegram.org/bot${token}/sendMessage`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
    },
    { label: "Telegram sendMessage", timeoutMs: 15_000, retries: 2 },
  );
  if (!res.ok) throw new Error(`Telegram HTTP ${res.status}: ${await res.text()}`);
}

/** Prévia em texto do post (Fase 1), pra avaliar a qualidade antes do design. */
export function formatPreview(post: PostContent, caption: string, score?: number | null): string {
  const slides = post.slides
    .map((s, i) => `<b>${i + 2}. ${SLIDE_LABEL[s.type]}</b>\n${escapeHtml(s.text)}`)
    .join("\n\n");
  return [
    `<b>[${CATEGORY_LABEL[post.category]}]</b>${score != null ? ` nota ${score}` : ""}`,
    `<b>1. Capa:</b> ${escapeHtml(post.headline)}`,
    `Destaque: ${escapeHtml(post.highlight_words.join(", "))}`,
    slides,
    `<b>Final:</b> Fonte: ${escapeHtml(post.source.name)}`,
    `<b>Legenda:</b>\n${escapeHtml(caption)}`,
    `<a href="${escapeHtml(post.source.url)}">Matéria original</a> | foto: "${escapeHtml(post.image_query)}"`,
  ].join("\n\n");
}

export async function alert(message: string): Promise<void> {
  try {
    await sendMessage(`<b>Erro no bot</b>\n${escapeHtml(message)}`);
  } catch (err) {
    log.error("não consegui mandar o alerta", err);
  }
}
