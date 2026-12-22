// Arquivos da marca cruznews (src/render/assets) e fontes, prontos pra usar no HTML do render.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ASSETS = join(dirname(fileURLToPath(import.meta.url)), "assets");
const require = createRequire(import.meta.url);

export const COLORS = {
  ink: "#111111",
  paper: "#ffffff",
  yellow: "#ffe600",
  pink: "#ff4fa0",
  orange: "#ff4700",
} as const;

export type AssetName =
  | "logotipo" | "logotipo-escuro" | "logotipo-uma-cor-branco"
  | "simbolo" | "simbolo-pequeno" | "grifo-amarelo" | "grifo-rosa";

/** SVG inline da marca. */
export function svg(name: AssetName): string {
  return readFileSync(join(ASSETS, `${name}.svg`), "utf8");
}

/** SVG como data URI, pra usar em background (grifos). */
export function svgUri(name: AssetName): string {
  return `data:image/svg+xml;base64,${Buffer.from(svg(name)).toString("base64")}`;
}

const font = (pkg: string) => pathToFileURL(require.resolve(pkg)).href;

/** @font-face, cores e grifos da marca, compartilhados pelos templates. */
export function brandCss(): string {
  return `
@font-face { font-family: "Archivo"; src: url("${font("@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2")}") format("woff2"); font-weight: 100 900; font-stretch: 62% 125%; }
@font-face { font-family: "Mono"; src: url("${font("@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2")}") format("woff2"); font-weight: 500; }
@font-face { font-family: "Mono"; src: url("${font("@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2")}") format("woff2"); font-weight: 700; }
:root { --ink: ${COLORS.ink}; --paper: ${COLORS.paper}; --yellow: ${COLORS.yellow}; --pink: ${COLORS.pink}; --orange: ${COLORS.orange}; }
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { width: 1080px; height: 1350px; }
body { font-family: "Archivo", sans-serif; color: var(--ink); background: var(--paper); -webkit-font-smoothing: antialiased; overflow: hidden; position: relative; }
.display { font-weight: 900; font-stretch: 72%; letter-spacing: -0.01em; line-height: .95; }
.mono { font-family: "Mono", monospace; letter-spacing: .06em; text-transform: uppercase; }
/* grifos: marca-texto da marca atrás do texto, inclusive quebrando linha */
.hl { background-repeat: no-repeat; background-size: 100% 100%; padding: 0 .14em; margin: 0 -.06em; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
.hl-y { background-image: url("${svgUri("grifo-amarelo")}"); }
.hl-p { background-image: url("${svgUri("grifo-rosa")}"); }
`;
}
