import { AREAS } from "../config/areas";
import { escapeHtml, truncate } from "../lib/text";
import type { CatalogSkill } from "./content";
import { AI_NOTICE_SKILL, GUIDE_PATH, compact, copyBox, meta, page, path, postPath, repoName, shortDate, skillCard, skillPath, thousands, tile, time, type Site } from "./html";

/** Dia em que o guia foi conferido na documentação oficial. Mudou um passo? Conferir de novo e trocar a data. */
const GUIDE_CHECKED = new Date("2026-12-22T12:00:00-03:00");

const link = (url: string, label: string) => `<a href="${escapeHtml(url)}" rel="noopener">${escapeHtml(label)}</a>`;
const list = (items: string[]) => `<ul>${items.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>`;

/** O que falta depois do comando, ou o que ele exige. */
function afterInstall(command: string): string {
  if (/plugin marketplace add/.test(command)) return "<p>Esse comando só adiciona o catálogo do autor. Depois, digite <b>/plugin</b> no Claude Code e escolha a skill em <b>Discover</b>.</p>";
  if (/^npx /.test(command)) return "<p>Precisa do Node.js instalado. O <b>npx</b> baixa e roda um instalador de terceiros.</p>";
  return "";
}

/** Página de estudo de uma skill. O que o bot não achou fica de fora. */
export function skillPage(site: Site, s: CatalogSkill, others: CatalogSkill[] = []): string {
  const e = escapeHtml;
  const section = (title: string, body: string) => (body ? `<section><h2>${title}</h2>${body}</section>` : "");
  const row = (label: string, value: string | undefined) => (value ? `<div><dt>${label}</dt><dd>${value}</dd></div>` : "");
  const installs =
    s.installs === undefined
      ? undefined
      : `${compact.format(s.installs)}${s.installsSource ? `, segundo ${s.installsUrl ? link(s.installsUrl, s.installsSource) : e(s.installsSource)}` : ""}${s.installsAt ? ` em ${time(s.installsAt, shortDate)}` : ""}`;
  const evidence = s.evidence
    ? `<p>${s.evidenceByAuthor ? "<strong>Segundo o próprio autor:</strong> " : ""}${e(s.evidence)}${s.evidenceUrl ? ` ${link(s.evidenceUrl, "Ver a medição")}` : ""}</p>`
    : "";
  const guide = `<a href="${path(site, GUIDE_PATH)}">Veja o passo a passo</a>`;
  const body = `<div class="story-grid with-aside skill-page">
<article class="story">
  <nav class="crumbs" aria-label="Você está em"><a href="${path(site, "/skills/")}">Skills</a>${s.area ? ` <span class="sep">/</span> <a href="${path(site, `/skills/?area=${s.area}`)}">${AREAS[s.area]}</a>` : ""}</nav>
  <div class="skill-title">${tile(s.name)}<h1>${e(s.name)}</h1></div>
  <p class="summary">${e(s.summary)}</p>
  ${section(/^p(a)?ra quem/i.test(s.purpose ?? "") ? "Pra quem é" : "Pra que serve", s.purpose ? `<p>${e(s.purpose[0]!.toUpperCase() + s.purpose.slice(1))}</p>` : "")}
  ${section("Quando usar", s.whenToUse.length > 0 ? list(s.whenToUse) : "")}
  ${section("Como instalar", `${s.install ? `<p>${s.install.startsWith("/") ? "No Claude Code, cole este comando:" : "No terminal, rode este comando:"}</p>${copyBox(s.install, "Copiar o comando de instalar")}${afterInstall(s.install)}<p>Usa outro app ou nunca instalou? ${guide}.</p>` : `<p>O repositório não traz um comando pronto. ${guide} pra instalar pela pasta.</p>`}`)}
  ${section("Exemplo de uso", s.example ? `<p>Depois de instalar, peça assim:</p>${copyBox(s.example, "Copiar o pedido de exemplo", true)}` : "")}
  ${section("Testes e medições", evidence)}
  <section class="box protect"><h2>Pontos de atenção</h2>${s.cautions.length > 0 ? list(s.cautions) : ""}<p>${AI_NOTICE_SKILL}</p></section>
</article>
<aside class="aside facts" aria-label="Ficha da skill"><h2>Ficha</h2><dl>
${row("Estrelas no GitHub", s.stars === undefined ? undefined : `${thousands.format(s.stars)}${s.starsAt ? ` em ${time(s.starsAt, shortDate)}` : ""}`)}
${row("Em alta", s.trend && e(s.trend))}
${row("Instalações", installs)}
${row("Funciona com", s.worksWith.length > 0 ? e(s.worksWith.join(", ")) : undefined)}
${row("Skills no pacote", s.skillCount && s.skillCount > 1 ? thousands.format(s.skillCount) : undefined)}
${row("Autor", s.author && e(s.author))}
${row("Licença", s.license && e(s.license))}
${row("Última atualização", s.repoUpdatedAt && time(s.repoUpdatedAt, shortDate))}
${row("Repositório", s.repoUrl && e(repoName(s.repoUrl)))}
</dl>${s.repoUrl ? `<a class="button" href="${e(s.repoUrl)}" rel="noopener">Abrir o repositório</a>` : ""}${s.post ? `<p><a href="${path(site, postPath(s.post))}">Leia a notícia sobre ela</a></p>` : ""}</aside>
</div>
${others.length > 0 ? `<section class="block"><h2>${s.area ? `Outras de ${AREAS[s.area]}` : "Outras skills"}</h2><ul class="skills three">${others.map((o) => skillCard(site, o, "h3")).join("\n")}</ul></section>` : ""}`;
  return page(site, {
    tab: "skills",
    title: `${s.name}: o que faz e como instalar | ${site.name}`,
    description: truncate(s.summary, 160),
    path: skillPath(s),
    type: "article",
    body,
  });
}

