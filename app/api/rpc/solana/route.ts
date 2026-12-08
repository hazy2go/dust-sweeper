import { NextResponse } from 'next/server';
import { rateLimit, clientIp } from '@/lib/server/rateLimit';

/**
 * Same-origin Solana RPC for the wallet kit. Solana's public endpoint refuses
 * browsers, and a keyed Helius URL shipped to the client is a published key.
 * Only the methods a wallet needs to send and confirm are forwarded.
 */
const ALLOWED = new Set([
  'getLatestBlockhash',
  'getSignatureStatuses',
  'sendTransaction',
  'simulateTransaction',
  'getBalance',
  'getAccountInfo',
  'getMultipleAccounts',
  'getTokenAccountBalance',
  'getTokenAccountsByOwner',
  'getFeeForMessage',
  'getMinimumBalanceForRentExemption',
  'getRecentPrioritizationFees',
  'getBlockHeight',
  'getSlot',
  'getEpochInfo',
  'getGenesisHash',
  'getVersion',
  'isBlockhashValid',
]);

const upstream = () =>
  process.env.SOLANA_RPC_URL ??
  (process.env.HELIUS_API_KEY
    ? `https://mainnet.helius-rpc.com/?api-key=${process.env.HELIUS_API_KEY}`
    : 'https://api.mainnet-beta.solana.com');

export async function POST(req: Request) {
  if (!rateLimit(`solrpc:${clientIp(req)}`, 300)) return NextResponse.json({ error: 'rate limited' }, { status: 429 });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }
  const calls = Array.isArray(body) ? body : [body];
  if (calls.length > 20 || calls.some((c) => !c || typeof c !== 'object' || !ALLOWED.has(String((c as { method?: unknown }).method)))) {
    return NextResponse.json({ error: 'method not allowed' }, { status: 403 });
  }
  const res = await fetch(upstream(), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  return new NextResponse(await res.text(), { status: res.status, headers: { 'content-type': 'application/json' } });
}
