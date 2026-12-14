import { getDb } from "./db";

// 固定窗口限流，状态存 SQLite，公开站点与管理实例共享
export interface RateLimitResult {
  allowed: boolean;
  retryAfter: number;
}

function ensureTable() {
  const db = getDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS rate_limits (
      key TEXT PRIMARY KEY,
      count INTEGER NOT NULL,
      reset_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_rate_limits_reset ON rate_limits(reset_at);
  `);
  return db;
}

export function consumeRateLimit(key: string, limit: number, windowSeconds: number): RateLimitResult {
  const db = ensureTable();
  const now = Math.floor(Date.now() / 1000);

  // 偶尔清理过期记录
  if (Math.random() < 0.01) {
    db.prepare("DELETE FROM rate_limits WHERE reset_at < ?").run(now);
  }

  const row = db.prepare("SELECT count, reset_at FROM rate_limits WHERE key = ?").get(key) as
    | { count: number; reset_at: number }
    | undefined;

  if (!row || row.reset_at <= now) {
    db.prepare(
      "INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = excluded.reset_at"
    ).run(key, now + windowSeconds);
    return { allowed: true, retryAfter: 0 };
  }

  if (row.count >= limit) {
    return { allowed: false, retryAfter: Math.max(1, row.reset_at - now) };
  }

  db.prepare("UPDATE rate_limits SET count = count + 1 WHERE key = ?").run(key);
  return { allowed: true, retryAfter: 0 };
}

export function resetRateLimit(key: string) {
  try {
    const db = ensureTable();
    db.prepare("DELETE FROM rate_limits WHERE key = ?").run(key);
  } catch {
    // ignore
  }
}

export function getClientIp(req: Request): string {
  const h = req.headers;
  const cf = h.get("cf-connecting-ip");
  if (cf) return cf.trim();
  const xff = h.get("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return h.get("x-real-ip")?.trim() || "unknown";
}

export function tooManyRequests(retryAfter: number) {
  return { error: `请求过于频繁，请 ${Math.ceil(retryAfter / 60)} 分钟后再试`, retryAfter };
}