/** Desenhos das etapas, no mesmo traço da página Sobre. Não imitam telas de nenhum app. */
const ART = {
  what: `<path class="sheet" d="M18 52h42l12 14h62v82H18Z"/><rect x="40" y="84" width="72" height="44" class="hl-box"/><path class="ln" d="M50 98h52M50 112h34"/><path class="arrow d1" d="M150 106h40m-10-10 10 10-10 10"/><g class="d2"><path class="sheet" d="M208 60h94v62h-58l-18 18v-18h-18Z"/><path class="tick ink" d="m236 90 12 12 24-24"/></g>`,
  check: `<rect x="60" y="24" width="140" height="152" rx="4" class="sheet"/><path class="ln" d="M106 58h72M106 92h72M106 126h50"/><path class="tick ink d1" d="m76 57 7 7 13-13"/><path class="tick ink d2" d="m76 91 7 7 13-13"/><path class="tick ink d3" d="m76 125 7 7 13-13"/><circle cx="222" cy="112" r="36" class="lens"/><path class="handle" d="m248 138 30 30"/>`,
  install: `<g class="d1"><path class="sheet" d="M110 18h34l10 12h56v58H110Z"/><rect x="128" y="46" width="62" height="26" class="hl-box pk"/></g><path class="arrow d2" d="M160 98v32m-10-10 10 10 10-10"/><path class="sheet" d="M62 122v56h196v-56h-50l-12 24h-72l-12-24Z"/>`,
  test: `<path class="sheet" d="M24 24h150v52H64L46 94V76H24Z"/><path class="ln" d="M42 44h112M42 58h70"/><g class="d2"><path class="sheet" d="M146 104h150v56h-22v18l-18-18H146Z"/><path class="hl y d3" d="M164 124h100"/><path class="ln" d="M164 144h70"/></g>`,
};

const APPS = [
  { id: "claude", name: "Claude", hint: "Site e app" },
  { id: "claude-code", name: "Claude Code", hint: "Terminal e editor" },
  { id: "chatgpt", name: "ChatGPT", hint: "App e Codex" },
] as const;

const SOURCES: [string, string][] = [
  ["https://support.claude.com/en/articles/12512180-use-skills-in-claude", "Usar skills no Claude"],
  ["https://support.claude.com/en/articles/12512198-creating-custom-skills", "Formato da skill no Claude"],
  ["https://code.claude.com/docs/en/skills", "Skills no Claude Code"],
  ["https://code.claude.com/docs/en/discover-plugins", "Plugins no Claude Code"],
  ["https://learn.chatgpt.com/docs/build-skills", "Skills no ChatGPT e no Codex"],
  ["https://chatgpt.com/pricing/", "Planos do ChatGPT"],
];

