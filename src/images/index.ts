import { env } from "../config/env";
import { fetchWithRetry } from "../lib/http";
import { pathToFileURL } from "node:url";
import { logger } from "../lib/log";
import { generateBackground } from "./generate";
import { looksTech, stockQueries } from "./style";

const log = logger("images");

export interface BackgroundPhoto {
  url: string;
  /** Crédito exibido na capa, ex: "Foto: Ana Lima / Unsplash" */
  credit: string;
}

interface UnsplashSearch {
  results?: {
    urls: { regular: string };
    user: { name: string };
    links: { download_location: string };
    alt_description?: string | null;
    description?: string | null;
  }[];
}

interface PexelsSearch {
  photos?: { src: { large2x: string }; photographer: string }[];
}

async function fromUnsplash(query: string, key: string): Promise<BackgroundPhoto | undefined> {
  const url = `https://api.unsplash.com/search/photos?per_page=10&orientation=portrait&content_filter=high&order_by=relevant&query=${encodeURIComponent(query)}`;
  const res = await fetchWithRetry(url, { headers: { Authorization: `Client-ID ${key}` } }, { label: "Unsplash", retries: 1 });
  if (!res.ok) throw new Error(`Unsplash HTTP ${res.status}`);
  // A busca do Unsplash é literal ("ai vision" trouxe fachada de ótica): só aceita foto cuja descrição
  // tem cara de tecnologia, e sorteia entre as 5 primeiras aprovadas pra não repetir sempre a mesma
  const results = (((await res.json()) as UnsplashSearch).results ?? []).filter((r) =>
    looksTech(`${r.alt_description ?? ""} ${r.description ?? ""}`),
  );
  const photo = results[Math.floor(Math.random() * Math.min(5, results.length))];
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

interface OpenverseSearch {
  results?: { url: string; creator?: string; source?: string; license: string; width?: number; height?: number }[];
}

/** Openverse: banco de imagens livres (Creative Commons), sem chave. Reserva quando não há Unsplash/Pexels. */
async function fromOpenverse(query: string): Promise<BackgroundPhoto | undefined> {
  const url =
    `https://api.openverse.org/v1/images/?page_size=10&license_type=commercial,modification&size=large` +
    `&category=photograph&q=${encodeURIComponent(query)}`;
  const res = await fetchWithRetry(url, { headers: { "User-Agent": "tech-news-bot/0.1" } }, { label: "Openverse", retries: 1 });
  if (!res.ok) throw new Error(`Openverse HTTP ${res.status}`);
  const results = ((await res.json()) as OpenverseSearch).results ?? [];
  // Prefere fotos grandes, que aguentam o corte 4:5 sem pixelar
  const photo = results.find((r) => (r.width ?? 0) >= 1000 && (r.height ?? 0) >= 800) ?? results[0];
  if (!photo) return undefined;
  const by = photo.creator ? `${photo.creator} / ` : "";
  return { url: photo.url, credit: `Foto: ${by}${photo.source ?? "Openverse"} (${photo.license.toUpperCase()})` };
}

/**
 * Foto de fundo, nesta ordem: imagem gerada por IA (se IMAGE_MODEL estiver definido),
 * Unsplash, Pexels, Openverse (sem chave). Sem nada disso, volta undefined e o template usa o fundo gráfico.
 */
export async function findBackground(
  query: string,
  opts: { scene?: string; outDir?: string; category?: string; noAi?: boolean } = {},
): Promise<BackgroundPhoto | undefined> {
  const { UNSPLASH_ACCESS_KEY, PEXELS_API_KEY, IMAGE_MODEL } = env();
  if (IMAGE_MODEL && opts.outDir && !opts.noAi) {
    try {
      const file = await generateBackground(opts.scene ?? query, IMAGE_MODEL, opts.outDir);
      return { url: pathToFileURL(file).href, credit: "Imagem ilustrativa gerada por IA" };
    } catch (err) {
      log.warn(`geração por IA falhou (${err instanceof Error ? err.message : err}), tentando banco de fotos`);
    }
  }
  const queries = stockQueries(query, opts.category);
  const providers: [string, string | undefined, typeof fromUnsplash][] = [
    ["Unsplash", UNSPLASH_ACCESS_KEY, fromUnsplash],
    ["Pexels", PEXELS_API_KEY, fromPexels],
  ];
  const hasKey = providers.some(([, key]) => key);
  // Openverse (sem chave) só entra se não houver Unsplash/Pexels: as fotos de lá variam muito de qualidade
  if (!hasKey) providers.push(["Openverse", "-", (q) => fromOpenverse(q)]);
  for (const q of queries) {
    for (const [name, key, fn] of providers) {
      if (!key) continue;
      try {
        const photo = await fn(q, key);
        if (photo) {
          log.info(`${name}: foto para "${q}" (${photo.credit})`);
          return photo;
        }
        log.info(`${name}: nada para "${q}"`);
      } catch (err) {
        log.warn(`${name} falhou: ${err instanceof Error ? err.message : err}`);
      }
    }
  }
  log.info("sem foto, usando fundo gráfico");
  return undefined;
}
