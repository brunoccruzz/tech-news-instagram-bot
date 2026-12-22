import { describe, expect, it } from "vitest";
import { coverage, coverageBonus } from "../src/curate/coverage";
import { mentionsAi } from "../src/curate/labs";

const a = (title: string, source_name: string) => ({ title, source_name });

describe("coverage", () => {
  const recent = [
    a("OpenAI lança GPT-6 com raciocínio mais rápido", "Tecnoblog"),
    a("OpenAI launches GPT-6 with faster reasoning", "The Verge"),
    a("GPT-6 chega ao ChatGPT para assinantes", "Canaltech"),
    a("OpenAI muda política de privacidade", "g1 Tecnologia"),
    a("GPT-6 da OpenAI: o que muda", "Tecnoblog"),
  ];

  it("conta outras fontes falando do mesmo assunto", () => {
    expect(coverage(a("OpenAI apresenta o GPT-6", "Olhar Digital"), recent)).toBe(3);
  });

  it("não conta a própria fonte nem assunto diferente", () => {
    expect(coverage(a("Anthropic lança novo Claude", "Tecnoblog"), recent)).toBe(0);
  });

  it("bônus tem teto de 2 pontos", () => {
    expect(coverageBonus(1)).toBe(0.5);
    expect(coverageBonus(10)).toBe(2);
  });
});

describe("mentionsAi", () => {
  it("reconhece notícia de IA", () => {
    expect(mentionsAi("Nova IA do Google resume vídeos")).toBe(true);
    expect(mentionsAi("Anthropic lança Claude 5")).toBe(true);
  });
  it("ignora notícia sem IA", () => {
    expect(mentionsAi("Samsung anuncia novo celular dobrável")).toBe(false);
  });
});
