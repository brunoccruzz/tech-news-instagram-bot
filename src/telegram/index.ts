import { readFileSync } from "node:fs";
import { THEMES } from "../config/themes";
import { basename } from "node:path";
import { env } from "../config/env";
import { CATEGORY_LABEL } from "../config/sources";
import { fetchWithRetry } from "../lib/http";
import { logger } from "../lib/log";
import { escapeHtml, truncate } from "../lib/text";

export { escapeHtml };
import type { PostContent } from "../write/schema";

const log = logger("telegram");
const TG_LIMIT = 4096;
const SLIDE_LABEL = { context: "Contexto", impact: "Por que importa", protect: "Como se proteger" } as const;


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
    `<b>[${post.theme ? THEMES[post.theme] : CATEGORY_LABEL[post.category]}]</b>${score != null ? ` nota ${score}` : ""}` +
      (post.repo ? `\n${escapeHtml(post.repo.trend_reason)}` : ""),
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

async function tgCall(method: string, body: FormData | Record<string, unknown>): Promise<unknown> {
  const token = env().TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("Telegram não configurado");
  const isForm = body instanceof FormData;
  const res = await fetchWithRetry(
    `https://api.telegram.org/bot${token}/${method}`,
    {
      method: "POST",
      headers: isForm ? undefined : { "Content-Type": "application/json" },
      body: isForm ? body : JSON.stringify(body),
    },
    { label: `Telegram ${method}`, timeoutMs: 60_000, retries: 2 },
  );
  const json = (await res.json()) as { ok: boolean; result?: unknown; description?: string };
  if (!json.ok) throw new Error(`Telegram ${method}: ${json.description}`);
  return json.result;
}

/** Manda os slides como álbum (até 10), subindo os arquivos direto, sem precisar de URL pública. */
export async function sendAlbum(files: string[]): Promise<void> {
  const { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } = env();
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    log.warn(`Telegram não configurado, slides em: ${files.join(", ")}`);
    return;
  }
  const form = new FormData();
  form.set("chat_id", TELEGRAM_CHAT_ID);
  const media = files.slice(0, 10).map((file, i) => {
    form.set(`f${i}`, new Blob([readFileSync(file)], { type: "image/jpeg" }), basename(file));
    return { type: "photo", media: `attach://f${i}` };
  });
  form.set("media", JSON.stringify(media));
  await tgCall("sendMediaGroup", form);
}

/** Texto do post com botões Aprovar / Rejeitar. Devolve o id da mensagem. */
export async function sendApproval(postId: string, html: string): Promise<number | undefined> {
  const { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } = env();
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    await sendMessage(html);
    return undefined;
  }
  const result = (await tgCall("sendMessage", {
    chat_id: TELEGRAM_CHAT_ID,
    text: truncate(html, TG_LIMIT),
    parse_mode: "HTML",
    disable_web_page_preview: true,
    reply_markup: {
      inline_keyboard: [[
        { text: "Aprovar", callback_data: `approve:${postId}` },
        { text: "Rejeitar", callback_data: `reject:${postId}` },
      ]],
    },
  })) as { message_id: number };
  return result.message_id;
}
