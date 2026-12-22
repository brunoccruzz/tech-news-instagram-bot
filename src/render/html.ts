import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CATEGORY_COLOR, logoSvg, wordmark } from "../config/brand";
import { CATEGORY_LABEL } from "../config/sources";
import { THEMES } from "../config/themes";
import { escapeHtml } from "../lib/text";
import type { BackgroundPhoto } from "../images";
import type { PostContent } from "../write/schema";

const TEMPLATES = join(dirname(fileURLToPath(import.meta.url)), "templates");
const require = createRequire(import.meta.url);

const SLIDE_LABEL = { context: "Contexto", impact: "Por que importa", protect: "Como se proteger" } as const;

function template(name: string): string {
  return readFileSync(join(TEMPLATES, name), "utf8");
}

function fill(tpl: string, vars: Record<string, string | number>): string {
  return tpl.replace(/\{\{(\w+)\}\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

function css(): string {
  const font = (pkg: string) => pathToFileURL(require.resolve(pkg)).href;
  return fill(template("styles.css"), {
    FONT_INTER: font("@fontsource-variable/inter/files/inter-latin-wght-normal.woff2"),
    FONT_TIGHT: font("@fontsource-variable/inter-tight/files/inter-tight-latin-wght-normal.woff2"),
  });
}

/** Destaca as palavras escolhidas pelo LLM com <mark> (já escapando o HTML). */
export function highlight(headline: string, words: string[]): string {
  let out = escapeHtml(headline);
  for (const w of [...words].sort((a, b) => b.length - a.length)) {
    const safe = escapeHtml(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`(?<!<mark>)(${safe})`, "i"), "<mark>$1</mark>");
  }
  return out;
}

export function headlineSize(headline: string): number {
  const n = headline.length;
  if (n <= 30) return 112;
  if (n <= 45) return 100;
  if (n <= 60) return 88;
  return 78;
}

export function textSize(text: string): number {
  const words = text.trim().split(/\s+/).length;
  if (words <= 18) return 72;
  if (words <= 28) return 64;
  if (words <= 36) return 58;
  return 52;
}

export interface Brand {
  name: string;
  handle: string;
  logo: string;
}

/** Monta o HTML de cada slide do carrossel: capa, slides internos e final. */
export function buildSlidesHtml(post: PostContent, brand: Brand, photo?: BackgroundPhoto): string[] {
  const base = {
    CSS: css(),
    ACCENT: CATEGORY_COLOR[post.category],
    CATEGORY: escapeHtml(post.theme ? THEMES[post.theme] : CATEGORY_LABEL[post.category]),
    NOME_PERFIL: wordmark(brand.name),
    HANDLE: escapeHtml(brand.handle),
    LOGO: logoSvg(),
    WATERMARK: logoSvg(undefined, 760),
  };
  const total = post.slides.length + 2;
  const dots = (i: number) => Array.from({ length: total }, (_, k) => `<span${k === i - 1 ? ' class="on"' : ""}></span>`).join("");

  const cover = fill(template("cover.html"), {
    ...base,
    HEADLINE: highlight(post.headline, post.highlight_words),
    HEADLINE_SIZE: headlineSize(post.headline),
    BACKGROUND: photo
      ? `<div class="bg"><img src="${escapeHtml(photo.url)}" alt=""><div class="shade"></div></div>`
      : `<div class="bg graphic"></div><div class="watermark">${base.WATERMARK}</div>`,
    CREDIT: photo ? `<div class="credit">${escapeHtml(photo.credit)}</div>` : "",
  });

  const inner = post.slides.map((s, i) =>
    fill(template("slide.html"), {
      ...base,
      INDEX: String(i + 2).padStart(2, "0"),
      TOTAL: String(total).padStart(2, "0"),
      LABEL: SLIDE_LABEL[s.type],
      TEXT: escapeHtml(s.text),
      TEXT_SIZE: textSize(s.text),
      DOTS: dots(i + 2),
    }),
  );

  const final = fill(template("source.html"), {
    ...base,
    INDEX: String(total).padStart(2, "0"),
    TOTAL: String(total).padStart(2, "0"),
    SOURCE_LABEL: post.repo ? "Repositório" : "Fonte",
    SOURCE: escapeHtml(post.repo ? post.repo.full_name : post.source.name),
    SOURCE_NOTE: post.repo
      ? "Skill de terceiro em alta no GitHub. Confira o código antes de instalar. Link na bio."
      : "Notícia repassada a partir da reportagem original. Link completo na bio.",
    SOURCE_SIZE: (post.repo ? post.repo.full_name : post.source.name).length > 18 ? 64 : 96,
  });

  return [cover, ...inner, final];
}
