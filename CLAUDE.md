# cruznews: bot de notícias de IA e site

Guia técnico do repositório. O bot lê fontes de IA três vezes por dia, escolhe as melhores notícias, escreve o resumo, confere contra a fonte e publica em [cruznews.com.br](https://cruznews.com.br). O site também tem um catálogo de skills.

O Instagram [@cruznews.ai](https://www.instagram.com/cruznews.ai/) é produzido à parte, com carrosséis e vídeos educativos. Daqui ele usa a marca (`src/render/assets/`), as fontes e o Playwright.

> **Este repositório é público.** Nada pessoal, nenhuma chave e nenhum `.env` aqui. Chaves ficam nos GitHub Secrets.

- **Visual e textos:** ler [DESIGN.md](DESIGN.md) antes de mexer em arte, página ou texto visível. Mudou o visual? Atualizar o DESIGN.md no mesmo commit.
- **Contas e variáveis:** [SETUP.md](SETUP.md) e `.env.example`.

## Comandos

```bash
npm run dev:collect    # valida os feeds, sem LLM
npm run dev:generate   # rodada completa local (lê .env)
npm run blog:demo      # gera o site com posts de exemplo em out/blog
npm test               # vitest
npm run typecheck
```

Node 22. Sem Supabase, os dados caem em `data/db.json`.

## Como uma rodada funciona

`.github/workflows/generate.yml`, às 8h, 13h e 19h de Brasília. O cron do GitHub pode atrasar horas.

1. **collect:** lê os feeds de `src/config/sources.ts` e busca skills no GitHub (`src/collect/skills.ts`). Tira repetidas por link e por título parecido.
2. **curate:** o LLM dá nota de 0 a 10. Passa com 6 ou mais (8 no tema `outras`). Usa as últimas 24h e só vai até 48h se não houver nada bom.
3. **source e write:** lê a matéria inteira e escreve o resumo em JSON, validado com zod.
4. **verify:** segunda checagem de cada afirmação contra a fonte. Não passou, não publica.
5. **images e render:** foto oficial do anúncio ou de banco grátis, com crédito. Nunca foto de reportagem nem imagem de IA em notícia.
6. **site:** o workflow `blog` refaz o site inteiro no GitHub Pages.

**Temas** (`src/config/themes.ts`): Skills, ChatGPT, Claude, Gemini, Código e Outras. Fora: política, investimento e pesquisa acadêmica.

## Chaves de liga e desliga (Variables do GitHub)

| Variável | Padrão no workflow | O que faz |
|---|---|---|
| `SITE_AUTOPUBLISH` | `true` | Notícia vai pro site sem aprovação |
| `SITE_MAX_PER_DAY` | `2` | Máximo de notícias por dia no site |
| `TELEGRAM_POSTS` | desligado | Prévia de post no Telegram. Fica desligado |
| `AUTO_PUBLISH` e `DRY_RUN` | `false` e `true` | Publicação no Instagram pela API, ainda parada: falta liberar a conta de desenvolvedor na Meta |
| `LLM_MODEL` | lista de modelos grátis | Troca o modelo sem mexer no código |

**Custo zero.** Só modelos `:free` do OpenRouter, com cerca de 50 pedidos por dia. O limite renova às 21h. Rodada que falha com HTTP 429 quase sempre é isso, então não gaste pedidos com teste à toa.

## Site (`src/blog/`)

- Estático e sem framework. Abas **Notícias** e **Skills**, mais a página Sobre. Modo escuro em `BLOG_THEME.dark`.
- **Tirar uma notícia do ar:** workflow `takedown`, com o link dela. O post vira `rejected` e nada é apagado.
- `posts.site_published_at` põe a notícia no site e não vale como aprovação pro Instagram.
- `posts.slides.article` guarda a matéria (resumo, seções, prática e fontes). `posts.slides.photo` guarda a foto sem manchete.
- Catálogo: tabela `skills`, com filtro por área (`src/config/areas.ts`) e uma página por skill (`skill-pages.ts`). Campo vazio não aparece.
- `/skills/como-instalar/` é conferido na documentação oficial. Mudou um passo? Trocar `GUIDE_CHECKED`.
- `claude-code` gravado em post antigo vira `codigo`. Sem tema, ele é deduzido em `src/blog/theme.ts`.
- Tudo nasce no estado final e respeita `prefers-reduced-motion`.

## Regras de conteúdo

1. Citar a fonte sempre, com link. Somos curadores, não quem apurou: "segundo", "a empresa afirma".
2. Resumo com palavras próprias. Nunca copiar texto da matéria.
3. Não acusar além do que a fonte diz. Nunca divulgar dado vazado nem como explorar uma falha.
4. Avisar que a seleção e o resumo são automáticos e podem ter erro.
5. Português do Brasil, direto e sem jargão.

## Workflows

| Workflow | Pra quê |
|---|---|
| `generate` | Rodada do bot |
| `blog` | Refaz e publica o site |
| `takedown` | Tira uma notícia do ar |
| `check-feeds`, `check-curation`, `check-llm`, `quality-test` | Testes sem publicar. Os que usam LLM gastam o limite do dia |
| `seed-skills` | Carga do catálogo de skills |
| `setup-supabase` | Tabelas, bucket e funções |
| `publish`, `refresh-token` | API do Instagram, ainda parada |
| `ci` | Testes e typecheck em PR |

## Convenções

- TypeScript strict, funções pequenas, um módulo por responsabilidade.
- Chamada externa com timeout, retry simples e log claro. Comentários e logs em português.
- Prompts em `prompts/*.md`, nunca no código. Modelo sempre por `LLM_MODEL`.
- Mudança no banco é migration nova em `supabase/migrations/`.
- Perguntar antes de decisão grande de arquitetura, dependência pesada ou qualquer gasto.

## Pendente

- [ ] Liberar a API do Instagram na Meta.
- [ ] Levar os templates do post diário (`src/render/templates/`) pra marca atual. Ver DESIGN.md, seção 13.
