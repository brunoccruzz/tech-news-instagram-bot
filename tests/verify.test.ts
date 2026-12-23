import { describe, expect, it } from "vitest";
import { extractText } from "../src/source";
import { unsupportedNumbers } from "../src/verify";
import type { PostContent } from "../src/write/schema";

const post = (texts: string[]): PostContent => ({
  category: "ia", headline: "OpenAI lança GPT-6.3 Astra para empresas", highlight_words: ["GPT-6.3 Astra"],
  slides: texts.map((text) => ({ type: "context" as const, text })), caption: "Legenda de teste com texto suficiente.",
  hashtags: ["#a", "#b", "#c", "#d", "#e"], image_query: "laptop", source: { name: "X", url: "https://x.com/a" },
});

describe("checagem de números", () => {
  const fonte = "The GPT-6.3 Astra model costs $20 per month, reaches 2,000 businesses and improved 1.5x. Released on December 20.";
  it("aceita números da fonte em outro formato", () => {
    expect(unsupportedNumbers(post(["Custa US$ 20 por mês e chega a 2.000 empresas, com ganho de 1,5 vez, desde 20 de dezembro."]), fonte, "OpenAI GPT-6.3 Astra")).toEqual([]);
  });
  it("barra número que não está na fonte", () => {
    expect(unsupportedNumbers(post(["O plano sai por US$ 25 e já tem 40% dos clientes."]), fonte)).toEqual(["25", "40"]);
  });
});

describe("leitura da fonte", () => {
  it("extrai o texto principal e a og:image", () => {
    const p = "<p>" + "Texto da matéria com bastante conteúdo pra contar. ".repeat(20) + "</p>";
    const html = `<html><head><title>T</title><meta property="og:image" content="https://site.com/i.jpg"></head><body><nav>menu</nav><article><h1>T</h1>${p}${p}</article></body></html>`;
    const r = extractText(html, "https://site.com/a");
    expect(r.text.length).toBeGreaterThan(600);
    expect(r.image).toBe("https://site.com/i.jpg");
  });
});

import { missingAccents } from "../src/verify";
describe("missingAccents", () => {
  const post = (text: string) => ({ headline: "Gemini agora clona vozes", slides: [{ type: "context", text }] }) as never;
  it("pega texto sem acento", () => {
    expect(missingAccents(post("O modelo e de sintese de voz e tambem cria audio, mas nao esta disponivel no Brasil."))).toHaveLength(1);
  });
  it("deixa passar texto acentuado", () => {
    expect(missingAccents(post("O modelo é de síntese de voz e também cria áudio, mas não está disponível no Brasil."))).toHaveLength(0);
  });
});
