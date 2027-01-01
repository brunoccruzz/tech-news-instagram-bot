# Identidade visual da cruznews

Guia único do site e dos posts. Os valores saem do código em uso em 22/12/2026. Se este arquivo e o código discordarem, corrija um dos dois no mesmo commit.

## 1. Conceito

Dois traços de marca-texto que se cruzam. Cada traço é um site dando a notícia; o laranja aparece só onde eles se encontram. É a ideia do projeto: **ganha destaque o que várias fontes confirmam**.

O resto do visual fica quieto (fundo branco, texto preto, muito respiro) para o marca-texto ser a única coisa que grita.

## 2. Nome

| Onde | Como escrever |
|---|---|
| Site, logotipo, textos | **cruznews**, tudo minúsculo |
| Instagram | **@cruznews.ai**, só como usuário |
| Endereço | **cruznews.com.br** |

Não usar: CruzNews, Cruz News, CRUZNEWS, "cruznews.ai" como nome do site.

## 3. Logotipo e símbolo

| Arquivo em `src/render/assets/` | Quando usar |
|---|---|
| `logotipo.svg` | Padrão, sobre fundo branco ou claro |
| `logotipo-escuro.svg` | Sobre fundo escuro: letras brancas e traços que não passam atrás delas |
| `logotipo-uma-cor-branco.svg` | Uma cor só, sobre foto ou cor forte |
| `simbolo.svg` | Símbolo grande, com a textura do traço (decoração dos posts) |
| `simbolo-pequeno.svg` | Até uns 100 px: ícone da aba do navegador e foto de perfil, sem textura |
| `grifo-amarelo.svg`, `grifo-rosa.svg` | O traço atrás das palavras |

Versões em preto de uma cor: `/mnt/project-files/marca-previa/svg/`. Imagem de compartilhamento: `assets/brand/og.png`.

**Pode:** cortar o símbolo na borda do post e girar até uns 15 graus como decoração.

**Não pode:** trocar as cores, esticar, pôr sombra ou contorno, redigitar o nome em outra fonte, usar o logotipo claro em fundo escuro, encostar texto nele. Deixe em volta um espaço livre de pelo menos a altura da letra "c".

**Tamanhos:** 116 px de largura no computador, 100 px no celular, 54 px de altura nos posts.

**Foto de perfil:** `simbolo-pequeno.svg` centralizado em fundo branco, 1080 x 1080, ocupando cerca de 65% da largura para não ser cortado pelo círculo. Pronta em `/mnt/project-files/instagram/foto-de-perfil.jpg`.

## 4. Cores

### Marca, iguais nos dois modos

| Cor | Hex | Uso |
|---|---|---|
| Amarelo | `#ffe600` | Marca-texto principal, risco do item ativo, selos, marcadores de lista |
| Rosa | `#ff4fa0` | Segundo traço, apoio |
| Laranja | `#ff4700` | O cruzamento dos dois traços. Nos posts, também em detalhe pequeno (estrela, ícone). Nunca em fundo grande, título ou botão |

Amarelo e rosa em `multiply` sobre branco dão exatamente o laranja. Texto sobre qualquer uma das três é sempre `#111111`. Elas não servem de cor de texto sobre branco: o contraste não chega.

### Neutras

| Papel | Claro | Escuro |
|---|---|---|
| Fundo | `#ffffff` | `#151617` |
| Texto principal | `#111111` | `#f4f4f2` |
| Texto de resumo | `#3b3d40` | `#cfd1d3` |
| Texto de apoio (data, fonte) | `#5a5a5a` | `#a9acb0` |
| Linhas | `#dcdee0` | `#34373a` |
| Fundo suave (caixas, comandos) | `#f3f4f5` | `#212325` |
| Borda de campo e botão | `#8a8d91` | `#7d8186` |
| Desenho neutro | `#d5d7da` | `#4a4d51` |
| Amarelo suave (opção marcada, aviso) | `#fff6a3` | `#403a00` |

**O fundo da marca é branco, no site e nos posts.** Off-white saiu de uso. Contraste mínimo de texto: 4,5 para 1. Posts são sempre no modo claro.

No código: `BLOG_THEME` em `src/config/brand.ts` (site) e `COLORS` em `src/render/brand-assets.ts` (posts).

## 5. Tipografia

**Archivo**, variável, licença livre. Muda de largura: mais condensada nos títulos, normal no texto.

### Site

| Uso | Tamanho | Peso | Largura |
|---|---|---|---|
| Manchete da home | 32 a 54 px | 750 | 86% |
| Título da notícia | 32 a 46 px | 750 | 88% |
| Título da Sobre | 36 a 60 px | 750 | 86% |
| Título de seção | 24 px | 700 | 90% |
| Título de card | 19 a 22 px | 650 | 95% |
| Texto da notícia | 19 px, entrelinha 1,7 | 400 | 100% |
| Texto geral | 17 px, entrelinha 1,55 | 400 | 100% |
| Data e fonte | 15 px | 400 | 100% |

