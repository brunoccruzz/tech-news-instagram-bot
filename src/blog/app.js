// Modo escuro, busca, filtros, compartilhar e entrada dos blocos ao rolar. Sem JavaScript o site continua inteiro: a lista mostra todas as notícias.
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

brokenPhotos();
themeToggle();
const search = searchBox();
reveal();

/** Foto de fora que não carregou: na matéria some, no card vira o símbolo da marca. */
function brokenPhotos() {
  const icon = document.querySelector('link[rel="icon"]')?.href;
  const swap = (img) => {
    const media = img.closest(".media");
    const figure = img.closest("figure");
    if (figure) return figure.remove();
    if (!icon || media.classList.contains("empty-media")) return;
    media.classList.add("empty-media");
    img.removeAttribute("srcset");
    img.src = icon;
  };
  for (const img of document.querySelectorAll(".media img")) {
    if (img.complete && img.currentSrc && img.naturalWidth === 0) swap(img);
    else img.addEventListener("error", () => swap(img), { once: true });
  }
}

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
    if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(swap);
    else swap();
  });
  const sync = () => { dark = apply(saved()); };
  system.addEventListener("change", sync);
  addEventListener("storage", sync); // outra aba trocou
  addEventListener("pageshow", (e) => e.persisted && sync()); // voltou pelo histórico
}

/** A busca fica recolhida na lupa e abre no lugar dela. */
function searchBox() {
  const header = document.querySelector(".site-header");
  const icon = document.querySelector("[data-search]");
  const input = document.querySelector("#busca");
  icon.setAttribute("role", "button");
  const open = () => {
    header.classList.add("searching");
    input.focus();
  };
  const close = () => {
    header.classList.remove("searching");
    icon.focus({ preventScroll: true });
  };
  icon.addEventListener("click", (e) => {
    e.preventDefault();
    open();
  });
  icon.addEventListener("keydown", (e) => {
    if (e.key !== " ") return;
    e.preventDefault();
    open();
  });
  document.querySelector("[data-search-close]").addEventListener("click", () => {
    if (input.value) {
      input.value = "";
      input.dispatchEvent(new Event("input")); // na lista, tira a busca do resultado
    }
    close();
  });
  input.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    close();
  });
  return { open };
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

installGuide();

/** Guia de instalação: o endereço guarda o app escolhido (#claude-code), pra poder mandar o link certo. */
function installGuide() {
  const apps = [...document.querySelectorAll('.apps input')];
  if (!apps.length) return;
  const pick = () => {
    const app = apps.find((i) => `#${i.value}` === location.hash);
    if (!app) return;
    app.checked = true;
    document.querySelector("#passo-3").scrollIntoView();
  };
  for (const i of apps) i.addEventListener("change", () => history.replaceState(null, "", `#${i.value}`));
  addEventListener("hashchange", pick);
  pick();
}

const finder = document.querySelector("[data-finder]");
if (finder) startFinder();