/** Guia "Como instalar uma skill". A escolha do app funciona só com CSS; o app.js apenas lembra dela pelo endereço. */
export function installGuidePage(site: Site): string {
  const step = (n: number, title: string, art: keyof typeof ART | null, body: string) =>
    `<li class="g-step" id="passo-${n}"><span class="g-num${n % 2 ? "" : " pink"}" aria-hidden="true">${n}</span><div class="g-body"><h2>${title}</h2>${body}</div>${art ? `<svg viewBox="0 0 320 200" aria-hidden="true" data-reveal>${ART[art]}</svg>` : ""}</li>`;
  const paths: Record<(typeof APPS)[number]["id"], string> = {
    claude: `<p class="plan"><strong>Plano:</strong> funciona no grátis e nos pagos.</p>
<ol>
<li>Em <b>Settings &gt; Capabilities</b>, ligue <b>Code execution and file creation</b>. Em algumas contas o nome é <b>Create and edit files</b>.</li>
<li>No GitHub, abra o repositório e clique em <b>Code &gt; Download ZIP</b>. Depois, descompacte.</li>
<li>Ache a pasta que tem o arquivo <b>SKILL.md</b> e compacte só ela em ZIP. O nome da pasta precisa ser igual ao nome da skill.</li>
<li>No Claude, abra <b>Plugins</b> na barra lateral, clique em <b>Add</b> e em <b>Upload plugin</b>. Escolha o ZIP.</li>
<li>Confira se a skill apareceu na sua lista e está ligada.</li>
</ol>
<p class="tip">Seu menu mostra <b>Customize</b> no lugar de Plugins? Vá em <b>Customize &gt; Skills</b>, clique em <b>+</b>, em <b>Create skill</b> e em <b>Upload a skill</b>.</p>`,
    "claude-code": `<p class="plan"><strong>Plano:</strong> precisa de um plano pago do Claude ou de uma conta Console. O grátis não inclui o Claude Code.</p>
<h3>Se a skill tem comando pronto</h3>
<p>O comando está na página da skill ou no README. Se ele começa com <b>npx</b>, rode no terminal, fora do Claude Code. Precisa do Node.js instalado.</p>
<p>Se começa com <b>/plugin</b>, cole dentro do Claude Code. Costumam ser dois, nesta ordem:</p>
${copyBox("/plugin marketplace add dono/repositorio", "Copiar o primeiro comando")}
${copyBox("/plugin install nome-da-skill@nome-do-marketplace", "Copiar o segundo comando")}
<p>Troque os nomes pelos que estão no repositório.</p>
<h3>Se não tem comando</h3>
<p>Baixe o repositório e copie a pasta que tem o <b>SKILL.md</b> pra sua pasta de skills. No Mac e no Linux:</p>
${copyBox("~/.claude/skills/", "Copiar o caminho no Mac e no Linux")}
<p>No Windows:</p>
${copyBox("%USERPROFILE%\\.claude\\skills\\", "Copiar o caminho no Windows")}
<h3>Pra conferir</h3>
<p>Este comando lista as skills instaladas:</p>
${copyBox("/skills", "Copiar o comando que lista as skills")}`,
    chatgpt: `<p class="plan"><strong>Plano:</strong> a OpenAI lista Skills em todos os planos, mas os botões mudam conforme a conta e a empresa.</p>
<p>O formato é o mesmo: uma pasta com um arquivo <b>SKILL.md</b>. Skill que depende de um recurso só do Claude pode não funcionar igual.</p>
<h3>No ChatGPT</h3>
<ol>
<li>Abra <b>Plugins</b> na barra lateral e procure a aba <b>Skills</b>.</li>
<li>Se a sua conta mostrar a opção de enviar do computador, escolha a skill e espere a verificação terminar.</li>
<li>Não tem essa opção? Digite <b>@skill-creator</b>, cole o texto do SKILL.md e peça pra criar uma skill com ele.</li>
<li>Pra usar, digite <b>@</b> e escolha a skill.</li>
</ol>
<h3>No Codex</h3>
<p>Copie a pasta da skill pra este lugar e chame com <b>$</b> e o nome dela:</p>
${copyBox("~/.agents/skills/", "Copiar o caminho do Codex")}`,
  };
  const problems: [string, string][] = [
    ["A opção de skills não aparece no Claude", "Ligue <b>Code execution and file creation</b> em <b>Settings &gt; Capabilities</b>. Em conta de empresa, quem libera é o administrador."],
    ["O Claude recusou o ZIP", "Dentro do ZIP tem que estar a pasta da skill, não os arquivos soltos. A pasta precisa ter o SKILL.md e o mesmo nome da skill. Arquivo muito grande também é recusado."],
    ["Instalei, mas a IA não usa a skill", "Confira se ela está ligada e chame pelo nome no pedido. Se só funciona assim, a descrição dentro do SKILL.md provavelmente está vaga."],
    ["A skill não aparece no Claude Code", "O arquivo tem que ficar em <b>.claude/skills/nome-da-skill/SKILL.md</b>, com uma pasta só pra ela. Depois, rode <b>/reload-skills</b>."],
    ["O Claude Code não achou o plugin", "Rode primeiro o comando <b>/plugin marketplace add</b> e só depois o <b>/plugin install</b>."],
    ["Quero tirar uma skill", "No Claude, desligue na lista. No Claude Code, use <b>/plugin uninstall</b> ou apague a pasta dela. No Codex, apague a pasta."],
  ];
  const body = `<section class="about-hero g-hero"><div>
<nav class="crumbs" aria-label="Você está em"><a href="${path(site, "/skills/")}">Skills</a></nav>
<h1>Como instalar uma <mark>skill</mark></h1>
<p class="summary">Do zero até o primeiro teste, no Claude, no Claude Code ou no ChatGPT.</p></div>
<figure class="hero-art"><svg viewBox="0 0 320 200" aria-hidden="true">${ART.what}</svg></figure></section>
<ol class="guide">
${step(1, "Entenda o que é uma skill", null, `<p>É uma pasta com instruções que ensina a IA a fazer uma tarefa sempre do mesmo jeito.</p>
<p>Com uma skill de revisão, por exemplo, você pede "revisa esse e-mail" e ela já segue as suas regras, sem você explicar tudo de novo.</p>
<p>O arquivo principal se chama <b>SKILL.md</b>. É texto comum, dá pra abrir e ler.</p>`)}
${step(2, "Olhe o repositório por 1 minuto", "check", `<ul class="checks">
<li><b>Leia o SKILL.md.</b> Se ele manda fazer algo que não tem a ver com a tarefa, não instale.</li>
<li><b>Procure programas.</b> Arquivos .py, .js ou .sh podem ser executados. Desconfie se acessam sites que a descrição não cita.</li>
<li><b>Veja quem fez.</b> Confira o perfil do autor e a data da última mudança.</li>
<li><b>Guarde suas senhas.</b> Não cole senha nem chave de acesso só porque a skill pediu.</li>
</ul>`)}
${step(3, "Instale no app que você usa", "install", `<fieldset class="apps"><legend>Onde você vai usar?</legend><div>${APPS.map((a, i) => `<label><input type="radio" name="app" value="${a.id}"${i === 0 ? " checked" : ""}><span><b>${a.name}</b><small>${a.hint}</small></span></label>`).join("")}</div></fieldset>
${APPS.map((a) => `<div class="app-path" data-app="${a.id}"><h3 class="sr-only">No ${a.name}</h3>${paths[a.id]}</div>`).join("\n")}`)}
${step(4, "Teste com um pedido pronto", "test", `<p>Comece uma conversa nova, troque o nome da skill e mande:</p>
${copyBox("Use a skill NOME-DA-SKILL pra me ajudar com um exemplo simples. Antes de começar, me diga qual skill você usou e o que ela faz.", "Copiar o pedido de teste", true)}
<p>Deu certo se a resposta citar a skill e seguir o que está no SKILL.md.</p>`)}
${step(5, "Deu errado?", null, `<div class="faq">${problems.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("")}</div>`)}
</ol>
<section class="block follow" data-reveal><div><h2>Agora escolha a sua</h2><p>O catálogo cresce toda semana.</p></div><a class="button" href="${path(site, "/skills/")}">Ver as skills</a></section>
<section class="g-sources"><h2>De onde vem este guia</h2><p>Passos conferidos em ${time(GUIDE_CHECKED)}. Os menus mudam: se algo estiver diferente, vale a documentação oficial.</p>${`<ul>${SOURCES.map(([u, l]) => `<li>${link(u, l)}</li>`).join("")}</ul>`}</section>`;
  return page(site, {
    tab: "skills",
    title: `Como instalar uma skill no Claude e no ChatGPT | ${site.name}`,
    description: "Passo a passo pra instalar uma skill no Claude, no Claude Code e no ChatGPT, com teste pronto e os erros mais comuns.",
    path: GUIDE_PATH,
    type: "article",
    body,
  });
}
