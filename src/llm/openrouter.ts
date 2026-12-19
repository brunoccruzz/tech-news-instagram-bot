import { env, requireEnv } from "../config/env";
import { fetchWithRetry } from "../lib/http";
import { logger } from "../lib/log";

const log = logger("llm");
const URL = "https://openrouter.ai/api/v1/chat/completions";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface ChatResponse {
  model?: string;
  choices?: { finish_reason?: string; message?: { content?: string | null } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
  error?: { message?: string };
}

/** LLM_MODEL aceita um modelo ou uma lista separada por vírgula (os outros são reserva). */
export function parseModels(value: string): string[] {
  return value.split(",").map((m) => m.trim()).filter(Boolean);
}

/** Chamada genérica ao OpenRouter. O modelo vem sempre de LLM_MODEL. */
export async function chat(messages: ChatMessage[], opts: { temperature?: number; maxTokens?: number } = {}): Promise<string> {
  const models = parseModels(env().LLM_MODEL);
  const model = models[0] ?? "openrouter/free";
  const res = await fetchWithRetry(
    URL,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${requireEnv("OPENROUTER_API_KEY")}`,
        "Content-Type": "application/json",
        "X-Title": "tech-news-bot",
      },
      body: JSON.stringify({
        model,
        // Se o primeiro falhar ou estiver sem cota, o OpenRouter tenta os próximos
        ...(models.length > 1 ? { models } : {}),
        messages,
        response_format: { type: "json_object" },
        temperature: opts.temperature ?? 0.4,
        // Modelos com raciocínio gastam tokens antes de responder: pouco esforço e folga no limite
        max_tokens: opts.maxTokens ?? 6000,
        reasoning: { effort: "low", exclude: true },
      }),
    },
    { label: `OpenRouter ${model}`, timeoutMs: 150_000, retries: 2 },
  );
  const body = (await res.json()) as ChatResponse;
  if (!res.ok || body.error) throw new Error(`OpenRouter HTTP ${res.status}: ${body.error?.message ?? "erro desconhecido"}`);

  const choice = body.choices?.[0];
  const content = choice?.message?.content;
  if (!content) {
    throw new Error(`OpenRouter devolveu resposta vazia (modelo ${body.model ?? model}, finish_reason ${choice?.finish_reason ?? "?"})`);
  }
  const u = body.usage;
  log.info(
    `modelo ${body.model ?? model}: ${u?.prompt_tokens ?? "?"} tokens in, ${u?.completion_tokens ?? "?"} out` +
      (u?.cost !== undefined ? `, custo US$ ${u.cost}` : ""),
  );
  return content;
}

/** Extrai o primeiro objeto JSON da resposta (modelos às vezes cercam com ```json). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced?.[1] ?? text;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("resposta sem JSON");
  return JSON.parse(raw.slice(start, end + 1));
}
