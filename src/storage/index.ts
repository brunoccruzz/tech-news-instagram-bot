import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { env } from "../config/env";
import { logger } from "../lib/log";

const log = logger("storage");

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
    const { error } = await bucket.upload(path, readFileSync(file), { contentType: "image/jpeg", upsert: true });
    if (error) throw new Error(`upload de ${path} falhou: ${error.message}`);
    urls.push(bucket.getPublicUrl(path).data.publicUrl);
  }
  log.info(`${urls.length} imagens no bucket ${SUPABASE_BUCKET}`);
  return urls;
}
