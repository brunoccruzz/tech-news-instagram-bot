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

import { sameStoryStrict } from "../src/curate/coverage";
describe("sameStoryStrict", () => {
  it("não junta notícias diferentes que só dividem uma palavra", () => {
    expect(sameStoryStrict("Projects can now message each other", "Meta Muse agent network gets shared spaces")).toBe(false);
    expect(sameStoryStrict("OpenAI permite acesso restrito a modelos avançados", "Agentes de IA fazem casamento virtual")).toBe(false);
  });
  it("junta a mesma notícia em sites diferentes", () => {
    expect(sameStoryStrict("Anthropic launches Claude Opus 5.6 and Sonnet 5.6", "Anthropic releases Claude Opus 5.6 with new 3D features")).toBe(true);
  });
});
