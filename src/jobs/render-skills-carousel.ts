// Renderiza um carrossel de times de skills a partir de content/<arquivo>.json.
// Uso: CAROUSEL=content/skills-times-2026-12-22.json npx tsx src/jobs/render-skills-carousel.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderPages } from "../render/render";
import { buildSkillsCarouselHtml, skillsCarouselSchema } from "../render/skills-carousel";

const file = process.env.CAROUSEL ?? "content/skills-times-2026-12-22.json";
const data = skillsCarouselSchema.parse(JSON.parse(readFileSync(file, "utf8")));
await renderPages(buildSkillsCarouselHtml(data), join("out", data.slug));
