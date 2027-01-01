import { escapeHtml } from "../lib/text";
import { copyBox, GUIDE_PATH, page, path, time, type Site } from "./html";

/**
 * Guias fixos da aba Guias. Texto próprio, conferido na página oficial de cada passo.
 * Mudou um menu ou plano? Conferir de novo e trocar `checked`.
 */
export interface Guide {
  slug: string;
  title: string;
  /** Trecho do título que leva o marca-texto. */
  mark: string;
  summary: string;
  /** Apps do guia, pra lista. */
  apps: string;
  checked: Date;
  /** HTML escrito à mão: nada aqui vem de fora. */
  steps: [title: string, html: string][];
  sources: [url: string, label: string][];
}

const CHECKED = new Date("2027-01-01T12:00:00-03:00");
const LABELS = '<p class="tip">Os nomes dos menus estão em inglês, como na documentação. Na sua tela eles podem aparecer em português.</p>';

export const GUIDES: Guide[] = [
  {
    slug: "claude-no-trabalho",
    title: "Como usar o Claude no trabalho",
    mark: "no trabalho",
    summary: "Monte um espaço que já conhece seus arquivos e suas regras, e peça o documento pronto em vez de só um texto.",
    apps: "Claude",
    checked: CHECKED,
    steps: [
      [
        "Crie um projeto pra cada assunto",
        `<p>Um projeto junta conversas, arquivos e regras do mesmo trabalho. Serve pra um cliente, um relatório que se repete todo mês ou uma matéria da faculdade.</p>
<ol>
<li>Abra <b>Projects</b> na barra lateral e clique em <b>New Project</b>.</li>
<li>Dê um nome e uma descrição. Eles são só pra você: o Claude não lê nenhum dos dois.</li>
</ol>
<p class="plan"><strong>Plano:</strong> funciona no grátis, com até cinco projetos.</p>`,
      ],
      [
        "Escreva as regras uma vez só",
        `<p>Dentro do projeto, clique em <b>Set project instructions</b>. O que você escrever vale pra todas as conversas dali. Pode começar por este modelo:</p>
${copyBox("Trabalho com [sua área] e este projeto é sobre [assunto]. Quem vai ler é [chefe, cliente, equipe]. Escreva em português simples, com frases curtas. Comece pela conclusão. Se faltar um dado, pergunte antes de escrever e nunca invente número.", "Copiar o modelo de instruções", true)}`,
      ],
      [
        "Coloque os arquivos no projeto",
        `<p>Clique no <b>+</b> da área de arquivos e envie o que você consulta sempre: modelo de relatório, tabela de preços, manual.</p>
<p>O que você conta numa conversa não passa sozinho pras outras do projeto. Se algo precisa valer sempre, tem que estar nos arquivos ou nas instruções.</p>`,
      ],
      [
        "Peça o arquivo pronto",
        `<p>O Claude cria Excel, Word, PowerPoint e PDF pra baixar. Envie a planilha ou o texto e diga qual arquivo você quer de volta:</p>
${copyBox("Use a planilha que enviei. Crie um arquivo do Excel com o total por mês e uma aba de resumo. Depois, escreva em três frases o que mais mudou e diga de quais linhas saiu cada número.", "Copiar o pedido de planilha", true)}
<p class="plan"><strong>Plano:</strong> todos, inclusive o grátis. Cada arquivo pode ter até 30 MB.</p>
<p>Não funcionou? Em <b>Settings &gt; Capabilities</b>, ligue <b>Code execution and file creation</b>. Em algumas contas o nome é <b>Create and edit files</b>.</p>`,
      ],
      [
        "Confira antes de enviar",
        `<ul class="checks">
<li><b>Abra o arquivo.</b> Refaça a conta de dois ou três números. A IA erra com a mesma segurança com que acerta.</li>
<li><b>Cuide dos dados dos outros.</b> Antes de enviar informação de cliente ou da empresa, veja se a regra do seu trabalho permite.</li>
<li><b>Veja sua privacidade.</b> O guia <a href="/guias/privacidade-nas-ias/">Como proteger suas conversas</a> mostra onde mexer.</li>
</ul>`,
      ],
    ],
    sources: [
      ["https://support.claude.com/en/articles/9519177-how-can-i-create-and-manage-projects", "Projetos no Claude"],
      ["https://support.claude.com/en/articles/12111783-create-and-edit-files-with-claude", "Criar e editar arquivos no Claude"],
      ["https://support.claude.com/en/articles/8525154-claude-is-providing-incorrect-or-misleading-responses-what-s-going-on", "Respostas erradas do Claude"],
    ],
  },
  {
    slug: "parar-de-repetir",
    title: "Como parar de se explicar toda vez",
    mark: "toda vez",
    summary: "Conte uma vez quem você é e como gosta das respostas. O ChatGPT, o Claude e o Gemini têm um lugar só pra isso.",
    apps: "ChatGPT, Claude e Gemini",
    checked: CHECKED,
    steps: [
      [
        "Escreva seu texto base",
        `<p>O mesmo texto serve nos três. Diga o que você faz, como quer a resposta e o que ela deve evitar:</p>
${copyBox("Sou [o que você faz] e uso IA pra [para quê]. Responda em português do Brasil, direto e sem termo técnico. Se precisar usar um, explique na mesma frase. Comece pela resposta e só detalhe se eu pedir. Quando não tiver certeza, avise.", "Copiar o texto base", true)}
<p>Não coloque senha, documento nem dado de outra pessoa.</p>`,
      ],
      [
        "No ChatGPT",
        `<p>Abra o menu com o seu nome e procure <b>Custom Instructions</b>. Cole o texto e salve.</p>
<p>Vale pra conversas novas. Uma conversa que já estava aberta continua como era.</p>
<p class="plan"><strong>Plano:</strong> todos, inclusive o grátis.</p>`,
      ],
      [
        "No Claude",
        `<ol>
<li>Clique nas suas iniciais, no canto de baixo, e abra <b>Settings</b>.</li>
<li>Entre em <b>Your Claude</b>. Em contas com o menu antigo, é <b>Account</b>.</li>
<li>Cole o texto em <b>Instructions</b>.</li>
</ol>
<p>Ele passa a valer em todas as suas conversas.</p>`,
      ],
      [
        "No Gemini",
        `<ol>
<li>Em gemini.google.com, abra o menu e vá em <b>Settings</b>.</li>
<li>Entre em <b>Personal Intelligence</b> e depois em <b>Instructions for Gemini</b>.</li>
<li>Clique em <b>Add</b>, cole o texto e envie.</li>
</ol>
<p>Não precisa de plano pago, mas só aparece em conta pessoal de maior de 18 anos. Conta de trabalho ou de escola não tem.</p>`,
      ],
      [
        "Teste e ajuste",
        `<p>Abra uma conversa nova e mande este pedido:</p>
${copyBox("Sem eu explicar nada, diga como você vai me responder e o que já sabe sobre o que eu faço.", "Copiar o pedido de teste", true)}
<p>Se a resposta não bater com o texto, deixe as frases mais curtas e diretas.</p>
<p>A regra vale só pra um trabalho? Então ela fica melhor dentro de um projeto. Veja em <a href="/guias/claude-no-trabalho/">Como usar o Claude no trabalho</a>.</p>${LABELS}`,
      ],
    ],
    sources: [
      ["https://help.openai.com/en/articles/8096356-custom-instructions-for-chatgpt", "Instruções no ChatGPT"],
      ["https://support.claude.com/en/articles/10185728-understanding-claude-s-personalization-features", "Instruções no Claude"],
      ["https://support.google.com/gemini/answer/16598625", "Instruções no Gemini"],
    ],
  },
  {
    slug: "privacidade-nas-ias",
    title: "Como proteger suas conversas com a IA",
    mark: "suas conversas",
    summary: "O que você escreve pode ser usado pra melhorar os modelos. Veja como desligar isso e quando usar uma conversa temporária.",
    apps: "ChatGPT, Claude e Gemini",
    checked: CHECKED,
    steps: [
      [
        "Saiba o que não escrever",
        `<p>Desligar o treino ajuda, mas não apaga tudo na hora: as três empresas ainda guardam as conversas por um tempo.</p>
<ul class="checks">
<li><b>Fora sempre:</b> senha, código de banco, número de documento e cartão.</li>
<li><b>Troque antes de colar:</b> nome, telefone e endereço de outras pessoas. "Cliente A" funciona igual.</li>
<li><b>Coisa do trabalho:</b> veja primeiro a regra da empresa.</li>
</ul>`,
      ],
      [
        "No ChatGPT",
        `<p><b>Pra não usarem suas conversas no treino:</b> abra o <a href="https://privacy.openai.com/" rel="noopener">portal de privacidade da OpenAI</a> e escolha <b>Do not train on my content</b>. Vale pras conversas novas.</p>
<p><b>Pra uma conversa só:</b> comece uma conversa nova e escolha <b>Temporary</b>. Ela não entra no histórico nem no treino. A OpenAI pode guardar uma cópia por até 30 dias, por segurança.</p>
<p>Se você salvar a conversa temporária, ela volta a seguir as regras normais da sua conta.</p>`,
      ],
      [
        "No Claude",
        `<p><b>Pra não usarem suas conversas no treino:</b> em <b>Settings &gt; Privacy</b>, desligue <b>Help Improve our AI models</b>. Vale pros planos Free, Pro e Max.</p>
<p><b>Pra uma conversa só:</b> abra uma conversa nova, fora de projeto, e clique no <b>fantasma</b> no canto de cima. Ela não entra no histórico, na memória nem no treino, e fica guardada por 30 dias.</p>
<p>O que já entrou num treino não volta atrás. Conversa marcada pelo sistema de segurança ainda pode ser analisada.</p>`,
      ],
      [
        "No Gemini",
        `<ol>
<li>Em gemini.google.com, abra <b>Settings</b> e depois <b>Gemini History</b>.</li>
<li>Clique em <b>On</b>, perto do topo, e escolha <b>Turn off</b> ou <b>Turn off and delete history</b>.</li>
</ol>
<p>Mesmo desligado, o Google guarda as conversas por cerca de dois meses. Parte delas pode ser lida por revisores, e o que foi revisado fica guardado por até três anos.</p>
<p>Desligar o histórico também tira a conexão com alguns apps.</p>`,
      ],
      [
        "Conta da empresa é outra história",
        `<p>Plano de empresa tem regra própria, e quem manda é o administrador. Pergunte a ele antes de mudar algo ou enviar um arquivo interno.</p>${LABELS}`,
      ],
    ],
    sources: [
      ["https://help.openai.com/en/articles/5722486-how-your-data-is-used-to-improve-model-performance", "Uso dos dados no ChatGPT"],
      ["https://help.openai.com/en/articles/8914046-temporary-chat-in-chatgpt", "Conversa temporária no ChatGPT"],
      ["https://privacy.claude.com/en/articles/12109829-how-do-i-change-my-model-improvement-privacy-settings", "Privacidade no Claude"],
      ["https://support.claude.com/en/articles/12260368-use-incognito-chats", "Conversa anônima no Claude"],
      ["https://support.google.com/gemini/answer/13278892", "Histórico do Gemini"],
      ["https://support.google.com/gemini/answer/13594961", "Privacidade no Gemini"],
    ],
  },
];

