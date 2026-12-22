// Modo escuro, busca, filtros, compartilhar e entrada dos blocos ao rolar. Sem JavaScript o site continua inteiro: a lista mostra todas as notícias.
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const count = (n) => (n === 1 ? "1 notícia" : `${n} notícias`);

// O navegador cancela a transição quando a pessoa troca de página rápido. Não é erro.
const quiet = (t) => [t?.ready, t?.finished].forEach((p) => p?.catch(() => {}));
for (const name of ["pageswap", "pagereveal"]) addEventListener(name, (e) => quiet(e.viewTransition));

themeToggle();
compactHeader();
reveal();

/** Sol e lua: começa no tema do aparelho e guarda a escolha da pessoa. */
function themeToggle() {
  const root = document.documentElement;
  const button = document.querySelector("[data-theme-toggle]");
  const system = matchMedia("(prefers-color-scheme: dark)");
  const saved = () => {
    try {
      const t = localStorage.getItem("tema");
      return t === "dark" || t === "light" ? t : null;
    } catch {
      return null; // navegador bloqueou o armazenamento: segue o aparelho
    }
  };
  const apply = (choice) => {
    if (choice) root.dataset.theme = choice;
    else delete root.dataset.theme;
    const dark = choice ? choice === "dark" : system.matches;
    button.setAttribute("aria-label", dark ? "Usar modo claro" : "Usar modo escuro");
    // Barra do navegador no celular
    const paper = getComputedStyle(root).getPropertyValue("--paper").trim();
    for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.content = paper;
    return dark;
  };
  let dark = apply(saved());
  button.hidden = false;
  button.addEventListener("click", () => {
    const next = dark ? "light" : "dark";
    try {
      localStorage.setItem("tema", next);
    } catch { /* vale só nesta página */ }
    const swap = () => { dark = apply(next); };
    if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) quiet(document.startViewTransition(swap));
    else swap();
  });
  const sync = () => { dark = apply(saved()); };
  system.addEventListener("change", sync);
  addEventListener("storage", sync); // outra aba trocou
  addEventListener("pageshow", (e) => e.persisted && sync()); // voltou pelo histórico
}

/** Cabeçalho menor depois que a página rola um pouco. A folga entre 40 e 120 evita ficar trocando. */
function compactHeader() {
  const header = document.querySelector(".site-header");
  const check = () => {
    if (scrollY > 120) header.classList.add("compact");
    else if (scrollY < 40) header.classList.remove("compact");
  };
  addEventListener("scroll", check, { passive: true });
  check();
}

/** Segura a animação do que está abaixo da tela e solta quando aparece. */
function reveal() {
  const below = [...document.querySelectorAll("[data-reveal]")].filter((el) => el.getBoundingClientRect().top > innerHeight);
  const watcher = new IntersectionObserver(
    (entries) => {
      const visible = entries.filter((e) => e.isIntersecting);
      visible.forEach(({ target }, i) => {
        target.style.setProperty("--d", Math.min(i, 5));
        target.classList.remove("wait");
        watcher.unobserve(target);
      });
    },
    { rootMargin: "0px 0px -8%" },
  );
  for (const el of below) {
    el.classList.add("wait");
    watcher.observe(el);
  }
}

const finder = document.querySelector("[data-finder]");
if (finder) startFinder();

