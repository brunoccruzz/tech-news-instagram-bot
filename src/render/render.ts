import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";
import { brand } from "../config/brand";
import { env } from "../config/env";
import type { BackgroundPhoto } from "../images";
import { logger } from "../lib/log";
import type { PostContent } from "../write/schema";
import { buildSlidesHtml } from "./html";

const log = logger("render");
export const WIDTH = 1080;
export const HEIGHT = 1350;

/** Gera um JPEG 1080x1350 por slide (o Instagram só aceita JPEG). Devolve os caminhos. */
export async function renderCarousel(post: PostContent, outDir: string, photo?: BackgroundPhoto): Promise<string[]> {
  return renderPages(buildSlidesHtml(post, brand(), photo), outDir);
}

/** Renderiza páginas HTML prontas em JPEGs 1080x1350, na ordem. */
export async function renderPages(pages: string[], outDir: string): Promise<string[]> {
  const tmp = mkdtempSync(join(tmpdir(), "carrossel-"));
  mkdirSync(outDir, { recursive: true });

  const browser = await chromium.launch({ executablePath: env().CHROME_PATH });
  try {
    const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
    const files: string[] = [];
    for (const [i, html] of pages.entries()) {
      const htmlFile = join(tmp, `${i}.html`);
      writeFileSync(htmlFile, html);
      await page.goto(pathToFileURL(htmlFile).href, { waitUntil: "networkidle", timeout: 30_000 });
      await page.evaluate("document.fonts.ready");
      const file = join(outDir, `${String(i + 1).padStart(2, "0")}.jpg`);
      await page.screenshot({ path: file, type: "jpeg", quality: 92 });
      files.push(file);
    }
    log.info(`${files.length} slides gerados em ${outDir}`);
    return files;
  } finally {
    await browser.close();
    rmSync(tmp, { recursive: true, force: true });
  }
}
