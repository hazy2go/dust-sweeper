import 'server-only';

/**
 * The SODAX HTTP API, server side. The API key rides in `x-api-key` from here
 * and never reaches the browser: the browser talks to /api/sodax/*, which
 * forwards through this module.
 *
 *   swaps:  https://api.sodax.com/v1/swaps/*   (quote, approve, intents, submit-tx, ...)
 *   be:     https://api.sodax.com/v1/be/*       (oracle prices, partner summary, intents)
 */

const ROOT = process.env.SODAX_API_ROOT ?? 'https://api.sodax.com/v1';

export type Upstream = 'swaps' | 'be';

export async function sodaxFetch(
  upstream: Upstream,
  path: string,
  init: { method: 'GET' | 'POST'; body?: unknown; search?: string; revalidate?: number; timeoutMs?: number },
): Promise<{ status: number; body: unknown }> {
  const headers: Record<string, string> = { accept: 'application/json' };
  if (init.body !== undefined) headers['content-type'] = 'application/json';
  const key = process.env.SODAX_API_KEY;
  if (key) headers['x-api-key'] = key;

  const res = await fetch(`${ROOT}/${upstream}${path}${init.search ?? ''}`, {
    method: init.method,
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    // Registry reads are cacheable; quotes, builds and statuses never are.
    ...(init.revalidate ? { next: { revalidate: init.revalidate } } : { cache: 'no-store' as const }),
    signal: AbortSignal.timeout(init.timeoutMs ?? 30_000),
  });
  const text = await res.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    /* plain text */
  }
  return { status: res.status, body };
}

export async function sodaxGet<T>(upstream: Upstream, path: string, revalidate?: number): Promise<T> {
  const { status, body } = await sodaxFetch(upstream, path, { method: 'GET', revalidate });
  if (status < 200 || status >= 300) throw new Error(`SODAX ${upstream}${path} ${status}`);
  return body as T;
}
