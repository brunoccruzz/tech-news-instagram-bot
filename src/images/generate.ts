import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { requireEnv } from "../config/env";
import { fetchWithRetry } from "../lib/http";
import { logger } from "../lib/log";
import { buildImagePrompt } from "./style";

const log = logger("images:ia");

interface ImageResponse {
  error?: { message?: string };
  usage?: { cost?: number };
  choices?: { message?: { images?: { image_url?: { url?: string } }[] } }[];
}

/** Gera a foto de fundo com um modelo de imagem do OpenRouter. Devolve o caminho do arquivo. */
export async function generateBackground(scene: string, model: string, outDir: string): Promise<string> {
  const res = await fetchWithRetry(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${requireEnv("OPENROUTER_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: buildImagePrompt(scene) }],
        modalities: ["image"],
        image_config: { aspect_ratio: "4:5" },
      }),
    },
    { label: `OpenRouter imagem ${model}`, timeoutMs: 120_000, retries: 1 },
  );
  const body = (await res.json()) as ImageResponse;
  if (!res.ok || body.error) throw new Error(`HTTP ${res.status}: ${body.error?.message ?? "erro desconhecido"}`);

  const dataUrl = body.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  const match = dataUrl?.match(/^data:image\/(\w+);base64,(.+)$/);
  if (!match) throw new Error("modelo não devolveu imagem");

  mkdirSync(outDir, { recursive: true });
  const file = join(outDir, `fundo.${match[1] === "jpeg" ? "jpg" : match[1]}`);
  writeFileSync(file, Buffer.from(match[2]!, "base64"));
  log.info(`fundo gerado com ${model}${body.usage?.cost !== undefined ? `, custo US$ ${body.usage.cost}` : ""}`);
  return file;
}
