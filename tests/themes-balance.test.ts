import { describe, expect, it } from "vitest";
import { balanceThemes } from "../src/curate";
import type { Article } from "../src/db/types";

const a = (theme: Article["theme"], score = 8) => ({ theme, score, title: `${theme}-${score}` }) as Article;

describe("balanceThemes", () => {
  it("tira tema que já teve 2 notícias hoje e skill depois da primeira", () => {
    const pool = [a("chatgpt"), a("claude"), a("skills")];
    const left = balanceThemes(pool, ["chatgpt", "chatgpt", "skills"]);
    expect(left.map((x) => x.theme)).toEqual(["claude"]);
  });

  it("só deixa 'outras' com novidade grande (nota 8+)", () => {
    const left = balanceThemes([a("outras", 7), a("outras", 9)], []);
    expect(left.map((x) => x.score)).toEqual([9]);
  });
});
