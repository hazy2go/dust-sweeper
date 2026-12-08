import { describe, expect, it } from 'vitest';
import { markStocks, tokenId, type ApiToken } from '../lib/registry';
import { enrich } from '../lib/balances';

const tok = (p: Partial<ApiToken>): ApiToken => ({
  symbol: 'X', name: 'X', decimals: 6, address: '0xa', chainKey: 'sonic', hubAsset: '0xh', ...p,
});

describe('markStocks', () => {
  it('flags isRwa, xStock names and Robinhood symbols on other chains', () => {
    const list = [
      tok({ symbol: 'NVDA', name: 'NVIDIA (Robinhood Token)', address: '0x1', chainKey: 'robinhood' }),
      tok({ symbol: 'NVDA', name: 'NVDA', address: '0x2', chainKey: 'stellar' }),
      tok({ symbol: 'TSLAx', name: 'Tesla xStock', address: '0x3', chainKey: 'solana' }),
      tok({ symbol: 'SPY', name: 'whatever', address: '0x4', chainKey: 'ethereum', isRwa: true }),
      tok({ symbol: 'USDC', name: 'USD Coin', address: '0x5', chainKey: 'solana' }),
    ];
    const s = markStocks(list);
    expect([...s].sort()).toEqual(
      ['robinhood:0x1', 'stellar:0x2', 'solana:0x3', 'ethereum:0x4'].sort(),
    );
    expect(s.has(tokenId('solana', '0x5'))).toBe(false);
  });
});

describe('enrich', () => {
  it('marks tiny balances as dust and priced ones as sweepable', () => {
    const t = { ...tok({}), priceUsd: 1, stock: false };
    expect(enrich({ chainKey: 'sonic', address: '0xa', rawAmount: '20000' }, t).verdict).toBe('dust');
    expect(enrich({ chainKey: 'sonic', address: '0xa', rawAmount: '12000000' }, t).verdict).toBe('sweep');
    expect(enrich({ chainKey: 'sonic', address: '0xa', rawAmount: '1' }, { ...t, priceUsd: null }).verdict).toBe('unpriced');
  });
});
