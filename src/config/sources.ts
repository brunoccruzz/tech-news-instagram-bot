export type Category = "ia" | "cyber" | "hardware" | "geral";
export type Country = "BR" | "INT";

export interface Source {
  name: string;
  url: string;
  country: Country;
  /** Editoria padrão; a curadoria pode reclassificar. */
  category: Category;
  enabled?: boolean;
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
  { name: "Google DeepMind", url: "https://deepmind.google/blog/rss.xml", country: "INT", category: "ia" },
  // Anthropic não tem RSS oficial: feed gerado pela comunidade a partir de anthropic.com/news
  { name: "Anthropic", url: "https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_anthropic_news.xml", country: "INT", category: "ia" },
  { name: "Google Gemini", url: "https://blog.google/products/gemini/rss/", country: "INT", category: "ia" },
  { name: "Mistral AI", url: "https://mistral.ai/rss.xml", country: "INT", category: "ia" },
  { name: "Microsoft AI", url: "https://www.microsoft.com/en-us/ai/blog/feed/", country: "INT", category: "ia" },
  { name: "OpenAI", url: "https://openai.com/news/rss.xml", country: "INT", category: "ia" },
  { name: "Google AI", url: "https://blog.google/technology/ai/rss/", country: "INT", category: "ia" },
  { name: "NVIDIA", url: "https://blogs.nvidia.com/feed/", country: "INT", category: "hardware" },

  // Mundo: cyber
  { name: "BleepingComputer", url: "https://www.bleepingcomputer.com/feed/", country: "INT", category: "cyber" },
  { name: "The Hacker News", url: "https://feeds.feedburner.com/TheHackersNews", country: "INT", category: "cyber" },
  { name: "CISA", url: "https://www.cisa.gov/cybersecurity-advisories/all.xml", country: "INT", category: "cyber" },
];

export const CATEGORY_LABEL: Record<Category, string> = {
  ia: "IA e modelos",
  cyber: "Cybersecurity",
  hardware: "Hardware e big techs",
  geral: "Tech geral",
};
