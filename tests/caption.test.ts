import { describe, expect, it } from "vitest";
import { buildCaption } from "../src/write/caption";

const base = {
  caption: "A NVIDIA mostrou sua nova GPU.\n\nSegundo a empresa, ela é 2x mais rápida.",
  hashtags: ["#nvidia", "#hardware", "#tecnologia", "#gpu", "#games"],
  source: { name: "Tecnoblog", url: "https://tecnoblog.net/x" },
};

describe("buildCaption", () => {
  it("monta texto + fonte + hashtags", () => {
    expect(buildCaption(base)).toBe(
      "A NVIDIA mostrou sua nova GPU.\n\nSegundo a empresa, ela é 2x mais rápida.\n\n" +
        "Fonte: Tecnoblog. Matéria completa em cruznews.com.br (link na bio)\n\n#nvidia #hardware #tecnologia #gpu #games",
    );
  });

  it("tira fonte e hashtags que o LLM colocou no texto", () => {
    const caption = buildCaption({ ...base, caption: `${base.caption}\nFonte: outro site\n#extra #mais` });
    expect(caption.match(/Fonte:/g)).toHaveLength(1);
    expect(caption).not.toContain("#extra");
  });

  it("remove hashtags repetidas", () => {
    const caption = buildCaption({ ...base, hashtags: [...base.hashtags, "#NVIDIA"] });
    expect(caption.match(/#nvidia/g)).toHaveLength(1);
  });

  it("estoura erro acima do limite do Instagram", () => {
    expect(() => buildCaption({ ...base, caption: "a".repeat(2300) })).toThrow(/limite/);
  });
});