function startFinder() {
  const $ = (sel) => document.querySelector(sel);
  const input = $("#busca");
  const drawer = $("#filtros");
  const openButton = $("[data-open]");
  const title = $("[data-title]");
  const fullTitle = title.textContent;
  // Nas outras páginas é um link pra cá; aqui abre a gaveta
  openButton.setAttribute("role", "button");
  openButton.setAttribute("aria-haspopup", "dialog");
  const list = $("[data-results]");
  const navLinks = [...document.querySelectorAll(".topic-nav [data-topic]")];
  const radios = [...drawer.querySelectorAll("input[type=radio]")];
  const pageSize = Number(finder.dataset.page);
  const items = [...list.querySelectorAll("[data-item]")].map((el) => ({
    el,
    text: plain(el.textContent),
    topic: el.dataset.topic,
    date: Number(el.dataset.date),
    sources: Number(el.dataset.sources),
  }));
  const allowed = (name) => radios.filter((r) => r.name === name).map((r) => r.value);
  const labelOf = (name, value) => radios.find((r) => r.name === name && r.value === value).nextElementSibling.textContent;

  const empty = { q: "", tema: "", periodo: "", ordem: "" };
  let state = { ...empty };
  let limit = pageSize;
  let drawerPushed = false;

  const matches = (s) => {
    const words = plain(s.q).split(/\s+/).filter(Boolean);
    const since = s.periodo ? Date.now() - Number(s.periodo) * 86_400_000 : 0;
    return items.filter(
      (i) => (!s.tema || i.topic === s.tema) && i.date >= since && words.every((w) => i.text.includes(w)),
    );
  };

  const render = () => {
    const found = matches(state).sort((a, b) => (state.ordem === "sites" ? b.sources - a.sources : 0) || b.date - a.date);
    for (const i of items) i.el.hidden = true;
    found.forEach((i, n) => {
      i.el.hidden = n >= limit;
      list.append(i.el);
    });

    if (document.activeElement !== input) input.value = state.q;
    for (const r of radios) r.checked = r.value === state[r.name];
    for (const r of radios.filter((x) => x.name === "tema")) {
      r.parentElement.querySelector("[data-n]").textContent = matches({ ...state, tema: r.value }).length;
    }
    for (const a of navLinks) {
      if (a.dataset.topic === state.tema) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }

    const active = ["tema", "periodo"].filter((name) => state[name]);
    const badge = $("[data-badge]");
    badge.hidden = active.length === 0;
    badge.textContent = active.length;
    openButton.setAttribute("aria-label", active.length ? `Filtros, ${active.length} ${active.length === 1 ? "ativo" : "ativos"}` : "Filtros");

    const chips = active.map((name) => chip(labelOf(name, state[name]), { [name]: "" }));
    if (state.q.trim()) chips.unshift(chip(`“${state.q.trim()}”`, { q: "" }));
    if (chips.length) chips.push(clearLink());
    $("[data-active]").replaceChildren(...chips);

    title.textContent = state.tema ? labelOf("tema", state.tema) : fullTitle;
    $("[data-status]").textContent = count(found.length);
    $("[data-apply]").textContent = found.length ? `Ver ${count(found.length)}` : "Nenhuma notícia";
    $("[data-none]").hidden = found.length > 0;
    $("[data-more]").hidden = found.length <= limit;
  };

  const chip = (label, patch) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.textContent = label;
    b.setAttribute("aria-label", `Tirar filtro ${label}`);
    b.addEventListener("click", () => {
      update(patch);
      // O botão some ao ser usado: o foco vai pra um lugar que continua existindo
      openButton.focus();
    });
    return b;
  };
  const clearLink = () => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "link";
    b.textContent = "Limpar tudo";
    b.addEventListener("click", clear);
    return b;
  };

  const url = () => {
    const q = new URLSearchParams(Object.entries({ ...state, q: state.q.trim() }).filter(([, v]) => v));
    return `${location.pathname}${q.size ? `?${q}` : ""}`;
  };
  /** Cada escolha vira um passo no histórico. Digitação e ajustes na mesma abertura da gaveta contam como um só. */
  const update = (patch, { replace = false } = {}) => {
    state = { ...state, ...patch };
    limit = pageSize;
    if (!("q" in patch) && matchMedia("(prefers-reduced-motion: no-preference)").matches) {
      list.animate([{ opacity: 0.3 }, { opacity: 1 }], { duration: 220 });
    }
    if (url() !== location.pathname + location.search) history[replace ? "replaceState" : "pushState"](null, "", url());
    render();
    // Filtrou no meio da lista: volta pro começo do resultado
    const top = title.getBoundingClientRect().top + scrollY - 160;
    if (scrollY > top && scrollY > 160) scrollTo({ top: Math.max(0, top) });
  };
  const clear = () => {
    input.value = "";
    update(empty, { replace: drawer.open && drawerPushed });
    if (drawer.open) drawerPushed = true;
    else input.focus();
  };
  const load = () => {
    const q = new URLSearchParams(location.search);
    state = { ...empty, q: q.get("q") ?? "" };
    for (const name of ["tema", "periodo", "ordem"]) {
      const value = q.get(name) ?? "";
      if (allowed(name).includes(value)) state[name] = value;
    }
    limit = pageSize;
    input.value = state.q;
    render();
  };

  let typing = false;
  input.addEventListener("focus", () => (typing = false));
  input.addEventListener("input", () => {
    update({ q: input.value }, { replace: typing });
    typing = true;
  });
  input.form.addEventListener("submit", (e) => {
    e.preventDefault();
    input.blur();
  });
  for (const a of navLinks) {
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      update({ tema: a.dataset.topic });
    });
  }
  for (const b of document.querySelectorAll("[data-clear]")) b.addEventListener("click", clear);
  $("[data-more] button").addEventListener("click", () => {
    const next = [...list.children].find((el) => el.hidden);
    limit += pageSize;
    render();
    next?.querySelector("a").focus();
  });

  const open = () => {
    if (drawer.open) return;
    drawerPushed = false;
    drawer.showModal();
    drawer.querySelector("input:checked").focus();
  };
  openButton.addEventListener("click", (e) => {
    e.preventDefault();
    open();
  });
  openButton.addEventListener("keydown", (e) => {
    if (e.key !== " ") return;
    e.preventDefault();
    open();
  });
  for (const r of radios) {
    r.addEventListener("change", () => {
      update({ [r.name]: r.value }, { replace: drawerPushed });
      drawerPushed = true;
    });
  }
  $("[data-close]").addEventListener("click", () => drawer.close());
  drawer.addEventListener("click", (e) => {
    if (e.target === drawer) drawer.close(); // clique no fundo escuro
  });
  drawer.addEventListener("close", () => openButton.focus());
  drawer.addEventListener("keydown", (e) => {
    if (e.key !== "Tab") return;
    const first = $("[data-close]");
    const last = $("[data-apply]");
    const target = e.shiftKey && document.activeElement === first ? last : !e.shiftKey && document.activeElement === last ? first : null;
    if (!target) return;
    e.preventDefault();
    target.focus();
  });

  const followHash = () => {
    if (location.hash === "#busca") input.focus();
    if (location.hash === "#filtros") {
      history.replaceState(null, "", location.pathname + location.search);
      open();
    }
  };
  addEventListener("popstate", load);
  addEventListener("hashchange", followHash);
  finder.hidden = false;
  load();
  followHash();
}

