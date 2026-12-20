import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildSlidesHtml, headlineSize, highlight } from "../src/render/html";
import { postContentSchema } from "../src/write/schema";

const post = postContentSchema.parse(JSON.parse(readFileSync("tests/fixtures/post-ia.json", "utf8")));
const brand = { name: "Perfil", handle: "@perfil", logo: "P" };

describe("render html", () => {
  it("gera capa + slides + final", () => {
    const pages = buildSlidesHtml(post, brand);
    expect(pages).toHaveLength(post.slides.length + 2);
    expect(pages[0]).toContain("<mark>usar o computador</mark>");
    expect(pages.at(-1)).toContain("The Verge");
    expect(pages.join("")).not.toMatch(/\{\{\w+\}\}/);
  });

  it("escapa HTML vindo do LLM", () => {
    expect(highlight("A <script> chegou", ["chegou"])).toBe("A &lt;script&gt; <mark>chegou</mark>");
  });

  it("diminui a fonte da manchete longa", () => {
    expect(headlineSize("curta")).toBeGreaterThan(headlineSize("uma manchete bem mais longa que passa de sessenta caracteres no total"));
  });
});
