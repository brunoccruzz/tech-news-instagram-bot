import { CATEGORY_LABEL } from "../config/sources";
import { THEMES } from "../config/themes";
import type { Article } from "../db/types";
import { chat, extractJson, type ChatMessage } from "../llm/openrouter";
import { logger } from "../lib/log";
import { loadPrompt } from "../lib/prompts";
import { validatePostContent, type PostContent } from "./schema";

const log = logger("write");
export const MAX_RETRIES = 2;

/** "dono/repo" a partir do link do GitHub. */
export function repoName(url: string): string {
  return url.replace(/^https?:\/\/github\.com\//, "").replace(/\/+$/, "");
}

function skillInstructions(article: Article): string {
  return [
    "",
    "ATENÇÃO: este item é uma SKILL do Claude em alta no GitHub, não uma notícia.",
    `- Repositório: ${repoName(article.url)}. Em alta porque: ${article.trend_reason ?? "ganhou muitas estrelas"}.`,
    '- Cite como "segundo o repositório" (não "segundo a GitHub").',
    "- Slides: o que a skill faz; para que serve e pra quem é útil; um slide \"impact\" dizendo por que está em alta (use o motivo acima, com o número exato).",
    "- Não diga que é segura, testada, oficial ou da Anthropic. Não escreva comando de instalação.",
    '- Manchete no estilo "Skill do Claude que ..." ou "Essa skill faz o Claude ...".',
    "",
  ].join("\n");
}

/** Passo 3: gera o JSON do post. Tenta de novo até 2 vezes mandando o erro de validação. */
export async function writePost(article: Article): Promise<PostContent> {
  const prompt = loadPrompt("write", {
    titulo: article.title,
    resumo: article.summary || "(sem resumo no feed)",
    fonte: article.source_name,
    url: article.url,
    pais: article.source_country === "BR" ? "Brasil" : "internacional",
    editoria: `${article.category} (${CATEGORY_LABEL[article.category]})`,
    tema: article.theme ? THEMES[article.theme] : "-",
    extra: article.theme === "skills" ? skillInstructions(article) : "",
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
        const d = data as Record<string, unknown>;
        d.source = { name: article.source_name, url: article.url };
        d.theme = article.theme ?? null;
        d.repo = article.theme === "skills" ? { full_name: repoName(article.url), trend_reason: article.trend_reason ?? "" } : null;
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
