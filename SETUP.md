# Setup: o que precisa ser feito à mão

O código das Fases 0 a 3 está pronto. Estes passos dependem de contas suas. Todo secret vai em
**Settings > Secrets and variables > Actions** do repositório.

## 1. Supabase (destrava memória entre rodadas, aprovação e publicação)

1. Crie um projeto free em supabase.com e anote a senha do banco.
2. Em *Project Settings > API*: copie a **Project URL** e a chave **service_role**.
3. O **project ref** é o código no endereço do projeto (`https://<ref>.supabase.co`).
4. Em *Account > Access Tokens*: gere um token pessoal.
5. Secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD`, `SUPABASE_ACCESS_TOKEN`.

## 2. Token para o botão "Aprovar" disparar a publicação

Em GitHub > Settings > Developer settings > Fine-grained tokens: token só deste repositório com
**Contents: Read and write**. Secret: `GH_DISPATCH_TOKEN`.

## 3. Rodar o workflow `setup-supabase`

Actions > setup-supabase > Run workflow. Ele cria as tabelas e o bucket, publica a Edge Function e
liga o webhook do Telegram. A partir daí, as 3 rodadas diárias passam a rodar sozinhas.

## 4. Foto de fundo (estilo still life: objetos numa mesa, luz quente, desfoque)

- **Gerada por IA (visual mais consistente):** coloque créditos no OpenRouter e crie a Variable
  `IMAGE_MODEL=black-forest-labs/flux-3-image-klein` (cerca de 1 a 2 centavos de dólar por imagem).
- **Banco de fotos grátis (reserva):** chave do Unsplash (unsplash.com/developers) e/ou Pexels
  (pexels.com/api). Secrets: `UNSPLASH_ACCESS_KEY`, `PEXELS_API_KEY`.
- Sem nenhum dos dois, o fundo é gráfico.

## 5. Instagram (Fase 3, publicação)

1. Converta a conta para **profissional** (Criador ou Empresa). Com a "API do Instagram com login do
   Instagram" não precisa de página do Facebook.
2. Em developers.facebook.com: crie um app, adicione o produto **Instagram** e gere um token de
   longa duração para a conta, com a permissão `instagram_business_content_publish`.
3. Secrets: `IG_USER_ID` e `IG_ACCESS_TOKEN`. O workflow `refresh-token` renova o token toda segunda.

## 6. Blog (cruznews.com.br)

1. No GitHub, *Settings > Pages*: Source = **GitHub Actions** e Custom domain = `cruznews.com.br`.
2. No Registro.br, zona DNS em modo avançado:

   | Tipo | Nome | Valor |
   |---|---|---|
   | A | (vazio) | 185.199.108.153 |
   | A | (vazio) | 185.199.109.153 |
   | A | (vazio) | 185.199.110.153 |
   | A | (vazio) | 185.199.111.153 |
   | CNAME | www | brunoccruzz.github.io |

3. Quando o DNS propagar, marque **Enforce HTTPS** em *Settings > Pages*.

## 7. Marca e chaves de liga/desliga (Variables, não Secrets)

- `PROFILE_NAME` e `PROFILE_HANDLE`: nome e @ do perfil quando escolher.
- `DRY_RUN=false`: começa a publicar de verdade (depois de aprovar no Telegram).
- `AUTO_PUBLISH=true`: publica sem aprovação (cyber continua passando por aprovação).
- `BLOG_URL`: endereço do blog, se um dia mudar de domínio.
- `LLM_MODEL`: troca a lista de modelos do OpenRouter sem mexer no código.
