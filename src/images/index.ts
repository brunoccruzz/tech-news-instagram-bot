import { env } from "../config/env";
import { fetchWithRetry } from "../lib/http";
import { logger } from "../lib/log";

const log = logger("images");

export interface BackgroundPhoto {
  url: string;
  /** Crédito exibido na capa, ex: "Foto: Ana Lima / Unsplash" */
  credit: string;
}

interface UnsplashSearch {
  results?: { urls: { regular: string }; user: { name: string }; links: { download_location: string } }[];
}

interface PexelsSearch {
  photos?: { src: { large2x: string }; photographer: string }[];
}

async function fromUnsplash(query: string, key: string): Promise<BackgroundPhoto | undefined> {
  const url = `https://api.unsplash.com/search/photos?per_page=5&orientation=portrait&content_filter=high&query=${encodeURIComponent(query)}`;
  const res = await fetchWithRetry(url, { headers: { Authorization: `Client-ID ${key}` } }, { label: "Unsplash", retries: 1 });
  if (!res.ok) throw new Error(`Unsplash HTTP ${res.status}`);
  const photo = ((await res.json()) as UnsplashSearch).results?.[0];
  if (!photo) return undefined;
  // Regra da API do Unsplash: registrar o "download" quando a foto é usada
  fetchWithRetry(photo.links.download_location, { headers: { Authorization: `Client-ID ${key}` } }, { label: "Unsplash download", retries: 0 }).catch(() => {});
  return { url: `${photo.urls.regular}&w=1080&h=1350&fit=crop`, credit: `Foto: ${photo.user.name} / Unsplash` };
}

async function fromPexels(query: string, key: string): Promise<BackgroundPhoto | undefined> {
  const url = `https://api.pexels.com/v1/search?per_page=5&orientation=portrait&query=${encodeURIComponent(query)}`;
  const res = await fetchWithRetry(url, { headers: { Authorization: key } }, { label: "Pexels", retries: 1 });
  if (!res.ok) throw new Error(`Pexels HTTP ${res.status}`);
  const photo = ((await res.json()) as PexelsSearch).photos?.[0];
  return photo ? { url: photo.src.large2x, credit: `Foto: ${photo.photographer} / Pexels` } : undefined;
}

/** Busca foto de fundo: Unsplash, depois Pexels. Sem chave ou sem resultado, volta undefined (fundo gráfico). */
export async function findBackground(query: string): Promise<BackgroundPhoto | undefined> {
  const { UNSPLASH_ACCESS_KEY, PEXELS_API_KEY } = env();
  const providers: [string, string | undefined, typeof fromUnsplash][] = [
    ["Unsplash", UNSPLASH_ACCESS_KEY, fromUnsplash],
    ["Pexels", PEXELS_API_KEY, fromPexels],
  ];
  for (const [name, key, fn] of providers) {
    if (!key) continue;
    try {
      const photo = await fn(query, key);
      if (photo) return photo;
      log.info(`${name}: nada para "${query}"`);
    } catch (err) {
      log.warn(`${name} falhou: ${err instanceof Error ? err.message : err}`);
    }
  }
  log.info("sem foto, usando fundo gráfico");
  return undefined;
}
