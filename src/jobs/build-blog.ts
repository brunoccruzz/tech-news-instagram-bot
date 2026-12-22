import { readFileSync } from "node:fs";
import { buildSite } from "../blog/build";
import { toBlogPost, type BlogPost } from "../blog/content";
import { BLOG_THEME, brand } from "../config/brand";
import { env } from "../config/env";
import { getRepo, type PostWithArticle, type SkillRow } from "../db";
import { logger } from "../lib/log";

// Gera o blog em out/blog a partir dos posts aprovados. Com --demo usa posts de exemplo, sem banco.
// Pra ver conteúdo real na prévia: npm run blog:demo -- --posts=arquivo.json --skills=content/skills-varredura-2026-12-22.json
const log = logger("blog");
const OUT = "out/blog";

async function main(): Promise<void> {
  const demo = process.argv.includes("--demo");
  const rows = demo
    ? (JSON.parse(readFileSync(option("posts") ?? "tests/fixtures/blog-posts.json", "utf8")) as PostWithArticle[])
    : await getRepo().approvedPosts();
  const posts = rows.map(toBlogPost).filter((p): p is BlogPost => p !== undefined)
    // Catálogo real na prévia: as skills inventadas dos exemplos ficam de fora
    .filter((p) => !(demo && option("skills") && p.skill));
  const site = {
    url: env().BLOG_URL.replace(/\/$/, ""),
    name: BLOG_THEME.name,
    handle: brand().handle,
    demo,
    // Na prévia o "hoje" é o dia dos exemplos, senão os selos somem com o tempo
    now: demo ? posts[0]?.date : undefined,
  };
  const skills = demo ? demoSkills(option("skills") ?? "tests/fixtures/blog-skills.json") : await loadSkills();
  buildSite(site, posts, OUT, skills);
  log.info(`${posts.length} notícias em ${OUT} (${rows.length - posts.length} de fora: outra editoria ou dado inválido)`);
}

const option = (name: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);

/** Aceita a lista pura ou o arquivo da varredura, que não traz a data da leitura das estrelas. */
function demoSkills(file: string): SkillRow[] {
  const data = JSON.parse(readFileSync(file, "utf8")) as SkillRow[] | { generated_at: string; skills: SkillRow[] };
  if (Array.isArray(data)) return data;
  const at = `${data.generated_at}T12:00:00-03:00`;
  return data.skills.map((s) => ({ ...s, stars_checked_at: s.stars_checked_at ?? at, first_seen_at: s.first_seen_at ?? at }));
}

/** O catálogo é um extra: se a tabela falhar, o site sai com as notícias mesmo assim. */
async function loadSkills(): Promise<SkillRow[]> {
  try {
    return await getRepo().skills();
  } catch (err) {
    log.error("não deu pra ler as skills, o catálogo sai só com as que viraram post", err);
    return [];
  }
}

main().catch((err) => {
  log.error("geração do blog falhou", err);
  process.exitCode = 1;
});
