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

// Sem raciocínio a resposta sai mais rápida e não estoura o limite de tokens.
// Alguns modelos exigem raciocínio: aí usamos esforço baixo.
const REASONING_OFF = { enabled: false };
const REASONING_LOW = { effort: "low", exclude: true };

async function callModel(
  model: string,
  messages: ChatMessage[],
  opts: { temperature?: number; maxTokens?: number },
  reasoning: object,
): Promise<string> {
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
        messages,
        temperature: opts.temperature ?? 0.4,
        max_tokens: opts.maxTokens ?? 6000,
        reasoning,
        response_format: { type: "json_object" },
      }),
    },
    // Modelo grátis com 429 costuma ficar assim por um tempo: melhor ir pro próximo da lista
    { label: `OpenRouter ${model}`, timeoutMs: 150_000, retries: 1 },
  ).catch((err: unknown) => {
    throw new Error(err instanceof Error ? err.message : String(err));
  });
  const body = (await res.json()) as ChatResponse;
  if (!res.ok || body.error) throw new Error(`HTTP ${res.status}: ${body.error?.message ?? "erro desconhecido"}`);

  const choice = body.choices?.[0];
  const content = choice?.message?.content;
  if (!content) throw new Error(`resposta vazia (finish_reason ${choice?.finish_reason ?? "?"})`);
  const u = body.usage;
  log.info(
    `modelo ${body.model ?? model}: ${u?.prompt_tokens ?? "?"} tokens in, ${u?.completion_tokens ?? "?"} out` +
      (u?.cost !== undefined ? `, custo US$ ${u.cost}` : ""),
  );
  return content;
}

/** Rodadas extras quando todos os modelos grátis devolvem 429 (limite por minuto): espera e tenta a lista de novo. */
export const RATE_LIMIT_WAITS_MS = [30_000, 60_000];

/** Chamada ao OpenRouter. Tenta os modelos de LLM_MODEL em ordem até um responder. */
export async function chat(
  messages: ChatMessage[],
  opts: { temperature?: number; maxTokens?: number } = {},
  waits: number[] = RATE_LIMIT_WAITS_MS,
): Promise<string> {
  const models = parseModels(env().LLM_MODEL);
  let errors: string[] = [];
  for (let round = 0; round <= waits.length; round++) {
    if (round > 0) {
      log.warn(`todos os modelos com limite (429), esperando ${waits[round - 1]! / 1000}s`);
      await new Promise((r) => setTimeout(r, waits[round - 1]));
    }
    errors = [];
    for (const model of models) {
      try {
        return await callModel(model, messages, opts, REASONING_OFF);
      } catch (err) {
        let msg = err instanceof Error ? err.message : String(err);
        if (/reasoning is mandatory/i.test(msg)) {
          try {
            return await callModel(model, messages, opts, REASONING_LOW);
          } catch (err2) {
            msg = err2 instanceof Error ? err2.message : String(err2);
          }
        }
        log.warn(`${model} falhou (${msg}), tentando o próximo`);
        errors.push(`${model}: ${msg}`);
      }
    }
    // Só vale esperar se o problema foi limite; erro de outro tipo não melhora com o tempo
    if (!errors.every((e) => /\b429\b/.test(e))) break;
    // Limite do dia não volta em um minuto: não adianta esperar
    if (errors.some((e) => /per-day/i.test(e))) break;
  }
  throw new Error(`nenhum modelo respondeu. ${errors.join(" | ")}`);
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