### Posts (1080 x 1350)

| Uso | Tamanho | Peso | Largura |
|---|---|---|---|
| Título da capa | 148 px | 900 | 72% |
| Título de slide de texto | 112 px | 900 | 72% |
| Título de slide com cards | 84 px | 900 | 72% |
| "Siga @cruznews.ai" | 72 px | 900 | 80% |
| Tópicos | 44 px | 600 | 100% |
| Subtítulo da capa | 38 px | 700 | 100% |
| Texto de card | 22 px | 400 | 100% |

Títulos dos posts têm entrelinha 0,95. A fonte **JetBrains Mono** entra só nos posts, em rótulo curto maiúsculo (contador, "Time 1 de 4", repositório). No site, letra de código só no comando de instalar.

Peso alto é só para título. Nada de texto inteiro em negrito ou frase inteira em maiúsculas.

## 6. Marca-texto

- Marca de 1 a 3 palavras, as que carregam a notícia. Nunca a frase inteira.
- **Site:** um trecho por página, sempre amarelo, só na manchete.
- **Posts:** até dois trechos por slide, um amarelo e um rosa. Slide com um trecho só pode alternar a cor.
- Dois traços não encostam nem se sobrepõem no texto. O cruzamento é exclusivo do símbolo.
- Usar o SVG do grifo, não um retângulo. Quando a linha quebra, cada pedaço ganha o traço inteiro.
- O texto em cima é sempre `#111111`. No modo escuro o traço cobre a letra inteira.

## 7. Espaçamento e grade

- **Site:** conteúdo com até 1320 px de largura e margem mínima de 20 px. Texto corrido com até 720 px.
- **Colunas:** 3 nos destaques, 2 em últimas notícias e no catálogo de skills. No celular, 1.
- **Entre seções:** 72 px no computador, 56 px no celular. **Entre cards:** 28 a 48 px.
- **Posts:** margem de 64 px em cima e nos lados, 56 px embaixo.
- Cabeçalho, manchete e listas começam e terminam na mesma linha vertical.

## 8. Componentes do site

- **Cantos:** 4 px em tudo. Exceções: o painel de filtros tem 12 px em cima no celular.
- **Cabeçalho:** uma faixa só, de 64 px, fixa ao rolar. Logotipo à esquerda; Notícias, Skills, Guias, Sobre, sol/lua e lupa à direita, em texto simples. No celular, Sobre vai pro rodapé.
- **Busca:** recolhida na lupa. Abre no mesmo lugar e fecha com X ou Esc.
- **Linha de temas** (temas na aba Notícias, áreas na aba Skills): texto solto junto do título da lista, com "Filtros" na ponta e uma linha fina embaixo. Nas páginas de lista, fica presa sob o cabeçalho ao rolar. Nunca vai no cabeçalho nem dentro de caixa.
- **Ordem da lista:** mesmo estilo, em 15 px, à direita da contagem.
- **Item ativo** (cabeçalho, temas e ordem): texto na cor principal, peso 600, e um risco amarelo de 3 px embaixo. Inativo é cinza de apoio, peso 500. Nunca bloco amarelo, pílula ou fundo. Ao trocar na mesma página, o risco desliza em 0,24 s.
- **Card de notícia:** foto, tema, título, resumo e dados. Sem borda. Ao passar o mouse, a foto aproxima e um traço amarelo passa sob o título.
- **Card de skill:** clicável inteiro (o link do nome cobre o card), borda fina, letra inicial em traço amarelo ou rosa, nome, repositório, o que faz, estrelas e instalações. Números curtos ("355,4 mil"); a página da skill traz a fonte e a data. Repositório chamado só "skills" vira "Skills de fulano". Sem comando de instalar. Selo "Nova" por 3 dias, menos quando mais da metade do catálogo é nova.
- **Botão principal:** fundo preto e texto branco (invertido no escuro), 48 px de altura. **Secundário:** só borda.
- **Filtros:** painel pequeno que abre embaixo do botão no computador e de baixo para cima no celular. Só traz o que não dá pra escolher na página: tema e ordem ficam na própria lista. Opções em texto solto, como o menu; a escolhida ganha o risco amarelo. Sem caixa, sem bolinha e sem fundo colorido. Filtro ligado aparece como texto com um × ao lado da contagem, e o número fica ao lado de "Filtros". Tema sem notícia (ou área sem skill) não aparece.
- **Aviso:** fundo amarelo suave, sem ícone. Na aba Skills não entra aviso, só o link discreto pro guia.
- **Lista de pontos:** marcador em traço inclinado, amarelo; rosa nos pontos de atenção.
- **Página de skill:** letra e nome, o que faz, pra que serve, quando usar, como instalar, exemplo, medição e pontos de atenção. Ao lado, a ficha com os dados. Campo sem informação não aparece. Medição feita pelo autor leva "Segundo o próprio autor".
- **Guia de instalação** (`/skills/como-instalar/`): cinco passos numerados em traço amarelo e rosa, alternados. A pessoa escolhe o app e vê só o caminho dela. Usa desenho da etapa, nunca uma captura de tela inventada. Tem data de conferência e links oficiais no fim: mudou um passo, conferir de novo e trocar a data.
- **Aba Guias** (`/guias/`): lista em linhas, sem foto nem card: título, o que resolve e em quais apps. O guia usa os passos numerados do guia de instalação, pedidos prontos pra copiar, data de conferência e links oficiais no fim. Sem desenho quando ele não explica nada.
- **Página Sobre:** só desenhos no traço da marca, sem foto. Descreve o fluxo real do bot: mudou o fluxo, a página muda junto. Os destaques do Instagram dizem a mesma coisa.
- **Página de notícia:** título, abertura, foto com crédito, resumo rápido, seções com subtítulo, o que muda na prática e fontes no fim.
- Área de toque de pelo menos 44 px nos controles principais e foco de teclado visível, com contorno de 3 px.

