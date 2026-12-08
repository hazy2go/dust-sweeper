import { enrich, type Fragment } from './balances';
import { indexRegistry, type Registry } from './registry';
import type { Family } from './chains';

/**
 * Demo mode: a sample wallet built from REAL registry tokens with made-up
 * amounts. The whole ticket works (selection, fees, teller window, clearing
 * stamps) but nothing is quoted, signed or sent.
 */
const PICKS: { chain: string; symbol: string; amount: number }[] = [
  { chain: '0xa4b1.arbitrum', symbol: 'USDC', amount: 12.41 },
  { chain: '0xa.optimism', symbol: 'ETH', amount: 0.0026 },
  { chain: 'solana', symbol: 'SOL', amount: 0.0412 },
  { chain: 'sui', symbol: 'SUI', amount: 3.9 },
  { chain: 'stellar', symbol: 'XLM', amount: 21.7 },
  { chain: 'robinhood', symbol: 'NVDA', amount: 0.0207 },
  { chain: 'solana', symbol: 'TSLAx', amount: 0.011 },
  { chain: '0x2105.base', symbol: 'cbBTC', amount: 0.00004 },
  { chain: 'xrp', symbol: 'XRP', amount: 2.3 },
  { chain: '0x89.polygon', symbol: 'USDC', amount: 0.31 },
  { chain: 'hedera', symbol: 'HBAR', amount: 0.9 },
];

export const DEMO_ADDRESSES: Partial<Record<Family, string>> = {
  EVM: '0xD3m0000000000000000000000000000000005eep',
  SOLANA: 'DemoSweep1111111111111111111111111111111111',
  SUI: '0xdemo',
  STELLAR: 'GDEMOSWEEP',
  XRP: 'rDemoSweep',
};

export function demoFragments(reg: Registry): Fragment[] {
  const { byChain } = indexRegistry(reg);
  const out: Fragment[] = [];
  for (const p of PICKS) {
    const t = byChain.get(p.chain)?.find((x) => x.symbol === p.symbol);
    if (!t) continue;
    const raw = BigInt(Math.round(p.amount * 10 ** Math.min(t.decimals, 12))) * 10n ** BigInt(Math.max(0, t.decimals - 12));
    out.push(enrich({ chainKey: p.chain, address: t.address, rawAmount: raw.toString() }, t));
  }
  return out.sort((a, b) => (b.usd ?? -1) - (a.usd ?? -1));
}
