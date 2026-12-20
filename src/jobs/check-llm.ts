import { requireEnv } from "../config/env";

// Testa cada modelo da lista separadamente: MODELS="a,b" npm run check:llm
const models = (process.env.MODELS ?? "").split(",").map((m) => m.trim()).filter(Boolean);
const prompt = 'Responda só com JSON: {"ok":true,"idioma":"pt-BR"}';

for (const model of models) {
  for (const reasoning of [undefined, { enabled: false }, { effort: "low", exclude: true }]) {
    const started = Date.now();
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${requireEnv("OPENROUTER_API_KEY")}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model, messages: [{ role: "user", content: prompt }], max_tokens: 3000, ...(reasoning ? { reasoning } : {}) }),
        signal: AbortSignal.timeout(120_000),
      });
      const body = (await res.json()) as {
        model?: string;
        error?: { message?: string; code?: number };
        choices?: { finish_reason?: string; message?: { content?: string } }[];
        usage?: { completion_tokens?: number };
      };
      const c = body.choices?.[0];
      console.log(
        `${model} reasoning=${JSON.stringify(reasoning ?? null)} | HTTP ${res.status} | ${Date.now() - started}ms | ` +
          (body.error
            ? `ERRO ${body.error.code}: ${body.error.message}`
            : `finish=${c?.finish_reason} tokens=${body.usage?.completion_tokens} conteúdo=${JSON.stringify((c?.message?.content ?? "").slice(0, 80))}`),
      );
    } catch (err) {
      console.log(`${model} | FALHOU ${err instanceof Error ? err.message : err}`);
    }
  }
}