## 9. Animação

Rápida e com função: mostrar que algo chegou, mudou ou responde.

| Movimento | Duração |
|---|---|
| Traço riscando a manchete | 0,5 s |
| Bloco subindo ao entrar na tela | 0,55 s |
| Foto aproximando no mouse | 0,5 s |
| Painel de filtros | 0,16 s no computador, 0,28 s no celular |
| Risco deslizando de um item pro outro | 0,24 s |
| Troca de página e de modo | cerca de 0,2 s |
| Traços se cruzando na Sobre | 1,6 s, uma vez |

Nada em repetição infinita, nada que atrase a leitura. Quem desativa movimento no aparelho vê tudo parado e completo.

## 10. Fotos

- Só de Unsplash ou Pexels, imagem do anúncio oficial (Anthropic e OpenAI), sempre com crédito. **Nunca a foto da matéria de um portal.** Sem foto boa, a notícia sai só com texto.
- Preferir objeto, lugar ou tela real ligado ao assunto. Evitar robô genérico, cérebro azul brilhante e cena que pareça mostrar um fato que não aconteceu.
- Proporções no site: 16:10 na manchete e nos cards, 4:3 na lista, 16:9 na notícia, quadrada no celular.
- Sem foto boa, usar o símbolo da marca em fundo suave. Não forçar uma foto qualquer. Foto que não carregar: some na matéria e vira o símbolo nos cards.

## 11. Posts do Instagram

O modelo é o carrossel de estreia das skills (`src/render/skills-carousel.ts`, imagens em `/mnt/project-files/bot/carrossel-skills-estreia/`).

- **Formato:** 1080 x 1350, JPEG, de 4 a 7 slides.
- **Todo slide:** logotipo em cima à esquerda, contador "01/07" à direita, seta preta embaixo à direita (menos no último).
- **Capa:** título de até 8 palavras com marca-texto, subtítulo de uma linha e símbolo cortado na borda.
- **Miolo:** uma ideia por slide, até 40 palavras, ou 6 cards em 2 colunas.
- **Último:** pedido para salvar, "Siga @cruznews.ai" e cruznews.com.br. Post de notícia também mostra a fonte.
- **Cards:** contorno preto de 3 px, canto de 22 px e sombra dura de 6 px. É mais forte que no site de propósito, porque o post é visto pequeno no feed. Não levar esse estilo para o site.
- **Progresso:** quadradinhos na ordem amarelo, rosa, laranja e preto.
- **Dados:** número de estrelas sempre com a data da leitura.
- **Skill de terceiros:** avisar para conferir o código antes de instalar.

## 12. Tom de voz

Português do Brasil, direto, como quem explica para um amigo. Pode "pra" e "dá pra". Sem jargão e sem emoji nas artes e no site.

- **Quem repassa, não quem apurou:** "segundo o Tecnoblog", "a empresa afirma". Sempre com fonte e link.
- **Título diz o fato:** "ChatGPT passa a lembrar de projetos antigos". Não: "Você não vai acreditar no que o ChatGPT faz".
- Sem "revolucionário", "chocante", "o fim de". Sem número ou promessa que a fonte não traz.
- Texto próprio, nunca copiado da matéria.
- Dizer que a seleção, o resumo e a publicação das notícias são automáticos e podem ter erro. Nunca dizer que uma pessoa aprovou.
- Botão diz o que faz: "Ver todas as notícias", "Abrir o repositório".

## 13. O que ainda está diferente

| Onde | Hoje | Deve ficar |
|---|---|---|
| Post diário de notícia (`src/render/templates/`, `src/render/html.ts`) | Marca antiga: Inter, laranja `#ff5a1f`, off-white `#f4f2ed`, capa escura | Visual da seção 11 |
| `assets/brand/logo-completo.png` e `simbolo.png` | Marca antiga | Remover junto com o visual antigo |

Quando um item for corrigido, tire a linha daqui.
