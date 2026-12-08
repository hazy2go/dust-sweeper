import { DUST_FLOOR_USD, PARTNER_FEE_BPS, PROTOCOL_FEE_BPS, VIABILITY_MARGIN } from './fees';
import { tokenId, type RegistryToken } from './registry';

/** A balance as read from a chain: base units as a decimal string, JSON-safe. */
export type RawBalance = { chainKey: string; address: string; rawAmount: string };

export type ScanResult = {
  balances: RawBalance[];
  scanned: string[];
  errors: { chainKey: string; message: string }[];
};

export type Verdict = 'sweep' | 'dust' | 'unpriced';

export type Fragment = {
  id: string;
  chainKey: string;
  token: RegistryToken;
  rawAmount: string;
  amount: number;
  usd: number | null;
  /** Estimated cost to move it: protocol + partner fee plus a per-network flat cost. */
  feeUsd: number;
  verdict: Verdict;
};

/**
 * Rough per-network cost of the source transaction plus relay, in USD, for the
 * viability call only. The quote that follows is the real number.
 */
const FLAT_FEE_USD: Record<string, number> = { ethereum: 1.2, bitcoin: 1.5 };
const DEFAULT_FLAT = 0.08;

export function flatFeeUsd(chainKey: string): number {
  return FLAT_FEE_USD[chainKey] ?? DEFAULT_FLAT;
}

export function toAmount(raw: string, decimals: number): number {
  const v = BigInt(raw);
  const d = 10n ** BigInt(decimals);
  return Number(v / d) + Number(v % d) / Number(d);
}

export function enrich(raw: RawBalance, token: RegistryToken): Fragment {
  const amount = toAmount(raw.rawAmount, token.decimals);
  const usd = token.priceUsd != null ? amount * token.priceUsd : null;
  const pct = usd != null ? (usd * (PROTOCOL_FEE_BPS + PARTNER_FEE_BPS)) / 10_000 : 0;
  const feeUsd = pct + flatFeeUsd(raw.chainKey);
  let verdict: Verdict = 'sweep';
  if (usd == null) verdict = 'unpriced';
  else if (usd < DUST_FLOOR_USD || usd <= feeUsd * VIABILITY_MARGIN) verdict = 'dust';
  return { id: tokenId(raw.chainKey, raw.address), chainKey: raw.chainKey, token, rawAmount: raw.rawAmount, amount, usd, feeUsd, verdict };
}
