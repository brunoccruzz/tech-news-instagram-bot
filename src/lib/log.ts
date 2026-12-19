type Level = "info" | "warn" | "error";

function write(level: Level, scope: string, msg: string, extra?: unknown): void {
  const line = `[${new Date().toISOString()}] ${level.toUpperCase()} [${scope}] ${msg}`;
  const out = level === "error" ? console.error : level === "warn" ? console.warn : console.log;
  extra === undefined ? out(line) : out(line, extra);
}

export function logger(scope: string) {
  return {
    info: (msg: string, extra?: unknown) => write("info", scope, msg, extra),
    warn: (msg: string, extra?: unknown) => write("warn", scope, msg, extra),
    error: (msg: string, extra?: unknown) => write("error", scope, msg, extra),
  };
}
