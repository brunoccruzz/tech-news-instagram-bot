import { env, requireEnv } from "../config/env";
import { fetchWithRetry } from "../lib/http";
import { logger } from "../lib/log";

const log = logger("instagram");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Instagram API com login do Instagram (graph.instagram.com). Só aceita JPEG em URL pública.
function base(): string {
  return `https://graph.instagram.com/${env().IG_API_VERSION}`;
}

async function igFetch<T>(path: string, token: string, params: Record<string, string> = {}, method: "GET" | "POST" = "GET"): Promise<T> {
  const body = new URLSearchParams({ ...params, access_token: token });
  const url = method === "GET" ? `${base()}${path}?${body}` : `${base()}${path}`;
  const res = await fetchWithRetry(
    url,
    method === "POST" ? { method, body, headers: { "Content-Type": "application/x-www-form-urlencoded" } } : {},
    { label: `Instagram ${method} ${path.replace(/\d{6,}/g, ":id")}`, timeoutMs: 30_000, retries: 2 },
  );
  const json = (await res.json()) as T & { error?: { message: string } };
  if (!res.ok || json.error) throw new Error(`Instagram ${path}: ${json.error?.message ?? res.status}`);
  return json;
}

/** Quantas publicações ainda cabem nas últimas 24h. */
export async function publishingQuotaLeft(token: string, userId: string): Promise<number> {
  const r = await igFetch<{ data: { quota_usage: number; config?: { quota_total: number } }[] }>(
    `/${userId}/content_publishing_limit`,
    token,
    { fields: "quota_usage,config" },
  );
  const item = r.data[0];
  return (item?.config?.quota_total ?? 50) - (item?.quota_usage ?? 0);
}

async function waitFinished(containerId: string, token: string): Promise<void> {
  // A documentação recomenda checar 1x por minuto por até 5 minutos; imagens costumam ficar prontas em segundos
  for (let i = 0; i < 20; i++) {
    const { status_code } = await igFetch<{ status_code: string }>(`/${containerId}`, token, { fields: "status_code" });
    if (status_code === "FINISHED") return;
    if (status_code === "ERROR" || status_code === "EXPIRED") throw new Error(`container ${containerId}: ${status_code}`);
    await sleep(15_000);
  }
  throw new Error(`container ${containerId} não ficou pronto em 5 minutos`);
}

/** Fluxo do carrossel: container por imagem → container do carrossel → FINISHED → publicar. Devolve o id da mídia. */
export async function publishCarousel(imageUrls: string[], caption: string, token: string): Promise<string> {
  const userId = requireEnv("IG_USER_ID");
  if (imageUrls.length < 2 || imageUrls.length > 10) throw new Error(`carrossel precisa de 2 a 10 imagens (veio ${imageUrls.length})`);

  const left = await publishingQuotaLeft(token, userId);
  if (left <= 0) throw new Error("limite de publicações da API atingido nas últimas 24h");

  const children: string[] = [];
  for (const image_url of imageUrls) {
    const { id } = await igFetch<{ id: string }>(`/${userId}/media`, token, { image_url, is_carousel_item: "true" }, "POST");
    children.push(id);
  }
  for (const id of children) await waitFinished(id, token);

  const carousel = await igFetch<{ id: string }>(
    `/${userId}/media`,
    token,
    { media_type: "CAROUSEL", children: children.join(","), caption },
    "POST",
  );
  await waitFinished(carousel.id, token);

  const { id } = await igFetch<{ id: string }>(`/${userId}/media_publish`, token, { creation_id: carousel.id }, "POST");
  log.info(`publicado no Instagram: mídia ${id}`);
  return id;
}

/** Renova o token de longa duração (vale 60 dias; precisa ter pelo menos 24h de idade). */
export async function refreshToken(token: string): Promise<{ token: string; expiresAt: string }> {
  const res = await fetchWithRetry(
    `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`,
    {},
    { label: "Instagram refresh token", timeoutMs: 20_000, retries: 2 },
  );
  const json = (await res.json()) as { access_token?: string; expires_in?: number; error?: { message: string } };
  if (!json.access_token) throw new Error(`refresh do token falhou: ${json.error?.message ?? res.status}`);
  return {
    token: json.access_token,
    expiresAt: new Date(Date.now() + (json.expires_in ?? 0) * 1000).toISOString(),
  };
}