const skills = document.querySelector("[data-skills]");
if (skills) startSkills();

/** Catálogo de skills: busca e ordem, também guardadas no endereço. */
function startSkills() {
  const input = document.querySelector("#busca");
  const status = document.querySelector("[data-status]");
  const none = document.querySelector("[data-none]");
  const orders = [...document.querySelectorAll("[data-order]")];
  const items = [...skills.children]; // a página já vem ordenada por "em alta"
  // Reordenar repetiria a animação de entrada
  for (const el of items) {
    el.removeAttribute("data-reveal");
    el.classList.remove("wait");
  }
  const texts = new Map(items.map((el) => [el, plain(el.textContent)]));
  let state;
  let shown = "";

  const render = () => {
    const words = plain(state.q).split(/\s+/).filter(Boolean);
    const sorted = state.ordem === "novas" ? [...items].sort((a, b) => b.dataset.date - a.dataset.date) : items;
    if (state.ordem !== shown) skills.append(...sorted);
    shown = state.ordem;
    for (const el of items) el.hidden = !words.every((w) => texts.get(el).includes(w));
    const n = items.filter((el) => !el.hidden).length;
    status.hidden = false;
    status.textContent = n === 1 ? "1 skill" : `${n} skills`;
    none.hidden = n > 0;
    for (const a of orders) {
      if (a.dataset.order === state.ordem) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    }
  };
  const load = () => {
    const q = new URLSearchParams(location.search);
    state = { q: q.get("q") ?? "", ordem: q.get("ordem") === "novas" ? "novas" : "" };
    input.value = state.q;
    render();
  };
  const update = (patch, replace = false) => {
    state = { ...state, ...patch };
    const q = new URLSearchParams(Object.entries({ ...state, q: state.q.trim() }).filter(([, v]) => v));
    const url = `${location.pathname}${q.size ? `?${q}` : ""}`;
    if (url !== location.pathname + location.search) history[replace ? "replaceState" : "pushState"](null, "", url);
    render();
    const top = status.getBoundingClientRect().top + scrollY - 160;
    if (scrollY > top && scrollY > 160) scrollTo({ top: Math.max(0, top) });
  };

  let typing = false;
  input.addEventListener("focus", () => (typing = false));
  input.addEventListener("input", () => {
    update({ q: input.value }, typing);
    typing = true;
  });
  input.form.addEventListener("submit", (e) => {
    e.preventDefault();
    input.blur();
  });
  for (const a of orders) {
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      update({ ordem: a.dataset.order });
    });
  }
  document.querySelector("[data-clear]").addEventListener("click", () => {
    input.value = "";
    update({ q: "" });
    input.focus();
  });
  addEventListener("popstate", load);
  load();
  if (location.hash === "#busca") input.focus();
}

for (const button of document.querySelectorAll("[data-copy]")) {
  button.hidden = false;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.previousElementSibling.textContent);
      button.textContent = "Copiado";
    } catch {
      button.textContent = "Não deu";
    }
    setTimeout(() => { button.textContent = "Copiar"; }, 2000);
  });
}

const share = document.querySelector("[data-share]");
if (share) {
  share.hidden = false;
  const label = share.textContent;
  share.addEventListener("click", async () => {
    const data = { title: share.dataset.share, url: location.href };
    try {
      if (navigator.share) return await navigator.share(data);
      await navigator.clipboard.writeText(data.url);
      share.textContent = "Link copiado";
    } catch (err) {
      if (err.name === "AbortError") return;
      share.textContent = "Não deu pra copiar";
    }
    setTimeout(() => { share.textContent = label; }, 2500);
  });
}
