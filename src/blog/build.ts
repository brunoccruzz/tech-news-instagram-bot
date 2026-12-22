import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BLOG_THEME, logoSvg } from "../config/brand";
import type { BlogPost } from "./content";
import { aboutPage, archivePage, feedXml, homePage, notFoundPage, postPage, postPath, sitemapXml, type Site } from "./html";

const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

/** Variáveis de cor e fonte da marca, no começo do styles.css. */
function themeCss(): string {
  const { colors, fonts } = BLOG_THEME;
  const faces = Object.entries(fonts).map(
    ([role, f]) =>
      `@font-face { font-family: "${f.family}"; src: url("fonts/${role}.woff2") format("woff2"); font-weight: 100 900; font-display: swap; }`,
  );
  const vars = [
    ...Object.entries(colors).map(([name, value]) => `--${name}: ${value};`),
    ...Object.entries(fonts).map(([role, f]) => `--font-${role}: "${f.family}", system-ui, sans-serif;`),
  ];
  return `${faces.join("\n")}\n:root { ${vars.join(" ")} }\n`;
}

/** Gera o site inteiro em outDir. Refaz tudo do zero: post removido do banco some do site. */
export function buildSite(site: Site, posts: BlogPost[], outDir: string): void {
  rmSync(outDir, { recursive: true, force: true });
  const write = (file: string, content: string) => {
    const target = join(outDir, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  };

  write("index.html", homePage(site, posts));
  write("arquivo/index.html", archivePage(site, posts));
  write("sobre/index.html", aboutPage(site));
  write("404.html", notFoundPage(site));
  for (const post of posts) {
    const others = posts.filter((p) => p !== post).slice(0, 3);
    write(join(postPath(post), "index.html"), postPage(site, post, others));
  }
  write("feed.xml", feedXml(site, posts));
  write("sitemap.xml", sitemapXml(site, posts));
  write("robots.txt", `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);
  write("favicon.svg", logoSvg());

  write("styles.css", themeCss() + readFileSync(join(HERE, "styles.css"), "utf8"));
  copyFileSync(join(HERE, "../../assets/brand/og.png"), join(outDir, "og.png"));
  mkdirSync(join(outDir, "fonts"), { recursive: true });
  for (const [role, { package: pkg }] of Object.entries(BLOG_THEME.fonts)) {
    const file = require.resolve(`@fontsource-variable/${pkg}/files/${pkg}-latin-wght-normal.woff2`);
    copyFileSync(file, join(outDir, "fonts", `${role}.woff2`));
  }
}
