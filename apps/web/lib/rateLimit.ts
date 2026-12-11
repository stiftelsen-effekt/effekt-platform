/**
 * A small fixed-window rate limiter kept in the function's memory. Best effort: each running
 * instance counts on its own and forgets on a cold start, so it stops one client hammering a
 * route (many requests reuse a warm instance), not a distributed attack. For that, use a Vercel
 * Firewall rule.
 */
export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  /** true when this request is allowed; counts it */
  return function allow(key: string, now: number = Date.now()): boolean {
    // Drop expired windows now and then, so the map can't grow without bound
    if (hits.size > 10_000) {
      hits.forEach((v, k) => {
        if (v.resetAt <= now) hits.delete(k);
      });
    }
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return true;
    }
    entry.count++;
    return entry.count <= limit;
  };
}

/** The client's IP as Vercel passes it on (the first x-forwarded-for entry otherwise) */
export function clientIp(headers: Record<string, string | string[] | undefined>): string {
  const first = (v: string | string[] | undefined) =>
    (Array.isArray(v) ? v[0] : v)?.split(",")[0].trim() || "";
  return first(headers["x-real-ip"]) || first(headers["x-forwarded-for"]) || "unknown";
}
