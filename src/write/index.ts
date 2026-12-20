import { CATEGORY_LABEL } from "../config/sources";
import type { Article } from "../db/types";
import { chat, extractJson, type ChatMessage } from "../llm/openrouter";
import { logger } from "../lib/log";
import { loadPrompt } from "../lib/prompts";
import { validatePostContent, type PostContent } from "./schema";

const log = logger("write");
export const MAX_RETRIES = 2;

/** Passo 3: gera o JSON do post. Tenta de novo até 2 vezes mandando o erro de validação. */
export async function writePost(article: Article): Promise<PostContent> {
  const prompt = loadPrompt("write", {
    titulo: article.title,
    resumo: article.summary || "(sem resumo no feed)",
    fonte: article.source_name,
    url: article.url,
    pais: article.source_country === "BR" ? "Brasil" : "internacional",
    editoria: `${article.category} (${CATEGORY_LABEL[article.category]})`,
  });
  const messages: ChatMessage[] = [{ role: "user", content: prompt }];

  let lastError = "";
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const raw = await chat(messages, { temperature: 0.4, maxTokens: 6000 });
    let data: unknown;
    try {
      data = extractJson(raw);
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    if (data !== undefined) {
      // A fonte vem da notícia, nunca do LLM
      if (typeof data === "object" && data !== null) {
        (data as Record<string, unknown>).source = { name: article.source_name, url: article.url };
      }
      const result = validatePostContent(data);
      if (result.ok) return result.post;
      lastError = result.error;
    }
    log.warn(`JSON inválido (tentativa ${attempt + 1}/${MAX_RETRIES + 1}): ${lastError}`);
    messages.push(
      { role: "assistant", content: raw },
      { role: "user", content: `O JSON não passou na validação:\n${lastError}\nCorrija e devolva só o JSON.` },
    );
  }
  throw new Error(`geração do post falhou: ${lastError}`);
}
