// Phase 1 in-memory limiter. PER-INSTANCE ONLY: on serverless (Vercel) each
// instance has its own counters, so this slows casual abuse but is not a real
// guarantee. Replaced by Redis counters (ARCHITECTURE.md §11) before Phase 8.
const hits = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.resetAt < now) {
    hits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

export function _resetRateLimits() {
  hits.clear();
}