export const GUIDES_PATH = "/guias/";
export const guidePath = (g: Guide) => `${GUIDES_PATH}${g.slug}/`;

/** Lista em linhas: título, o que resolve e em quais apps. */
export function guideList(site: Site, tag: "h2" | "h3", list = GUIDES, install = true): string {
  const row = (url: string, title: string, text: string, apps: string) =>
    `<li><${tag}><a href="${path(site, url)}">${escapeHtml(title)}</a></${tag}><p>${escapeHtml(text)}</p><p class="meta">${escapeHtml(apps)}</p></li>`;
  return `<ul class="guide-list">${list.map((g) => row(guidePath(g), g.title, g.summary, g.apps)).join("")}${
    install ? row(GUIDE_PATH, "Como instalar uma skill", "Do zero até o primeiro teste, com os erros mais comuns.", "Claude, Claude Code e ChatGPT") : ""
  }</ul>`;
}

export function guidesPage(site: Site): string {
  return page(site, {
    tab: "guides",
    title: `Guias de IA em português | ${site.name}`,
    description: "Passo a passo pra usar melhor o ChatGPT, o Claude e o Gemini, conferido nas páginas oficiais.",
    path: GUIDES_PATH,
    body: `<h1 class="page-title">Guias</h1>\n<p class="summary">Passo a passo pra usar o que já vem no aplicativo e quase ninguém mostra.</p>\n${guideList(site, "h2")}`,
  });
}

