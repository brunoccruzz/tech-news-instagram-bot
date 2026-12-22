// Carrossel "times de skills": capa, o que é skill, um slide por time (6 cards 2x3) e fechamento.
import { z } from "zod";
import { AREAS } from "../config/areas";
import { escapeHtml } from "../lib/text";
import { brandCss, svg } from "./brand-assets";

const skillSchema = z.object({
  name: z.string().min(1).max(28),
  repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  role: z.string().min(1).max(20),
  stars: z.number().int().nonnegative(),
  what: z.string().min(10).max(110),
});

export const skillsCarouselSchema = z.object({
  slug: z.string(),
  stars_at: z.string(),
  cover: z.object({ kicker: z.string(), title: z.string(), subtitle: z.string() }),
  intro: z.object({ title: z.string(), points: z.array(z.string()).min(1).max(4), warning: z.string() }).optional(),
  teams: z
    .array(
      z.object({
        name: z.string(),
        area: z.enum(Object.keys(AREAS) as [keyof typeof AREAS, ...(keyof typeof AREAS)[]]),
        tagline: z.string().max(70),
        skills: z.array(skillSchema).length(6),
      }),
    )
    .min(1)
    .max(5),
  final: z.object({ title: z.string(), points: z.array(z.string()).min(1).max(3) }),
  caption: z.string().max(2200).optional(),
  /** Repositórios que ainda merecem um post só deles: não contam como já postados. */
  spotlight: z.array(z.string()).optional(),
});

export type SkillsCarousel = z.infer<typeof skillsCarouselSchema>;

/** "[y:texto]" e "[p:texto]" viram grifo amarelo e rosa (o resto é escapado). */
export function marks(text: string): string {
  return escapeHtml(text).replace(/\[(y|p):([^\]]+)\]/g, (_, c: string, t: string) => `<span class="hl hl-${c}">${t}</span>`);
}

/** 132400 → "132,4 mil"; 9973 → "9.973". */
export function formatStars(n: number): string {
  if (n >= 10_000) return `${(n / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil`;
  return n.toLocaleString("pt-BR");
}

const ICON_COLORS = ["var(--yellow)", "var(--pink)", "var(--orange)", "var(--ink)"];

const CSS = `
body { background: #fff; }
.page { position: relative; height: 100%; padding: 64px 64px 56px; display: flex; flex-direction: column; }
.top { display: flex; align-items: center; justify-content: space-between; }
.top .logo svg { height: 54px; width: auto; display: block; }
.top .count { font-size: 22px; color: #5a5a5a; }
.deco { position: absolute; z-index: 0; pointer-events: none; }
.deco svg { width: 100%; height: 100%; display: block; }
.kicker { font-size: 22px; color: #5a5a5a; margin-top: 44px; }
h1 { font-size: 84px; margin-top: 14px; position: relative; z-index: 1; }
.tagline { font-size: 31px; font-weight: 700; margin-top: 22px; max-width: 760px; line-height: 1.15; position: relative; z-index: 1; }
.grid { margin-top: 40px; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 22px; position: relative; z-index: 1; }
.card { min-width: 0; background: #fff; border: 3px solid var(--ink); border-radius: 22px; padding: 22px 22px 20px; height: 252px; display: flex; flex-direction: column; box-shadow: 6px 6px 0 var(--ink); }
.card .head { display: flex; gap: 16px; align-items: center; }
.icon { width: 58px; height: 58px; border-radius: 14px; flex: none; display: grid; place-items: center; font-weight: 900; font-stretch: 75%; font-size: 34px; border: 3px solid var(--ink); }
.icon.dark { color: #fff; }
.name { font-size: 30px; font-weight: 850; font-stretch: 85%; line-height: 1.02; }
.meta { display: flex; align-items: center; justify-content: space-between; margin-top: 8px; }
.role { font-size: 20px; background: var(--yellow); padding: 4px 8px; border-radius: 6px; font-weight: 700; }
.stars { font-size: 20px; font-weight: 800; white-space: nowrap; }
.stars b { color: var(--orange); }
.what { font-size: 22px; line-height: 1.22; margin-top: 10px; flex: 1; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.repo { font-size: 20px; color: #5a5a5a; text-transform: none; letter-spacing: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bottom { margin-top: auto; display: flex; align-items: center; gap: 18px; font-size: 20px; position: relative; z-index: 1; }
.battery { display: flex; gap: 6px; border: 3px solid var(--ink); border-radius: 8px; padding: 4px; }
.battery i { width: 26px; height: 22px; border-radius: 3px; background: #ddd8cc; display: block; }
.battery i.on:nth-child(4n+1) { background: var(--yellow); } .battery i.on:nth-child(4n+2) { background: var(--pink); }
.battery i.on:nth-child(4n+3) { background: var(--orange); } .battery i.on:nth-child(4n+4) { background: var(--ink); }
.bottom .note { color: #5a5a5a; flex: 1; }
.next { width: 64px; height: 64px; border-radius: 50%; background: var(--ink); color: #fff; display: grid; place-items: center; font-size: 34px; font-weight: 900; }
/* capa */
.cover h1 { font-size: 148px; line-height: 1.08; margin-top: 50px; max-width: 900px; }
.cover .sub { font-size: 38px; font-weight: 700; line-height: 1.15; margin-top: 34px; max-width: 760px; }
.chips { display: flex; flex-wrap: nowrap; gap: 12px; margin-top: 36px; }
.chip { border: 3px solid var(--ink); border-radius: 999px; padding: 10px 22px; font-size: 22px; background: #fff; font-weight: 700; }
/* intro e final */
.text h1 { font-size: 112px; margin-top: 110px; max-width: 800px; }
.points { margin-top: 56px; display: flex; flex-direction: column; gap: 26px; position: relative; z-index: 1; }
.points li { list-style: none; font-size: 44px; font-weight: 600; line-height: 1.2; padding-left: 58px; position: relative; max-width: 900px; }
.points li::before { content: ""; position: absolute; left: 0; top: 10px; width: 34px; height: 26px; background: var(--pink); transform: skewX(-18deg); border: 3px solid var(--ink); }
.warn { margin-top: 56px; font-size: 26px; font-weight: 700; border: 3px solid var(--ink); border-radius: 18px; padding: 20px 26px; background: var(--yellow); max-width: 900px; position: relative; z-index: 1; }
.site { text-transform: none; margin-top: 28px; font-size: 34px; letter-spacing: 0.04em; position: relative; z-index: 1; }
.follow { margin-top: 80px; font-size: 72px; font-weight: 900; font-stretch: 80%; position: relative; z-index: 1; }
`;

