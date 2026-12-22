// Melhorias opcionais: sem JavaScript o site continua inteiro, só sem busca ao vivo e sem o botão de compartilhar.
const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const finder = document.querySelector("[data-finder]");
if (finder) {
  const input = finder.querySelector("input");
  const chips = [...finder.querySelectorAll("[data-topic]")];
  const status = document.querySelector("[data-status]");
  const none = document.querySelector("[data-none]");
  const items = [...document.querySelectorAll("[data-item]")].map((el) => ({
    el,
    text: plain(el.textContent + " " + el.dataset.item),
    topics: el.dataset.topics.split("|"),
  }));
  const groups = [...document.querySelectorAll("[data-group]")];
  let topic = "";

  const apply = (save) => {
    const words = plain(input.value).split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const item of items) {
      const ok = (!topic || item.topics.includes(topic)) && words.every((w) => item.text.includes(w));
      item.el.hidden = !ok;
      if (ok) shown++;
    }
    for (const g of groups) g.hidden = !g.querySelector("[data-item]:not([hidden])");
    for (const c of chips) c.setAttribute("aria-pressed", String(c.dataset.topic === topic));
    none.hidden = shown > 0;
    status.textContent = shown === 1 ? "1 notícia" : `${shown} notícias`;
    if (save) {
      const q = new URLSearchParams();
      if (input.value.trim()) q.set("q", input.value.trim());
      if (topic) q.set("tema", topic);
      history.replaceState(null, "", q.size ? `?${q}` : location.pathname);
    }
  };
  const load = () => {
    const q = new URLSearchParams(location.search);
    input.value = q.get("q") ?? "";
    topic = chips.some((c) => c.dataset.topic === q.get("tema")) ? q.get("tema") : "";
    apply(false);
  };

  finder.hidden = false;
  finder.addEventListener("submit", (e) => { e.preventDefault(); input.blur(); });
  input.addEventListener("input", () => apply(true));
  for (const c of chips) {
    c.addEventListener("click", () => {
      topic = topic === c.dataset.topic ? "" : c.dataset.topic;
      apply(true);
    });
  }
  document.querySelector("[data-clear]").addEventListener("click", () => {
    input.value = "";
    topic = "";
    apply(true);
    input.focus();
  });
  load();
  if (location.hash === "#busca") input.focus();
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
