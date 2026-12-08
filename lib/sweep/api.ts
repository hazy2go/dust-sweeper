/** Browser client for the same-origin SODAX proxy (/api/sodax/*). No key here. */

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: unknown,
  ) {
    super(apiMessage(body) ?? `SODAX API error ${status}`);
    this.name = 'ApiError';
  }
}

function apiMessage(body: unknown): string | undefined {
  if (typeof body === 'string') return body.slice(0, 200) || undefined;
  if (!body || typeof body !== 'object') return undefined;
  const o = body as Record<string, unknown>;
  const m = o.message ?? o.error ?? (o.detail as Record<string, unknown> | undefined)?.message;
  if (Array.isArray(m)) return m.join('; ');
  return typeof m === 'string' ? m : undefined;
}

export async function api<T>(
  path: string,
  init?: { method?: 'GET' | 'POST'; body?: unknown; search?: Record<string, string>; signal?: AbortSignal },
): Promise<T> {
  const qs = init?.search ? `?${new URLSearchParams(init.search)}` : '';
  const res = await fetch(`/api/sodax/${path}${qs}`, {
    method: init?.method ?? 'GET',
    headers: init?.body !== undefined ? { 'content-type': 'application/json' } : undefined,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    signal: init?.signal,
  });
  const text = await res.text();
  let body: unknown = text;
  try {
    body = JSON.parse(text);
  } catch {
    /* text */
  }
  if (!res.ok) throw new ApiError(res.status, body);
  return body as T;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Retries 429 and 5xx with backoff. Only for idempotent calls (submit-tx is idempotent on txHash+chain). */
export async function apiRetry<T>(path: string, init: Parameters<typeof api>[1], attempts = 5): Promise<T> {
  let delay = 1_000;
  for (let i = 0; ; i++) {
    try {
      return await api<T>(path, init);
    } catch (e) {
      const retry = e instanceof ApiError ? e.status === 429 || e.status >= 500 : true;
      if (!retry || i >= attempts - 1) throw e;
      await sleep(delay);
      delay = Math.min(delay * 2, 8_000);
    }
  }
}

export type SubmitStatus = {
  status: string;
  hubTxHash?: string;
  fillTxHash?: string;
  userMessage?: string;
  /** Set when the backend abandoned the swap: terminal, like `failed`. */
  abandonedAt?: string;
  /** Set when an expired swap was relayed for refund; the refund is already on its way. */
  relayedForRefundAt?: string;
  /** True when an on-chain INTENT_CANCELLED event exists for this swap's intent. */
  intentCancelled?: boolean;
};

/** GET /submit-tx/status, unwrapping the `{ success, data }` envelope. */
export async function submitStatus(txHash: string, srcChainKey: string): Promise<SubmitStatus> {
  const raw = await api<{ data?: Record<string, unknown> } & Record<string, unknown>>('submit-tx/status', {
    search: { txHash, srcChainKey },
  });
  const row = (raw.data ?? raw) as {
    status: string;
    userMessage?: string;
    abandonedAt?: string;
    relayedForRefundAt?: string;
    intentCancelled?: boolean;
    result?: { dstIntentTxHash?: string; fillTxHash?: string };
  };
  return {
    status: row.status,
    hubTxHash: row.result?.dstIntentTxHash,
    fillTxHash: row.result?.fillTxHash,
    userMessage: row.userMessage,
    abandonedAt: row.abandonedAt,
    relayedForRefundAt: row.relayedForRefundAt,
    intentCancelled: row.intentCancelled,
  };
}
