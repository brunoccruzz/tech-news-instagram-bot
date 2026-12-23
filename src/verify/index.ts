// Checagem separada da escrita: tudo que o post afirma precisa estar no texto da fonte.
// Duas camadas: números e datas conferidos por código (sem LLM) e afirmações conferidas por um LLM
// que só recebe a fonte e as frases, sem ver o prompt do redator.
import { accordingTo } from "../config/publisher";
import { z } from "zod";
import type { Article } from "../db/types";
import { chat, extractJson } from "../llm/openrouter";
import { logger } from "../lib/log";
import { fixPost } from "../write";
import type { PostContent } from "../write/schema";

const log = logger("verify");

/** Todas as frases que vão ao ar (site + carrossel), com o lugar de onde vieram. */
export function postSentences(p: PostContent): { where: string; text: string }[] {
  const out: { where: string; text: string }[] = [{ where: "manchete", text: p.headline }];
  p.slides.forEach((s, i) => out.push({ where: `slide ${i + 2}`, text: s.text }));
  out.push({ where: "legenda", text: p.caption });
  const a = p.article;
  if (a) {
    out.push({ where: "resumo", text: a.summary });
    a.quick.forEach((t) => out.push({ where: "resumo rápido", text: t }));
    a.sections.forEach((s) => s.paragraphs.forEach((t) => out.push({ where: `seção "${s.title}"`, text: t })));
    a.practical.forEach((t) => out.push({ where: "na prática", text: t }));
    a.unknowns.forEach((t) => out.push({ where: "o que não se sabe", text: t }));
  }
  return out;
}

const MONTHS: Record<string, string[]> = {
  "1": ["janeiro", "january", "jan"], "2": ["fevereiro", "february", "feb", "fev"], "3": ["março", "march", "mar"],
  "4": ["abril", "april", "apr", "abr"], "5": ["maio", "may"], "6": ["junho", "june", "jun"], "7": ["julho", "july", "jul"],
  "8": ["agosto", "august", "aug", "ago"], "9": ["setembro", "september", "sep", "set"], "10": ["outubro", "october", "oct", "out"],
  "11": ["novembro", "november", "nov"], "12": ["dezembro", "december", "dec", "dez"],
};

/** Formas equivalentes de um número: "1,5" = "1.5"; "2.000" = "2,000" = "2000"; "40%" = "40 percent". */
function numberForms(raw: string): string[] {
  const n = raw.replace(/\s/g, "");
  const plain = n.replace(/[.,](?=\d{3}\b)/g, "");
  const swapped = n.replace(/[.,]/g, (c) => (c === "," ? "." : ","));
  return [...new Set([n, plain, swapped, plain.replace(",", ".")])];
}

/**
 * Números do post que não aparecem na fonte (nem no título). Ignora números do nome de produto
 * que já estão no título da notícia (ex: "GPT-6.3") e ordinais pequenos de lista.
 */
export function unsupportedNumbers(post: PostContent, sourceText: string, title = ""): string[] {
  const hay = `${title}\n${sourceText}`.toLowerCase();
  const hayDigits = hay.replace(/(\d)[.,](?=\d{3}\b)/g, "$1");
  const missing = new Set<string>();
  for (const { text } of postSentences(post)) {
    for (const m of text.matchAll(/\d+(?:[.,]\d+)*/g)) {
      const raw = m[0];
      if (/^\d$/.test(raw)) continue; // 1 a 9 soltos: listas, "2 recursos" (o LLM confere o sentido)
      const forms = numberForms(raw);
      const found = forms.some((f) => hay.includes(f.toLowerCase()) || hayDigits.includes(f.replace(/[.,]/g, "")));
      if (!found) missing.add(raw);
    }
  }
  return [...missing];
}

const verdictSchema = z.object({
  claims: z.array(
    z.object({
      text: z.string(),
      status: z.enum(["ok", "unsupported", "wrong"]).catch("unsupported"),
      note: z.string().optional().default(""),
    }),
  ),
});