/** Busca e filtros das listas de notícias e de skills. Os grupos de filtro vêm da gaveta que está na página. */
function startFinder() {
  const { main, one, many } = finder.dataset; // main: o filtro que também fica na linha de temas
  const count = (n) => (n === 1 ? `1 ${one}` : `${n.toLocaleString("pt-BR")} ${many}`);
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
  const orderButtons = [...document.querySelectorAll("[data-order]")];
  const radios = [...drawer.querySelectorAll("input[type=radio]")];
  const pageSize = Number(finder.dataset.page);
  // A página já vem na ordem padrão: "rank" guarda essa posição
  const items = [...list.querySelectorAll("[data-item]")].map((el, rank) => ({
    el,
    rank,
    text: plain(el.textContent),
    group: el.dataset.group,
    date: Number(el.dataset.date),
    sources: Number(el.dataset.sources),
    stars: Number(el.dataset.stars),
    installs: Number(el.dataset.installs),
    measured: "measured" in el.dataset,
    tools: (el.dataset.tools ?? "").split(" "),
  }));
  const names = [...new Set(radios.map((r) => r.name))];
  // Só os da gaveta: o tema e a ordem já aparecem marcados na página
  const filters = names.filter((name) => name !== "ordem" && name !== main);
  const orders = {
    "": () => 0,
    sites: (a, b) => b.sources - a.sources,
    novas: (a, b) => b.date - a.date,
    estrelas: (a, b) => b.stars - a.stars,
    instaladas: (a, b) => b.installs - a.installs,
  };
  const allowed = (name) => radios.filter((r) => r.name === name).map((r) => r.value);
  const labelOf = (name, value) => radios.find((r) => r.name === name && r.value === value).nextElementSibling.textContent;

  const empty = Object.fromEntries(["q", ...names].map((name) => [name, ""]));
  let state = { ...empty };
  let limit = pageSize;
  let drawerPushed = false;
  let shownOrder = "";

  const matches = (s) => {
    const words = plain(s.q).split(/\s+/).filter(Boolean);
    const since = s.periodo ? Date.now() - Number(s.periodo) * 86_400_000 : 0;
    const [min, max] = (s.estrelas || "0-").split("-");
    return items.filter(
      (i) =>
        (!s[main] || i.group === s[main]) &&
        i.date >= since &&
        (!s.medicao || i.measured) &&
        (!s.funciona || i.tools.includes(s.funciona)) &&
        (!s.estrelas || (i.stars >= Number(min) && i.stars <= Number(max || Infinity))) &&
        words.every((w) => i.text.includes(w)),
    );
  };

  /** O risco amarelo desliza da opção antiga pra nova. */
  const slide = (from, to) => {
    if (!from || !to || from === to || !matchMedia("(prefers-reduced-motion: no-preference)").matches) return;
    const dx = from.offsetLeft - to.offsetLeft;
    to.animate(
      [{ left: `${dx}px`, right: `${to.offsetWidth - from.offsetWidth - dx}px` }, { left: 0, right: 0 }],
      { duration: 240, easing: "cubic-bezier(.05, .7, .1, 1)", pseudoElement: "::before" },
    );
  };

  const render = () => {
    if (state.ordem !== shownOrder) {
      items.sort((a, b) => orders[state.ordem](a, b) || a.rank - b.rank);
      list.append(...items.map((i) => i.el));
      shownOrder = state.ordem;
    }
    const found = matches(state);
    const visible = new Set(found.slice(0, limit));
    for (const i of items) i.el.hidden = !visible.has(i);

    if (document.activeElement !== input) input.value = state.q;
    for (const r of radios) r.checked = r.value === state[r.name];
    const oldLink = navLinks.find((a) => a.hasAttribute("aria-current"));
    const oldOrder = orderButtons.find((b) => b.getAttribute("aria-pressed") === "true");
    for (const b of orderButtons) b.setAttribute("aria-pressed", b.dataset.order === state.ordem);
    slide(oldOrder, orderButtons.find((b) => b.dataset.order === state.ordem));
    for (const a of navLinks) {
      if (a.dataset.topic !== state[main]) {
        a.removeAttribute("aria-current");
        continue;
      }
      a.setAttribute("aria-current", "page");
      slide(oldLink, a);
      // No celular a barra rola de lado: traz a opção marcada pra vista
      const bar = a.parentElement;
      bar.scrollLeft = a.offsetLeft - (bar.clientWidth - a.offsetWidth) / 2;
    }

    const active = filters.filter((name) => state[name]);
    const badge = $("[data-badge]");
    badge.hidden = active.length === 0;
    badge.textContent = active.length;
    openButton.setAttribute("aria-label", active.length ? `Filtros, ${active.length} ${active.length === 1 ? "ativo" : "ativos"}` : "Filtros");

    const chips = active.map((name) => chip(labelOf(name, state[name]), { [name]: "" }));
    if (state.q.trim()) chips.unshift(chip(`“${state.q.trim()}”`, { q: "" }));
    if (chips.length) chips.push(clearLink());
    $("[data-active]").replaceChildren(...chips);

    title.textContent = state[main] ? `${title.dataset.title}${labelOf(main, state[main])}` : fullTitle;
    $("[data-status]").textContent = count(found.length);
    $("[data-apply]").textContent = found.length ? `Ver ${count(found.length)}` : `Nenhuma ${one}`;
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
    update(empty);
    openButton.focus();
  };
  $("[data-clear-drawer]").addEventListener("click", () => {
    update(Object.fromEntries(filters.map((name) => [name, ""])), { replace: drawerPushed });
    drawerPushed = true;
  });
  for (const b of orderButtons) b.addEventListener("click", () => update({ ordem: b.dataset.order }));
  const load = () => {
    const q = new URLSearchParams(location.search);
    state = { ...empty, q: q.get("q") ?? "" };
    for (const name of names) {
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
      update({ [main]: a.dataset.topic });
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
    // No computador o painel abre logo abaixo do botão
    const box = openButton.getBoundingClientRect();
    drawer.style.setProperty("--top", `${box.bottom + 8}px`);
    drawer.style.setProperty("--end", `${box.right}px`);
    drawer.showModal();
    drawer.querySelector("fieldset:not([hidden]) input:checked").focus();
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
    if (location.hash === "#busca") {
      history.replaceState(null, "", location.pathname + location.search);
      search.open();
    }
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
