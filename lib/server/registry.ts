import 'server-only';
import { sodaxGet } from './sodaxApi';
import { markStocks, tokenId, type ApiToken, type Registry, type RegistryToken } from '@/lib/registry';

type OracleRow = { address: string; chainId: string; symbol: string; priceUsd: number };

let cache: { at: number; data: Registry } | null = null;
const TTL_MS = 5 * 60_000;

/** Tokens from /v1/swaps/tokens, priced from /v1/be/oracle/latest by hub asset. */
export async function getRegistry(): Promise<Registry> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.data;

  const [rawTokens, oracle] = await Promise.all([
    sodaxGet<Record<string, ApiToken[]> | { data: Record<string, ApiToken[]> }>('swaps', '/tokens', 300),
    sodaxGet<OracleRow[]>('be', '/oracle/latest', 60).catch(() => [] as OracleRow[]),
  ]);
  const map = ('data' in rawTokens && !Array.isArray(rawTokens.data) ? rawTokens.data : rawTokens) as Record<
    string,
    ApiToken[]
  >;

  const prices = new Map<string, number>();
  for (const row of oracle) {
    if (row.chainId === '146' && Number.isFinite(row.priceUsd)) prices.set(row.address.toLowerCase(), row.priceUsd);
  }

  const flat = Object.values(map).flat();
  const stocks = markStocks(flat);
  const tokens: RegistryToken[] = flat.map((t) => ({
    ...t,
    priceUsd: prices.get(t.hubAsset?.toLowerCase?.() ?? '') ?? null,
    stock: stocks.has(tokenId(t.chainKey, t.address)),
  }));

  const data: Registry = { chainKeys: Object.keys(map), tokens, fetchedAt: Date.now() };
  cache = { at: Date.now(), data };
  return data;
}

/** Counts for the landing page's MICR line. */
export async function getRegistryStats() {
  const r = await getRegistry();
  const live = new Set(r.tokens.map((t) => t.chainKey));
  return {
    networks: r.chainKeys.length,
    liveNetworks: live.size,
    tokens: r.tokens.length,
    stocks: r.tokens.filter((t) => t.stock).length,
  };
}