/** Pede ao checador a lista de afirmações sem respaldo. Volta só as que falharam. */
async function llmCheck(post: PostContent, sourceText: string, sourceName = "a fonte"): Promise<string[]> {
  const sentences = postSentences(post).map((s, i) => `${i + 1}. [${s.where}] ${s.text}`).join("\n");
  const prompt =
    "Você é checador de fatos. Compare cada frase com o TEXTO DA FONTE. Para cada frase com fato verificável " +
    "(nome, número, data, preço, quem tem acesso, onde está disponível, o que o produto faz, quem disse), responda:\n" +
    '- "ok": a fonte diz isso (pode estar com outras palavras);\n' +
    '- "unsupported": a fonte não diz isso (mesmo que pareça verdade);\n' +
    '- "wrong": a fonte diz outra coisa.\n' +
    "Frases de transição sem fato podem ficar de fora. Seja rigoroso: conhecimento seu não conta.\n" +
    `- Atribuição à fonte ("segundo ${sourceName}", "a empresa afirma") é ok: o texto abaixo é dessa fonte.\n` +
    '- Frase que diz que a fonte NÃO informa algo ("não há informação sobre preço") é "ok" se a fonte de fato não fala disso.\n' +
    '- Conclusão ou conselho que a fonte não dá ("isso sugere que...", "não insira senhas") é "unsupported".\n' +
    '- Fato certo ligado ao assunto errado é "wrong": ex.: a fonte fala de acesso pago a OUTRA coisa e a frase diz que este produto é pago. Vale também pra quem fez a ação (quem criou, quem abriu o acesso).\n' +
    '- Item de roadmap, "em breve", "in progress", beta fechado ou lista de espera descrito como recurso já disponível é "wrong".\n' +
    '- Duas frases do texto que se contradizem: marque a que a fonte não sustenta.\n' +
    '- Resultado que a fonte atribui a alguém ("a OpenAI diz que...", teste da própria empresa) afirmado como fato, sem dizer quem afirma, é "unsupported".\n' +
    '- Frase que diz algo que a fonte não diz sobre o Brasil ("não há previsão para o Brasil") é "unsupported"; o certo é "a fonte não fala do Brasil".\n\n' +
    `TEXTO DA FONTE:\n<<<\n${sourceText}\n>>>\n\nFRASES:\n${sentences}\n\n` +
    'Responda só com JSON: {"claims":[{"text":"trecho exato da frase","status":"ok|unsupported|wrong","note":"o que a fonte diz, se for o caso"}]}';
  const raw = await chat([{ role: "user", content: prompt }], { temperature: 0, maxTokens: 5000 });
  const { claims } = verdictSchema.parse(extractJson(raw));
  return claims.filter((c) => c.status !== "ok").map((c) => `${c.status === "wrong" ? "ERRADO" : "SEM RESPALDO"}: "${c.text}"${c.note ? ` (fonte: ${c.note})` : ""}`);
}

export interface VerifyResult {
  verdict: "pass" | "fail";
  post: PostContent;
  rounds: number;
  /** Problemas da última rodada (vazio quando passou). */
  issues: string[];
  /** Tudo que foi barrado e corrigido no caminho, pro placar. */
  history: string[];
}

/** Palavras que em português correto sempre têm acento; sem acento indicam texto "achatado" pelo modelo. */
const NO_ACCENT = /\b(nao|tambem|voce|sintese|audio|disponivel|informacao|seguranca|ja|ate|so|apos|alem|codigo|usuario|usuarios|pratica|possivel)\b/gi;

/** Texto em português sem acentos (o modelo às vezes devolve tudo sem acento). */
export function missingAccents(post: PostContent): string[] {
  const text = postSentences(post).map((s) => s.text).join(" ");
  const hits = [...new Set((text.match(NO_ACCENT) ?? []).map((w) => w.toLowerCase()))];
  const accented = (text.match(/[áéíóúâêôãõç]/gi) ?? []).length;
  // Um "so" ou "ja" solto pode ser nome; 3 palavras diferentes ou texto longo sem nenhum acento é problema
  return hits.length >= 3 || (text.length > 300 && accented === 0) ? [`TEXTO SEM ACENTO: reescreva com acentos (ex.: ${hits.slice(0, 5).join(", ") || "todo o texto"})`] : [];
}

/** Checa; se achar problema, pede uma correção e checa de novo. Na dúvida, reprova. */
export async function verifyPost(article: Article, sourceText: string, post: PostContent, maxFixes = 1): Promise<VerifyResult> {
  const history: string[] = [];
  let current = post;
  for (let round = 0; round <= maxFixes; round++) {
    let issues: string[];
    try {
      const nums = unsupportedNumbers(current, sourceText, article.title).map((n) => `NÚMERO FORA DA FONTE: ${n}`);
      issues = [...nums, ...missingAccents(current), ...(await llmCheck(current, sourceText, accordingTo(article.source_name).replace(/^segundo /, "")))];
    } catch (err) {
      const msg = `checagem não rodou: ${err instanceof Error ? err.message : err}`;
      log.warn(msg);
      return { verdict: "fail", post: current, rounds: round + 1, issues: [msg], history };
    }
    if (issues.length === 0) return { verdict: "pass", post: current, rounds: round + 1, issues: [], history };
    history.push(...issues.map((i) => `rodada ${round + 1}: ${i}`));
    log.info(`checagem rodada ${round + 1}: ${issues.length} problema(s)`);
    if (round === maxFixes) return { verdict: "fail", post: current, rounds: round + 1, issues, history };
    current = await fixPost(article, sourceText, current, issues);
  }
  return { verdict: "fail", post: current, rounds: maxFixes + 1, issues: ["sem veredito"], history };
}
