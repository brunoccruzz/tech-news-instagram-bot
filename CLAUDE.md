# Projeto: Instagram automático de notícias de tecnologia

> Nome do perfil: **cruznews.ai** (@cruznews.ai). Configurável por `PROFILE_NAME` e `PROFILE_HANDLE`.

## Setup das contas

Ver [SETUP.md](SETUP.md).

## Identidade visual

Antes de mexer em qualquer arte, página ou texto visível, ler [DESIGN.md](DESIGN.md): marca, cores, fontes, marca-texto, componentes, posts e tom de voz. Mudou o visual? Atualizar o DESIGN.md no mesmo commit.

## Comandos

```bash
npm run dev:collect    # valida os feeds, sem LLM
npm run dev:generate   # rodada completa local (lê .env)
npm run blog:demo      # gera o blog com posts de exemplo em out/blog
npm test               # vitest
npm run typecheck
```

Sem Supabase, o repositório de dados cai em `data/db.json` (`src/db/local.ts`). Sem Telegram, a prévia sai no console.

> Node 22: o Node 20 saiu de suporte em abril de 2026.

## 1. Visão geral

Bot que roda sozinho e transforma notícias de tecnologia em posts prontos no Instagram (carrossel com capa, slides e legenda), sem intervenção manual.

O dono do perfil só abre o Instagram e se informa pelo que o bot postou. O perfil é **curador**: ele repassa notícias de fontes confiáveis, sempre citando a fonte. Nunca se apresenta como quem apurou a notícia.

**Temas (editorias):**

