import { logger } from "./log";

const log = logger("http");

export interface RetryOptions {
  timeoutMs?: number;
  retries?: number;
  label?: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** fetch com timeout e retry simples (para erro de rede, 429 e 5xx). */
export async function fetchWithRetry(
  url: string,
  init: RequestInit = {},
  { timeoutMs = 15_000, retries = 2, label = url }: RetryOptions = {},
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
      if (res.status === 429 || res.status >= 500) {
        // O corpo diz se o limite é por minuto ou por dia (OpenRouter: "free-models-per-day")
        const detail = (await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 160);
        throw new Error(`HTTP ${res.status}${detail ? ` ${detail}` : ""}`);
      }
      return res;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (attempt < retries) {
        log.warn(`${label}: falhou (${msg}), tentando de novo (${attempt + 1}/${retries})`);
        await sleep(1000 * 2 ** attempt);
      } else {
        log.error(`${label}: falhou depois de ${retries + 1} tentativas (${msg})`);
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
