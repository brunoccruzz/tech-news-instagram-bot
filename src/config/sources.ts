export type Category = "ia" | "cyber" | "hardware" | "geral";
export type Country = "BR" | "INT";

export interface Source {
  name: string;
  url: string;
  country: Country;
  /** Editoria padrão; a curadoria pode reclassificar. */
  category: Category;
  enabled?: boolean;
  /** Fonte oficial da empresa (Anthropic, OpenAI): novidade dela vale mesmo sem repercussão. */
  official?: boolean;
  /** Prefixo no título, pra feeds cujo título sozinho não diz nada (ex: "v2.3.1"). */
  titlePrefix?: string;
}

// Validar com `npm run dev:collect` de vez em quando: feeds mudam de endereço.
export const SOURCES: Source[] = [
  // Brasil
  { name: "Tecnoblog", url: "https://tecnoblog.net/feed/", country: "BR", category: "geral" },
  { name: "Canaltech", url: "https://canaltech.com.br/rss/", country: "BR", category: "geral" },
  { name: "Olhar Digital", url: "https://olhardigital.com.br/feed/", country: "BR", category: "geral" },
  { name: "Olhar Digital IA", url: "https://olhardigital.com.br/editorias/inteligencia-artificial/feed/", country: "BR", category: "ia" },
  { name: "InfoMoney IA", url: "https://www.infomoney.com.br/tudo-sobre/inteligencia-artificial/feed/", country: "BR", category: "ia" },
  { name: "g1 Tecnologia", url: "https://g1.globo.com/rss/g1/tecnologia/", country: "BR", category: "geral" },
  // Portal de notícias gerais: a curadoria descarta o que não é tech
  { name: "Not Journal", url: "https://notjournal.com.br/feed/", country: "BR", category: "geral" },
  // Bloqueia acesso vindo do GitHub Actions (HTTP 403)
  { name: "CISO Advisor", url: "https://www.cisoadvisor.com.br/feed/", country: "BR", category: "cyber", enabled: false },
  // Feed sem itens em dez/2026
  { name: "TecMundo", url: "https://rss.tecmundo.com.br/feed", country: "BR", category: "geral", enabled: false },

  // Mundo: tech e IA
  { name: "The Verge", url: "https://www.theverge.com/rss/index.xml", country: "INT", category: "geral" },
  { name: "TechCrunch", url: "https://techcrunch.com/feed/", country: "INT", category: "geral" },
  { name: "Ars Technica", url: "https://feeds.arstechnica.com/arstechnica/index", country: "INT", category: "geral" },
  { name: "TechCrunch IA", url: "https://techcrunch.com/category/artificial-intelligence/feed/", country: "INT", category: "ia" },
  { name: "The Verge IA", url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml", country: "INT", category: "ia" },
  { name: "MIT Technology Review IA", url: "https://www.technologyreview.com/topic/artificial-intelligence/feed", country: "INT", category: "ia" },
  // Labs fora dos temas do perfil: desligados desde o foco em Claude/ChatGPT/skills
  { name: "Google DeepMind", url: "https://deepmind.google/blog/rss.xml", country: "INT", category: "ia", official: true },
  // Anthropic não tem RSS oficial: feed gerado pela comunidade a partir de anthropic.com/news
  { name: "Anthropic", url: "https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_anthropic_news.xml", country: "INT", category: "ia", official: true },
  // Blog e changelog do Claude (claude.com), também via feeds da comunidade
  { name: "Claude", url: "https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_claude.xml", country: "INT", category: "ia", official: true },
  { name: "Claude Changelog", url: "https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_claude_changelog.xml", country: "INT", category: "ia", official: true },
  // Versões do Claude Code (GitHub releases): a curadoria só aproveita as que trazem recurso novo
  { name: "Claude Code", url: "https://github.com/anthropics/claude-code/releases.atom", country: "INT", category: "ia", official: true, titlePrefix: "Claude Code " },
  { name: "Google Gemini", url: "https://blog.google/products/gemini/rss/", country: "INT", category: "ia", official: true },
  { name: "Mistral AI", url: "https://mistral.ai/rss.xml", country: "INT", category: "ia", enabled: false },
  { name: "Microsoft AI", url: "https://www.microsoft.com/en-us/ai/blog/feed/", country: "INT", category: "ia", enabled: false },
  { name: "OpenAI", url: "https://openai.com/news/rss.xml", country: "INT", category: "ia", official: true },
  { name: "Google AI", url: "https://blog.google/technology/ai/rss/", country: "INT", category: "ia", official: true },
  // NotebookLM e outros experimentos do Google saem aqui
  { name: "Google Labs", url: "https://blog.google/technology/google-labs/rss/", country: "INT", category: "ia", official: true },
  { name: "GitHub Copilot", url: "https://github.blog/ai-and-ml/github-copilot/feed/", country: "INT", category: "ia", official: true },
  { name: "Cursor", url: "https://cursor.com/changelog/rss.xml", country: "INT", category: "ia", official: true, titlePrefix: "Cursor " },
  { name: "Codex", url: "https://github.com/openai/codex/releases.atom", country: "INT", category: "ia", official: true, titlePrefix: "Codex " },
  { name: "9to5Google Gemini", url: "https://9to5google.com/guides/gemini/feed/", country: "INT", category: "ia" },
  { name: "NVIDIA", url: "https://blogs.nvidia.com/feed/", country: "INT", category: "hardware", enabled: false },

  // Mundo: cyber (desligado: o foco agora é Claude, Claude Code, ChatGPT e skills)
  { name: "BleepingComputer", url: "https://www.bleepingcomputer.com/feed/", country: "INT", category: "cyber", enabled: false },
  { name: "The Hacker News", url: "https://feeds.feedburner.com/TheHackersNews", country: "INT", category: "cyber", enabled: false },
  { name: "CISA", url: "https://www.cisa.gov/cybersecurity-advisories/all.xml", country: "INT", category: "cyber", enabled: false },
];

export const CATEGORY_LABEL: Record<Category, string> = {
  ia: "IA e modelos",
  cyber: "Cybersecurity",
  hardware: "Hardware e big techs",
  geral: "Tech geral",
};