| Editoria | Exemplos | Cor do selo (provisória) |
|---|---|---|
| IA e modelos | lançamentos de modelos, OpenAI, Anthropic, Google, Meta | laranja da marca (#ff5a1f) |
| Cybersecurity | invasões, vazamentos, golpes, falhas críticas | vermelho |
| Hardware e big techs | NVIDIA, chips, Apple, Microsoft | verde |
| Tech geral | apps, regulação de tech, mercado | azul |

**Foco:** notícias do mundo todo, com prioridade para o Brasil (e notícias gringas que afetam brasileiros).

## 1.1 Contexto e decisões já tomadas

Resumo da conversa de planejamento, para quem pegar o projeto entender o porquê de cada escolha.

**Sobre o dono do projeto**
- Bruno Cruz, estudante de Engenharia de Software (último ano). O projeto também serve de **portfólio**, por isso a escolha por código (Node + TypeScript) e não por ferramentas no-code como n8n.
- Objetivo pessoal: abrir o Instagram e se manter informado pelo que o próprio bot posta, e manter os seguidores informados também.

**Referência de estilo**
- Perfis de notícia no estilo **The Not Journal** (instagram.com/thenotjournal): visual de portal de notícia, capa com foto forte e manchete grande, carrossel curto e direto.
- Prioridade é um **design bonito e consistente**. É a parte que mais dá trabalho, então os templates merecem atenção especial.
- Nome, @ e identidade visual final ainda **não foram escolhidos**. Primeiro arquitetar, depois decidir a marca.

**Por que curador e não fonte**
- O dono quer só repassar informação e evitar problema jurídico. Por isso: citar fonte sempre, linguagem de "segundo fulano", nunca copiar texto ou imagem da matéria, nunca divulgar dado vazado.
- Repassar não isenta de tudo: repassar uma acusação falsa como afirmação pode gerar responsabilidade. Daí a regra da linguagem de curador.
- Se o perfil crescer e virar negócio (publis, monetização), consultar um advogado.

**Sobre custos e IA**
- As assinaturas pagas do ChatGPT e do Claude **não incluem acesso à API**. Elas servem para **construir** o projeto (Claude Code, testar prompts, criar a identidade visual). O bot rodando sozinho precisa de API, cobrada à parte.
- Decisão: usar **OpenRouter** como única API paga, por dar acesso a vários modelos (inclusive gratuitos) com uma chave só.
- Geração de imagem por IA (API da OpenAI ou modelos de imagem no OpenRouter) ficou como **opcional para o futuro**. Começa com fotos gratuitas + templates.

**Sobre hospedagem**
- O bot não precisa ficar ligado 24h: acorda 3x por dia, roda em poucos minutos e desliga. Por isso GitHub Actions + Supabase free bastam.
- Se um dia precisar de algo sempre ligado (painel web, por exemplo), a alternativa avaliada é o **Railway (plano Hobby, ~US$ 5/mês)**. VPS foi descartada: dá trabalho de manutenção e os preços subiram em 2026.

**Sobre automação**
- O objetivo final é **100% automático** (criativo, legenda e postagem).
- Mesmo assim, começar com aprovação pelo Telegram por cerca de 2 semanas sem erro antes de ligar o modo automático. Cyber continua com aprovação sempre.

## 2. Restrições do projeto

- **Hospedagem 100% gratuita.** Nada de servidor pago.
- **Único gasto permitido: OpenRouter** (LLM). Começar com modelos gratuitos do OpenRouter para testes e usar um modelo pago barato só se a qualidade exigir.
- Modelo de LLM sempre configurável por variável de ambiente (`LLM_MODEL`), nunca fixo no código.
- Sem geração de imagem paga. Imagens vêm de templates + fontes gratuitas (ver seção 7).

## 3. Arquitetura

```
GitHub Actions (cron 3x/dia)
   │
   ├─ 1. collect    → lê feeds RSS e salva notícias novas no Supabase
   ├─ 2. curate     → LLM (OpenRouter) dá nota e escolhe a melhor notícia
   ├─ 3. write      → LLM escreve manchete, slides e legenda (JSON)
   ├─ 4. render     → monta o carrossel em HTML/CSS e gera PNGs (Playwright)
   ├─ 5. upload     → sobe PNGs no Supabase Storage (URL pública)
   └─ 6. notify     → manda prévia no Telegram com botões Aprovar / Rejeitar
                         │
Telegram ──clique──► Supabase Edge Function (webhook)
                         │  marca o post como aprovado
                         └─ dispara o workflow "publish" no GitHub (repository_dispatch)
                                 │
GitHub Actions "publish" → publica via API do Instagram → avisa no Telegram
```

**Modo automático:** variável `AUTO_PUBLISH=true` pula a aprovação e publica direto depois do passo 5. Começa com `false`.

## 4. Stack (custo zero)

| Função | Ferramenta | Plano |
|---|---|---|
| Linguagem | Node.js 22 + TypeScript (strict) | - |
| Agendamento | GitHub Actions | grátis (repo privado tem cota mensal de minutos, cuidar do consumo) |
| Banco | Supabase Postgres | free |
| Imagens públicas | Supabase Storage (bucket público) | free |
| Webhook do Telegram | Supabase Edge Function | free |
| LLM | OpenRouter | pago por uso (único gasto) |
| Render das artes | Playwright (Chromium) + templates HTML/CSS | grátis |
| Leitura de RSS | `rss-parser` | grátis |
| Publicação | Instagram API (Content Publishing) | grátis |
| Alertas e aprovação | Bot do Telegram | grátis |
| Fotos de fundo | Unsplash / Pexels API + press kits oficiais | grátis |
| Validação de dados | `zod` | - |

## 5. Estrutura de pastas

```
/
├─ CLAUDE.md
├─ .github/workflows/
│  ├─ generate.yml        # cron: collect → notify
│  ├─ publish.yml         # repository_dispatch + workflow_dispatch
│  └─ refresh-token.yml   # cron semanal: renova token do Instagram
├─ src/
│  ├─ config/
│  │  ├─ sources.ts       # lista de feeds RSS por editoria e país
│  │  └─ env.ts           # leitura e validação das variáveis (zod)
│  ├─ collect/            # leitura de RSS e deduplicação
│  ├─ curate/             # prompt + chamada de nota/seleção
│  ├─ write/              # prompt + geração do conteúdo do post
│  ├─ render/
│  │  ├─ templates/       # cover.html, slide.html, source.html, styles.css
│  │  └─ render.ts
│  ├─ images/             # busca de foto de fundo (Unsplash/Pexels)
│  ├─ publish/            # cliente da API do Instagram
│  ├─ telegram/           # envio de prévia e alertas
│  ├─ db/                 # cliente Supabase e queries
│  ├─ llm/                # cliente OpenRouter (genérico)
│  └─ jobs/
│     ├─ generate.ts      # orquestra passos 1 a 6
│     └─ publish.ts
├─ supabase/
│  ├─ migrations/         # SQL das tabelas
│  └─ functions/telegram-webhook/
├─ prompts/               # prompts em .md, versionados
└─ tests/
```

## 6. Banco de dados (Supabase)

**`articles`**: notícias coletadas
- `id`, `url` (unique), `title`, `summary`, `source_name`, `source_country` (`BR` | `INT`), `category`, `published_at`, `collected_at`, `score`, `status` (`new` | `selected` | `discarded`)

**`posts`**: posts gerados
- `id`, `article_id`, `headline`, `slides` (jsonb), `caption`, `image_urls` (text[]), `status` (`draft` | `pending_approval` | `approved` | `rejected` | `published` | `failed`), `ig_media_id`, `created_at`, `published_at`, `error`

**`settings`**: chave/valor (ex: token do Instagram e data de expiração)

Deduplicação: por `url` e também por similaridade de título (a mesma notícia em sites diferentes). Começar simples: normalizar título e comparar; melhorar depois se precisar.

## 7. Regras de conteúdo (obrigatórias)

O bot é curador. Essas regras vão nos prompts e também são checadas no código quando possível.

1. **Sempre citar a fonte** no último slide e na legenda ("Fonte: Tecnoblog").
2. **Linguagem de quem repassa:** "segundo", "de acordo com", "foi relatado", "a empresa afirma". Nunca afirmar como apuração própria.
3. **Nunca copiar texto da matéria.** Resumo sempre reescrito com palavras próprias.
4. **Nunca usar a imagem da matéria.** Fundos vêm de Unsplash/Pexels, press kit oficial da empresa citada ou fundo gráfico do template.
5. **Cybersecurity:**
   - só postar incidente confirmado por fonte confiável
   - nunca divulgar dados vazados, links de vazamento ou como explorar uma falha
   - sempre incluir um slide "Como se proteger"
   - posts de cyber **sempre** passam por aprovação, mesmo com `AUTO_PUBLISH=true`
6. Não acusar pessoas ou empresas além do que a fonte diz.
7. Português do Brasil, tom direto e acessível, sem jargão desnecessário.

**Seleção (curate):** nota de 0 a 10 considerando relevância, novidade e impacto no Brasil. Garantir pelo menos 1 notícia brasileira por dia. Descartar notícias com mais de 48h.

## 8. Formato dos posts

- Tamanho: **1080x1350** (4:5)
- Carrossel de 4 a 7 slides:
  1. **Capa:** foto de fundo escurecida, selo da editoria, manchete grande em bold com 1 a 3 palavras destacadas na cor da editoria, logo do perfil
  2. **Slides de contexto:** 1 ideia por slide, no máximo ~40 palavras
  3. **(Cyber) Como se proteger**
  4. **Slide final:** fonte + "Siga {{HANDLE}} para mais"
- Legenda: gancho de 1 linha, resumo em 2 a 3 frases, "Fonte: X (link na bio)", 5 a 8 hashtags.

**Saída do LLM no passo write (validar com zod):**

```json
{
  "category": "cyber",
  "headline": "Vazamento expõe dados de milhões de brasileiros",
  "highlight_words": ["milhões de brasileiros"],
  "slides": [
    { "type": "context", "text": "..." },
    { "type": "protect", "text": "..." }
  ],
  "caption": "...",
  "hashtags": ["#ciberseguranca", "#tecnologia"],
  "image_query": "data center security",
  "source": { "name": "BleepingComputer", "url": "https://..." }
}
```

Se o JSON vier inválido, tentar de novo até 2 vezes. Se falhar, marcar `failed` e avisar no Telegram.

## 9. Fontes RSS iniciais

Validar cada URL na Fase 1 (algumas podem ter mudado).

Lista viva em `src/config/sources.ts`. Testar feed novo com o workflow `check-feeds`. **Foco desde 22/12: só ferramentas de IA, em 4 temas** (`src/config/themes.ts`): Skills, Claude, Claude Code e ChatGPT. Cada post sai com `posts.theme`. Fontes oficiais (blog e changelog do Claude via feeds da comunidade, releases do Claude Code, OpenAI) valem como 3 fontes de repercussão. Skills vêm da busca do GitHub (`src/collect/skills.ts`: repositórios de até 30 dias, 300+ estrelas, com licença, ordenados por estrelas/dia) e alimentam a tabela `skills` (aba Skills do site, `src/skills/catalog.ts`). Para ver o que o bot escolheria agora sem gerar post: workflow `check-curation`.

- **Brasil:** Tecnoblog, Canaltech, Olhar Digital (geral e IA), InfoMoney IA, g1 Tecnologia, Not Journal (geral, a curadoria filtra). TecMundo e CISO Advisor desativados (feed vazio / bloqueio 403)
- **Mundo, tech e IA:** The Verge (geral e IA), TechCrunch (geral e IA), MIT Technology Review IA, Ars Technica, blogs oficiais (OpenAI, Google AI, Gemini, Google DeepMind, Mistral, Microsoft AI, NVIDIA). Anthropic via feed da comunidade (sem RSS oficial). **Lançamentos dos labs de IA têm prioridade máxima** (prompt + `src/curate/labs.ts`)
- **Mundo, cyber:** BleepingComputer, The Hacker News, alertas da CISA

## 10. Publicação no Instagram

- Conta **profissional** (Criador ou Empresa). Usamos a API do Instagram com login do Instagram (`graph.instagram.com`, versão em `IG_API_VERSION`), que não exige página do Facebook.
- Só aceita **JPEG**: o render gera `.jpg`.
- App criado no Meta for Developers com permissão de publicação de conteúdo.
- Fluxo do carrossel: criar um container por imagem → criar container do carrossel → aguardar status `FINISHED` → publicar.
- As imagens precisam estar em **URL pública** (Supabase Storage).
- Token de longa duração expira: workflow `refresh-token.yml` renova toda semana e salva em `settings`.
- Respeitar o limite de publicações da API (bem acima do nosso uso, mas checar o endpoint de limite antes de publicar).

## 10.1 Blog (cruznews.com.br)

- Site estático gerado por `src/blog/` a partir dos posts **aprovados** no Supabase e hospedado no GitHub Pages (`.github/workflows/blog.yml`). Não depende do Instagram.
- Aprovou no Telegram: o mesmo evento `publish` dispara o Instagram e o blog. O blog também é refeito no fim de cada rodada.
- O site é refeito inteiro a cada vez. Para tirar uma notícia do ar: mudar o `status` do post para `rejected` no Supabase e rodar o workflow `blog`.
- A foto limpa (sem manchete) fica em `posts.slides.photo`. Post sem foto sai só com texto. `posts.slides.source_count` diz quantos sites deram o assunto e define o destaque.
- Duas abas no topo: **Notícias** (temas `chatgpt`, `claude`, `gemini`, `codigo` e `outras`, de `src/config/themes.ts`; `claude-code` gravado antes vira `codigo`) e **Skills** (`/skills/`), um catálogo que junta a tabela `skills` com os posts de skill aprovados. Filtro por área (`src/config/areas.ts`), selo "Nova" por 3 dias. O catálogo não passa por aprovação; os filtros são os do bot. Ele atualiza no fim de cada rodada do bot e quando um post é aprovado.
- Cada linha da tabela `skills` ganha uma página (`src/blog/skill-pages.ts`). Campo vazio não aparece. No mesmo arquivo fica o guia `/skills/como-instalar/`, conferido na documentação oficial: mudou um passo, trocar `GUIDE_CHECKED`.
- **Guias** (`/guias/`, `src/blog/guides.ts`): passo a passo fixo, escrito à mão e conferido em página oficial. Mudou um passo: conferir e trocar `checked`.
- Notícias do site saem sem aprovação quando `SITE_AUTOPUBLISH=true` (começa desligado; só ligar **depois do ok do Bruno no teste de qualidade**). Só vai ao ar o que passou na checagem contra a fonte (`src/verify`), no máximo 4 por dia (`SITE_MAX_PER_DAY`), sem contar skills. A que passar do limite fica guardada e sai no dia seguinte, se tiver menos de 48h e o assunto não tiver saído (`src/publish/held.ts`). `posts.site_published_at` põe no site e não vale como aprovação pro Instagram.
- Matéria detalhada: `posts.slides.article` (resumo rápido, seções, prática e fontes). Sem ele, a página usa os textos dos slides.
- `posts.theme` vazio (post antigo): o tema é deduzido pelo texto em `src/blog/theme.ts`.
- Modo escuro: cores em `BLOG_THEME.dark`. Segue o aparelho até a pessoa escolher no botão ao lado de "Sobre".
- Animação: tudo nasce no estado final e respeita `prefers-reduced-motion`. O `app.js` só segura o que está abaixo da tela.
- Marca, cores e fonte do blog: `BLOG_THEME` em `src/config/brand.ts` e SVGs em `src/render/assets/`. Regras em [DESIGN.md](DESIGN.md). Busca, filtro e compartilhar: `src/blog/app.js`, sem framework.
- Valem as regras da seção 7: resumo próprio, fonte com link, sem imagem da matéria. Só entram as editorias de `POST_CATEGORIES`.

## 11. Agendamento

GitHub Actions usa UTC. Horários em Brasília (UTC-3):

| Horário BRT | Cron (UTC) |
|---|---|
| 08:00 | `0 11 * * *` |
| 13:00 | `0 16 * * *` |
| 19:00 | `0 22 * * *` |

Observação: o cron do GitHub pode atrasar alguns minutos. Tudo bem.

Cuidar do consumo de minutos: cachear dependências e o Chromium do Playwright nos workflows.

## 12. Variáveis de ambiente (GitHub Secrets)

```
OPENROUTER_API_KEY=
LLM_MODEL=                  # ex: um modelo free do OpenRouter para testes
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_BUCKET=posts
IG_USER_ID=
IG_ACCESS_TOKEN=            # inicial; depois o refresh atualiza no banco
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
UNSPLASH_ACCESS_KEY=
PEXELS_API_KEY=
GH_DISPATCH_TOKEN=          # usado pela Edge Function para disparar o publish
AUTO_PUBLISH=false
DRY_RUN=true                # true = gera tudo mas não publica
```

Nunca commitar `.env`. Manter um `.env.example` atualizado.

## 13. Roadmap

### Fase 0: setup
- [x] Criar repositório e projeto Node + TypeScript
- [ ] Criar projeto no Supabase (banco + bucket público)
- [x] Criar conta no OpenRouter e gerar chave
- [x] Criar bot no Telegram e pegar o chat id
- [ ] Converter Instagram para conta profissional e ligar à página do Facebook
- [ ] Criar app no Meta for Developers e gerar token

### Fase 1: conteúdo (só texto)
- [x] Coletor de RSS + deduplicação
- [x] Curadoria com nota
- [x] Geração do JSON do post
- [x] Mandar o resultado em texto no Telegram para avaliar a qualidade

### Fase 2: design
- [x] Identidade visual (fontes, cores, logo provisória)
- [x] Templates: capa, contexto, como se proteger, final
- [x] Busca de foto de fundo (Unsplash/Pexels) com fallback para fundo gráfico
- [x] Render dos PNGs com Playwright

### Fase 3: publicação com aprovação
- [x] Upload no Supabase Storage
- [x] Prévia no Telegram com botões
- [x] Edge Function do webhook + repository_dispatch
- [x] Publicação via API do Instagram
- [x] Refresh automático do token

### Fase 4: piloto automático
- [ ] Rodar 2 semanas com aprovação e anotar erros
- [ ] Ligar `AUTO_PUBLISH=true` (cyber continua com aprovação)
- [ ] Alerta no Telegram para qualquer falha

### Fase 5: extras (depois)
- [ ] Stories automáticos
- [ ] Reels com Remotion
- [ ] Painel simples para ver histórico

## 14. Convenções para o Claude Code

- Perguntar antes de decisões grandes de arquitetura ou de instalar dependências pesadas.
- Código em TypeScript strict, funções pequenas, um módulo por responsabilidade.
- Toda chamada externa (RSS, OpenRouter, Instagram, Telegram) com timeout, retry simples e log claro.
- `DRY_RUN=true` por padrão em desenvolvimento.
- Testes para: deduplicação, validação do JSON do LLM e montagem da legenda.
- Prompts ficam em `/prompts/*.md`, nunca hardcoded.
- Comentários e mensagens de log em português.

## 15. Skills sugeridas (criar depois)

- **curador-noticias:** critérios de seleção, prioridade Brasil, fontes confiáveis
- **redator-posts:** tom, tamanho dos slides, linguagem de curador, legenda e hashtags
- **design-posts:** cores, fontes, layouts por editoria, regras de imagem

## 16. Fora do escopo (por enquanto)

- Responder comentários ou DMs
- Postar em outras redes
- Monetização e publis
