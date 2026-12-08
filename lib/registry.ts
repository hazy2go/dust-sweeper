/**
 * The live token registry, as the app uses it. Built server side from three
 * SODAX API reads (GET /v1/swaps/tokens, GET /v1/be/oracle/latest) and shipped
 * to the browser through /api/registry. Nothing here is a hard-coded list.
 */

export type ApiToken = {
  symbol: string;
  name: string;
  decimals: number;
  address: string;
  chainKey: string;
  hubAsset: string;
  vault?: string;
  /** Set by the API when it classifies a token as a real-world asset. */
  isRwa?: boolean;
};

export type RegistryToken = ApiToken & {
  /** USD price from the SODAX solver oracle, keyed by the token's hub asset. */
  priceUsd: number | null;
  /** A tokenized equity or ETF, detected from the API's own naming. */
  stock: boolean;
};

export type Registry = {
  /** Every chain key the API lists, including ones with no tokens yet. */
  chainKeys: string[];
  tokens: RegistryToken[];
  fetchedAt: number;
};

export const tokenId = (chainKey: string, address: string) => `${chainKey}:${address.toLowerCase()}`;

/**
 * Stock detection, from API data only:
 *  - a name ending in "xStock" (the Solana xStocks), or
 *  - "Robinhood Token" in the name (the hub listing of Robinhood stock tokens), and
 *  - on any other chain, a symbol that the hub lists as a Robinhood Token.
 * New listings in either family show up without a code change.
 */
export function markStocks(tokens: ApiToken[]): Set<string> {
  const rhSymbols = new Set<string>();
  for (const t of tokens) if (/robinhood token/i.test(t.name)) rhSymbols.add(t.symbol.toUpperCase());
  const ids = new Set<string>();
  for (const t of tokens) {
    if (t.isRwa || /xstock\b/i.test(t.name) || /robinhood token/i.test(t.name) || rhSymbols.has(t.symbol.toUpperCase())) {
      ids.add(tokenId(t.chainKey, t.address));
    }
  }
  return ids;
}

export function indexRegistry(r: Registry) {
  const byId = new Map<string, RegistryToken>();
  const byChain = new Map<string, RegistryToken[]>();
  for (const t of r.tokens) {
    byId.set(tokenId(t.chainKey, t.address), t);
    const list = byChain.get(t.chainKey) ?? [];
    list.push(t);
    byChain.set(t.chainKey, list);
  }
  return { byId, byChain };
}