function page(body: string, cls: string, index: number, total: number): string {
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><style>${brandCss()}${CSS}</style></head>
<body class="${cls}"><div class="page">
<div class="top"><div class="logo">${svg("logotipo")}</div><span class="mono count">${String(index).padStart(2, "0")}/${String(total).padStart(2, "0")}</span></div>
${body}</div></body></html>`;
}

function deco(size: number, right: number, top: number, rotate = 0, opacity = 1): string {
  return `<div class="deco" style="width:${size}px;height:${size}px;right:${right}px;top:${top}px;transform:rotate(${rotate}deg);opacity:${opacity}">${svg("simbolo")}</div>`;
}

function battery(on: number, of: number): string {
  return `<div class="battery">${Array.from({ length: of }, (_, i) => `<i${i < on ? ' class="on"' : ""}></i>`).join("")}</div>`;
}

function card(s: SkillsCarousel["teams"][number]["skills"][number], i: number): string {
  const color = ICON_COLORS[i % ICON_COLORS.length];
  return `<div class="card">
  <div class="head"><div class="icon${color === "var(--ink)" ? " dark" : ""}" style="background:${color}">${escapeHtml(s.name.charAt(0).toUpperCase())}</div>
  <div class="name">${escapeHtml(s.name)}</div></div>
  <div class="meta"><span class="mono role">${escapeHtml(s.role)}</span><span class="stars"><b>★</b> ${formatStars(s.stars)}</span></div>
  <p class="what">${escapeHtml(s.what)}</p>
  <div class="mono repo">${escapeHtml(s.repo)}</div>
</div>`;
}

/** Monta o HTML de cada slide do carrossel. */
export function buildSkillsCarouselHtml(c: SkillsCarousel): string[] {
  const teams = c.teams.length;
  const total = teams + (c.intro ? 3 : 2);
  const date = c.stars_at.split("-").reverse().join("/");
  const starNote = `★ = estrelas no GitHub em ${date}`;
  const pages: string[] = [];
  let n = 1;

  pages.push(page(`${deco(260, -40, 980, 8)}
<div class="mono kicker">${escapeHtml(c.cover.kicker)}</div>
<h1 class="display">${marks(c.cover.title)}</h1>
<p class="sub">${escapeHtml(c.cover.subtitle)}</p>
<div class="chips">${c.teams.map((t) => `<span class="chip">${escapeHtml(t.name.replace(/^Time de /, ""))}</span>`).join("")}</div>
<div class="bottom">${battery(0, teams)}<span class="mono note">carregando seu time</span><span class="next">→</span></div>`, "cover", n++, total));

  if (c.intro) {
    pages.push(page(`
<h1 class="display">${marks(c.intro.title)}</h1>
<ul class="points">${c.intro.points.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>
<div class="warn">${escapeHtml(c.intro.warning)}</div>
<div class="bottom">${battery(0, teams)}<span class="mono note">bora pro primeiro time</span><span class="next">→</span></div>`, "text", n++, total));
  }

  c.teams.forEach((t, i) => {
    pages.push(page(`${deco(150, 70, 140, (i % 2 ? -1 : 1) * 12)}
<div class="mono kicker">Time ${i + 1} de ${teams} · 6 skills · ${escapeHtml(AREAS[t.area])}</div>
<h1 class="display"><span class="hl ${i % 2 ? "hl-p" : "hl-y"}">${escapeHtml(t.name)}</span></h1>
<p class="tagline">${escapeHtml(t.tagline)}</p>
<div class="grid">${t.skills.map(card).join("")}</div>
<div class="bottom">${battery(i + 1, teams)}<span class="mono note">${Math.round(((i + 1) / teams) * 100)}% carregado<br>${starNote}</span><span class="next">→</span></div>`, "team", n++, total));
  });

  pages.push(page(`${deco(460, -150, 760, 14)}
<h1 class="display">${marks(c.final.title)}</h1>
<ul class="points">${c.final.points.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>
<div class="follow">Siga <span class="hl hl-p">@cruznews.ai</span></div>
<div class="mono site">cruznews.com.br</div>
<div class="bottom">${battery(teams, teams)}<span class="mono note">skill de terceiro: confira o código antes de instalar</span></div>`, "text", n++, total));

  return pages;
}
