# Bot de notícias tech pro Instagram

Bot que lê feeds de tecnologia, escolhe a melhor notícia com um LLM (OpenRouter) e gera um carrossel pronto pro Instagram, citando sempre a fonte. Roda no GitHub Actions 3x por dia, com custo zero de infraestrutura.

O spec completo, decisões e roadmap estão no [CLAUDE.md](CLAUDE.md).

## Status

- [x] Fase 0: projeto Node + TypeScript strict
- [x] Fase 1: coleta RSS com deduplicação, curadoria com nota, geração do post (JSON validado com zod), prévia em texto no Telegram
- [x] Fase 2: templates do carrossel (HTML/CSS), foto de fundo (Unsplash/Pexels) e render em JPEG com Playwright
- [x] Fase 3: upload no Supabase, prévia com botões no Telegram, Edge Function do webhook, publicação no Instagram e refresh do token (falta configurar as contas, veja o [SETUP.md](SETUP.md))
- [x] Blog estático em [cruznews.com.br](https://cruznews.com.br) com os posts aprovados (GitHub Pages)
- [ ] Fase 4: piloto automático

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

Tudo roda com modelos gratuitos (`:free`), com raciocínio desligado quando o modelo permite. São 2 chamadas por rodada (nota em lote + escrita do post), 6 por dia. O padrão de `LLM_MODEL` é uma lista de modelos gratuitos (`:free`): se o primeiro falhar, o OpenRouter tenta o próximo. Notícias que já receberam nota não voltam pro LLM, e só as 30 mais novas sem nota entram em cada rodada.
