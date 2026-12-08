import { NextResponse } from 'next/server';
import { z } from 'zod';
import { discoverServer } from '@/lib/server/discover';
import { rateLimit, clientIp } from '@/lib/server/rateLimit';

export const runtime = 'nodejs';
export const maxDuration = 30;

const Body = z.object({
  evm: z.string().regex(/^0x[a-fA-F0-9]{40}$/).optional(),
  solana: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/).optional(),
});

export async function POST(req: Request) {
  if (!rateLimit(`discover:${clientIp(req)}`, 20)) {
    return NextResponse.json({ message: 'Scanning too often. Try again in a minute.' }, { status: 429 });
  }
  let body: z.infer<typeof Body>;
  try {
    body = Body.parse(await req.json());
  } catch {
    return NextResponse.json({ message: 'Send an EVM and/or Solana address.' }, { status: 400 });
  }
  if (!body.evm && !body.solana) return NextResponse.json({ balances: [], scanned: [], errors: [] });
  try {
    return NextResponse.json(await discoverServer(body));
  } catch (e) {
    console.error('[discover]', e);
    return NextResponse.json({ message: 'Balance scan failed. The token registry may be unreachable.' }, { status: 502 });
  }
}
