import { NextResponse } from 'next/server';
import { getRegistry } from '@/lib/server/registry';

export const revalidate = 300;

export async function GET() {
  try {
    const r = await getRegistry();
    return NextResponse.json(r, { headers: { 'cache-control': 'public, s-maxage=300, stale-while-revalidate=600' } });
  } catch (e) {
    console.error('[registry]', e);
    return NextResponse.json({ error: 'The SODAX token registry is unreachable right now.' }, { status: 502 });
  }
}
