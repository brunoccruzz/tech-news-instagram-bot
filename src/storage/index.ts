import { readFileSync } from "node:fs";
import { basename, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { env } from "../config/env";
import type { BackgroundPhoto } from "../images";
import { logger } from "../lib/log";

const log = logger("storage");
const MIME: Record<string, string> = { ".png": "image/png", ".webp": "image/webp" };

/** Passo 5: sobe os JPEGs no bucket público e devolve as URLs. Sem Supabase, devolve lista vazia. */
export async function uploadImages(postId: string, files: string[]): Promise<string[]> {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_BUCKET } = env();
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    log.warn("Supabase não configurado, imagens ficam só locais");
    return [];
  }
  const bucket = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }).storage.from(
    SUPABASE_BUCKET,
  );
  const urls: string[] = [];
  for (const file of files) {
    const path = `${postId}/${basename(file)}`;
    const { error } = await bucket.upload(path, readFileSync(file), { contentType: MIME[extname(file)] ?? "image/jpeg", upsert: true });
    if (error) throw new Error(`upload de ${path} falhou: ${error.message}`);
    urls.push(bucket.getPublicUrl(path).data.publicUrl);
  }
  log.info(`${urls.length} imagens no bucket ${SUPABASE_BUCKET}`);
  return urls;
}

/** Foto de fundo com URL que o blog consegue abrir: a gerada por IA é um arquivo local e precisa subir antes. */
export async function publicPhoto(postId: string, photo: BackgroundPhoto): Promise<BackgroundPhoto | undefined> {
  if (!photo.url.startsWith("file:")) return photo;
  const [url] = await uploadImages(postId, [fileURLToPath(photo.url)]);
  return url ? { ...photo, url } : undefined;
}
