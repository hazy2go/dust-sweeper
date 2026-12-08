import { ImageResponse } from 'next/og';
import { getRegistryStats } from '@/lib/server/registry';

export const alt = 'Just Sweep It: every chain you touched, one deposit';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const CANARY = '#f2dc5d';
const FORM = '#1d5a47';
const CARBON = '#18213f';
const STAMP = '#5636a3';

const ROWS = [
  ['Arbitrum', 'USDC', '$12.41'],
  ['Solana', 'SOL', '$6.18'],
  ['Optimism', 'ETH', '$9.07'],
  ['Sui', 'SUI', '$4.84'],
  ['Robinhood Chain', 'NVDA', '$3.79'],
];

export const revalidate = 3600;

export default async function OG() {
  const stats = await getRegistryStats().catch(() => null);
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: CANARY, color: CARBON, fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '26px 48px', borderBottom: `3px solid ${FORM}` }}>
          <div style={{ fontSize: 40, fontWeight: 900, letterSpacing: 1 }}>JUST SWEEP IT</div>
          <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: 10, color: FORM }}>DEPOSIT TICKET</div>
        </div>
        <div style={{ display: 'flex', flex: 1 }}>
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', width: 560, padding: '0 48px', borderRight: `3px solid ${FORM}` }}>
            <div style={{ fontSize: 92, fontWeight: 900, lineHeight: 0.9, letterSpacing: -2 }}>EVERY CHAIN</div>
            <div style={{ fontSize: 92, fontWeight: 900, lineHeight: 0.9, letterSpacing: -2 }}>YOU TOUCHED.</div>
            <div style={{ fontSize: 92, fontWeight: 900, lineHeight: 0.9, letterSpacing: -2, color: FORM }}>ONE DEPOSIT.</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, padding: '34px 48px', position: 'relative' }}>
            {ROWS.map(([c, t, v]) => (
              <div key={c} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 28, padding: '10px 0', borderBottom: `2px solid rgba(29,90,71,0.3)` }}>
                <span style={{ display: 'flex', width: 300 }}>{c}</span>
                <span style={{ display: 'flex', fontWeight: 800 }}>{t}</span>
                <span style={{ display: 'flex', width: 140, justifyContent: 'flex-end', fontFamily: 'monospace' }}>{v}</span>
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 20, padding: '14px 18px', background: FORM, color: CANARY, fontSize: 30, fontWeight: 800 }}>
              <span>NET DEPOSIT · USDC</span>
              <span style={{ fontFamily: 'monospace' }}>≈ $35.47</span>
            </div>
            <div
              style={{
                position: 'absolute',
                right: 40,
                top: 150,
                width: 200,
                height: 200,
                borderRadius: 100,
                border: `8px solid ${STAMP}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transform: 'rotate(-14deg)',
                opacity: 0.9,
              }}
            >
              <div style={{ display: 'flex', background: STAMP, color: CANARY, fontSize: 44, fontWeight: 900, padding: '4px 18px', letterSpacing: 4 }}>SWEPT</div>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 40, padding: '18px 48px', borderTop: `3px solid ${FORM}`, fontSize: 22, fontFamily: 'monospace', color: FORM }}>
          {stats && <span>{stats.networks} networks</span>}
          {stats && <span>{stats.tokens} tokens · {stats.stocks} stock listings</span>}
          <span>built on the SODAX API</span>
        </div>
      </div>
    ),
    size,
  );
}
