import { env } from "./env";
import type { Category } from "./sources";

// Cores das editorias. IA usa o laranja da marca cruznews.ai
export const CATEGORY_COLOR: Record<Category, string> = {
  ia: "#ff5a1f",
  cyber: "#ef4444",
  hardware: "#22c55e",
  geral: "#3b82f6",
};

export function brand() {
  const { PROFILE_NAME, PROFILE_HANDLE } = env();
  const handle = PROFILE_HANDLE.startsWith("@") || PROFILE_HANDLE.startsWith("{{") ? PROFILE_HANDLE : `@${PROFILE_HANDLE}`;
  const logo = PROFILE_NAME.startsWith("{{") ? "N" : PROFILE_NAME.trim().charAt(0).toUpperCase();
  return { name: PROFILE_NAME, handle, logo };
}

/** Laranja e off-white da identidade visual. */
export const BRAND_ORANGE = "#ff5a1f";
export const BRAND_PAPER = "#f4f2ed";

/**
 * Identidade do blog. Conceito: dois traços de marca-texto que se cruzam, porque a notícia ganha
 * destaque quando várias fontes a confirmam. Amarelo x rosa em "multiply" dá exatamente o laranja.
 * Regras de uso em DESIGN.md. Logotipo, símbolo e traços ficam em src/render/assets/; imagem de compartilhamento em assets/brand/og.png.
 */
export const BLOG_THEME = {
  /** Nome no site. O "cruznews.ai" fica só como usuário do Instagram. */
  name: "cruznews",
  colors: {
    paper: "#ffffff",
    ink: "#111111",
    muted: "#5a5a5a",
    line: "#dcdee0",
    soft: "#f3f4f5",
    text: "#3b3d40",
    edge: "#8a8d91",
    skeleton: "#d5d7da",
    "yellow-soft": "#fff6a3",
    yellow: "#ffe600",
    pink: "#ff4fa0",
    orange: "#ff4700",
  },
  /** O que muda no modo escuro. As três cores da marca continuam iguais. */
  dark: {
    paper: "#151617",
    ink: "#f4f4f2",
    muted: "#a9acb0",
    line: "#34373a",
    soft: "#212325",
    text: "#cfd1d3",
    edge: "#7d8186",
    skeleton: "#4a4d51",
    "yellow-soft": "#403a00",
  },
  /** Fonte variável com eixo de largura: condensada nas manchetes, normal no texto. */
  font: { family: "Archivo", file: "@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2" },
};

/** Arco de "sinal" em volta da cruz, centrado em (50,50). */
function arc(r: number, center: number, span = 56): string {
  const rad = (d: number) => (d * Math.PI) / 180;
  const a0 = rad(center - span / 2);
  const a1 = rad(center + span / 2);
  const p = (a: number) => `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;
  return `M${p(a0)} A${r} ${r} 0 0 1 ${p(a1)}`;
}

/** Símbolo da marca (cruz com ondas de sinal) em SVG inline. */
export function logoSvg(color = BRAND_ORANGE, size = 56): string {
  const arcs = [0, 90, 180, 270].flatMap((c) => [arc(30, c), arc(40, c)]).join(" ");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">` +
    `<path d="M42 30h16v12h12v16H58v12H42V58H30V42h12z" fill="${color}"/>` +
    `<path d="${arcs}" fill="none" stroke="${color}" stroke-width="5.5"/></svg>`
  );
}

/** Nome em HTML com o ".ai" (ou o que vier depois do ponto) na cor da marca. */
export function wordmark(name: string): string {
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return esc(name);
  return `${esc(name.slice(0, dot))}<span class="tld">${esc(name.slice(dot))}</span>`;
}
