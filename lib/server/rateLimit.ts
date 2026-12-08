import 'server-only';

/**
 * Per-IP token bucket, per server instance. Fluid compute reuses instances, so
 * this damps bursts from one client; it is not a global quota. A sweep of
 * twenty fragments polls status a lot, so the budget is generous.
 */
type Bucket = { tokens: number; at: number };
const buckets = new Map<string, Bucket>();

export function rateLimit(key: string, perMinute: number): boolean {
  const now = Date.now() / 1000;
  const refill = perMinute / 60;
  if (buckets.size > 5_000) {
    for (const [k, b] of buckets) if (now - b.at > 120) buckets.delete(k);
  }
  const b = buckets.get(key) ?? { tokens: perMinute, at: now };
  const tokens = Math.min(perMinute, b.tokens + (now - b.at) * refill);
  if (tokens < 1) {
    buckets.set(key, { tokens, at: now });
    return false;
  }
  buckets.set(key, { tokens: tokens - 1, at: now });
  return true;
}

export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'local';
}
