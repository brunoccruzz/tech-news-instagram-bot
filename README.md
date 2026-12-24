# cruznews: notícias de IA no automático

Bot que lê fontes de IA, escolhe as melhores notícias com um LLM, escreve um resumo próprio, confere contra a fonte e publica em [cruznews.com.br](https://cruznews.com.br), sempre com link pra matéria original. Roda no GitHub Actions 3x por dia, com custo zero.

O site também tem um catálogo de skills pra agentes de IA. Como tudo funciona por dentro: [CLAUDE.md](CLAUDE.md). Identidade visual: [DESIGN.md](DESIGN.md).

## Rodando local

```bash
npm install
cp .env.example .env   # preencha pelo menos OPENROUTER_API_KEY
npm run dev:collect    # testa os feeds, sem gastar LLM
npm run dev:generate   # rodada completa (DRY_RUN=true)
npm run preview        # renderiza um post de exemplo em out/preview, sem gastar LLM
npm run blog:demo      # gera o blog com posts de exemplo em out/blog
npm test
```

Sem Supabase configurado, os dados ficam em `data/db.json`. Sem Telegram, a prévia sai no console.

## Custos de LLM

Tudo roda com modelos gratuitos (`:free`) do OpenRouter. `LLM_MODEL` aceita uma lista: se o primeiro falhar, o próximo assume. O plano grátis tem limite diário de pedidos, então notícia que já recebeu nota não volta pro LLM.
