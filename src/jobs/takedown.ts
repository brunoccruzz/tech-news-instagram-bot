/**
 * Tira uma notícia do site: ALVO = link da página no cruznews.com.br, id do post ou link da fonte.
 * O post fica "rejected" (some do site e nunca vai pro Instagram). O workflow reconstrói o site em seguida.
 */
import { getRepo } from "../db";

const target = (process.env.ALVO ?? "").trim();
if (!target) throw new Error("Passe ALVO: link da notícia no site, id do post ou link da fonte");

const repo = getRepo();
const posts = await repo.approvedPosts();
// A página do site termina com os 6 primeiros caracteres do id do post: /noticias/titulo-ab12cd/
const short = target.replace(/\/+$/, "").match(/-([0-9a-f]{6})(?:\.html)?$/i)?.[1]?.toLowerCase();
const found = posts.filter(
  (p) =>
    p.id === target ||
    (short != null && p.id!.toLowerCase().startsWith(short)) ||
    p.article?.url === target,
);

if (found.length !== 1) {
  console.log(found.length === 0 ? "Nenhuma notícia do site bate com esse alvo." : `Mais de uma notícia bate (${found.length}); passe o id do post.`);
  process.exit(1);
}
const post = found[0]!;
await repo.updatePost(post.id!, { status: "rejected" });
console.log(`Tirada do site: ${post.headline} (${post.id})`);