export function guidePage(site: Site, g: Guide): string {
  const e = escapeHtml;
  // Os links internos dos textos respeitam a subpasta do endereço
  const local = (html: string) => html.replaceAll('href="/guias/', `href="${path(site, GUIDES_PATH)}`);
  const body = `<section class="guide-head"><nav class="crumbs" aria-label="Você está em"><a href="${path(site, GUIDES_PATH)}">Guias</a></nav>
<h1>${e(g.title).replace(e(g.mark), `<mark>${e(g.mark)}</mark>`)}</h1>
<p class="summary">${e(g.summary)}</p></section>
<ol class="guide">
${g.steps.map(([title, html], i) => `<li class="g-step" id="passo-${i + 1}"><span class="g-num${i % 2 ? " pink" : ""}" aria-hidden="true">${i + 1}</span><div class="g-body"><h2>${e(title)}</h2>${local(html)}</div></li>`).join("\n")}
</ol>
<section class="g-sources"><h2>De onde vem este guia</h2><p>Passos conferidos em ${time(g.checked)}. Os menus mudam: se algo estiver diferente, vale a página oficial.</p><ul>${g.sources.map(([u, l]) => `<li><a href="${e(u)}" rel="noopener">${e(l)}</a></li>`).join("")}</ul></section>
<section class="block"><h2>Outros guias</h2>${guideList(site, "h3", GUIDES.filter((x) => x !== g))}</section>`;
  return page(site, { tab: "guides", title: `${g.title} | ${site.name}`, description: g.summary, path: guidePath(g), type: "article", body });
}
