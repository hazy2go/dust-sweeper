import { NextResponse } from 'next/server';
import { sodaxFetch, type Upstream } from '@/lib/server/sodaxApi';
import { rateLimit, clientIp } from '@/lib/server/rateLimit';
import { PARTNER_ADDRESS, PARTNER_FEE_BPS } from '@/lib/fees';

/**
 * Same-origin proxy to the SODAX API. The browser calls /api/sodax/<path>;
 * this route adds the key and forwards. Only the calls a sweep needs are
 * allowed, and every quote and intent build carries Just Sweep It's own
 * partner fee, set here rather than trusted from the browser. That keeps the
 * proxy from being a free keyed SODAX endpoint for someone else's fees.
 *
 *   /api/sodax/<swaps path>      -> https://api.sodax.com/v1/swaps/<path>
 *   /api/sodax/be/<be path>      -> https://api.sodax.com/v1/be/<path>
 */

const SWAPS_GET = new Set(['deadline', 'submit-tx/status']);
const SWAPS_POST = new Set([
  'quote',
  'allowance/check',
  'approve',
  'trustline/check',
  'trustline/build',
  'intents',
  'intents/cancel',
  'submit-tx',
]);
const FEE_PATHS = new Set(['quote', 'intents']);
const BE_GET = [/^partners\/0x[0-9a-fA-F]{40}\/summary$/, /^oracle\/latest$/];

const PER_MINUTE = 240;

function route(segments: string[], method: 'GET' | 'POST'): { upstream: Upstream; path: string } | null {
  if (segments[0] === 'be') {
    const path = segments.slice(1).join('/');
    if (method === 'GET' && BE_GET.some((re) => re.test(path))) return { upstream: 'be', path };
    return null;
  }
  const path = segments.join('/');
  if (method === 'GET' && SWAPS_GET.has(path)) return { upstream: 'swaps', path };
  if (method === 'POST' && SWAPS_POST.has(path)) return { upstream: 'swaps', path };
  return null;
}

async function forward(req: Request, segments: string[], method: 'GET' | 'POST') {
  if (!rateLimit(`sodax:${clientIp(req)}`, PER_MINUTE)) {
    return NextResponse.json({ message: 'Too many requests. Give it a few seconds.' }, { status: 429 });
  }
  const r = route(segments, method);
  if (!r) return NextResponse.json({ message: 'not found' }, { status: 404 });

  let body: Record<string, unknown> | undefined;
  if (method === 'POST') {
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
      body = parsed as Record<string, unknown>;
    } catch {
      return NextResponse.json({ message: 'Body must be a JSON object.' }, { status: 400 });
    }
    delete body.hook;
    if (FEE_PATHS.has(r.path)) body.partnerFee = { address: PARTNER_ADDRESS, percentage: PARTNER_FEE_BPS };
    else delete body.partnerFee;
  }

  const url = new URL(req.url);
  try {
    const { status, body: out } = await sodaxFetch(r.upstream, `/${r.path}`, {
      method,
      body,
      search: method === 'GET' ? url.search : '',
      timeoutMs: r.path === 'submit-tx' ? 45_000 : 30_000,
    });
    return NextResponse.json(out, { status });
  } catch (e) {
    console.error('[sodax proxy]', r.path, e);
    return NextResponse.json({ message: 'The SODAX API did not answer.' }, { status: 502 });
  }
}

export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  return forward(req, (await params).path, 'GET');
}

export async function POST(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  return forward(req, (await params).path, 'POST');
}
