import { readFileSync } from "node:fs";
import { buildSite } from "../blog/build";
import { toBlogPost, type BlogPost } from "../blog/content";
import { BLOG_THEME, brand } from "../config/brand";
import { env } from "../config/env";
import { getRepo, type PostWithArticle, type SkillRow } from "../db";
import { logger } from "../lib/log";

// Gera o blog em out/blog a partir dos posts aprovados. Com --demo usa posts de exemplo, sem banco.
const log = logger("blog");
const OUT = "out/blog";

async function main(): Promise<void> {
  const demo = process.argv.includes("--demo");
  const rows = demo
    ? (JSON.parse(readFileSync("tests/fixtures/blog-posts.json", "utf8")) as PostWithArticle[])
    : await getRepo().approvedPosts();
  const posts = rows.map(toBlogPost).filter((p): p is BlogPost => p !== undefined);
  const site = {
    url: env().BLOG_URL.replace(/\/$/, ""),
    name: BLOG_THEME.name,
    handle: brand().handle,
    autoPublish: env().AUTO_PUBLISH,
    demo,
    // Na prévia o "hoje" é o dia dos exemplos, senão os selos somem com o tempo
    now: demo ? posts[0]?.date : undefined,
  };
  const skills = demo ? (JSON.parse(readFileSync("tests/fixtures/blog-skills.json", "utf8")) as SkillRow[]) : await loadSkills();
  buildSite(site, posts, OUT, skills);
  log.info(`${posts.length} notícias em ${OUT} (${rows.length - posts.length} de fora: outra editoria ou dado inválido)`);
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
