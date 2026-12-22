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

import { looksTech, stockQueries } from "../src/images/style";

describe("fotos", () => {
  it("ignora busca copiada do exemplo do prompt", () => {
    const q = stockQueries("microchip scale coins", "ia", 0);
    expect(q).not.toContain("microchip scale coins");
    expect(q.length).toBe(2);
  });
  it("usa a busca do LLM primeiro", () => {
    expect(stockQueries("Money Laptop!", "ia", 0)[0]).toBe("money laptop");
  });
  it("filtra foto fora de contexto", () => {
    expect(looksTech("a storefront with an optical shop sign")).toBe(false);
    expect(looksTech("a laptop on a wooden desk")).toBe(true);
  });
});

import { sameStory } from "../src/curate/coverage";

describe("sameStory", () => {
  it("reconhece o mesmo assunto vindo de sites diferentes", () => {
    expect(sameStory("Anthropic turbina Claude com modelos que entendem melhor imagens", "Anthropic lança Claude Opus 5.6 e Sonnet 5.6 com IA 3D")).toBe(true);
    expect(sameStory("Anthropic lança Claude Opus 5.6", "OpenAI vende acesso antecipado a modelos")).toBe(false);
  });
});
