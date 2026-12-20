import { describe, expect, it } from "vitest";
import { isAiLabLaunch, mentionsAiLab } from "../src/curate/labs";

describe("labs de IA", () => {
  it("reconhece lançamentos", () => {
    expect(isAiLabLaunch("Anthropic lança Claude 6 com contexto maior")).toBe(true);
    expect(isAiLabLaunch("OpenAI announces GPT-6")).toBe(true);
    expect(isAiLabLaunch("Google apresenta novo Gemini no Brasil")).toBe(true);
  });

  it("não confunde com outras notícias", () => {
    expect(mentionsAiLab("Apple lança iPhone dobrável")).toBe(false);
    expect(isAiLabLaunch("CEO da OpenAI fala sobre o futuro")).toBe(false);
  });
});
