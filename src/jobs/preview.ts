import { readFileSync } from "node:fs";
import { findBackground } from "../images";
import { renderCarousel } from "../render/render";
import { postContentSchema } from "../write/schema";

// Renderiza um post de exemplo pra mexer no design sem gastar LLM:
// npm run preview -- [arquivo.json]   (padrão: tests/fixtures/post-ia.json) → out/preview/
const file = process.argv[2] ?? "tests/fixtures/post-ia.json";
const post = postContentSchema.parse(JSON.parse(readFileSync(file, "utf8")));
const photo = await findBackground(post.image_query, { scene: post.image_prompt, outDir: "out/preview/fonte", category: post.category });
await renderCarousel(post, "out/preview", photo);
