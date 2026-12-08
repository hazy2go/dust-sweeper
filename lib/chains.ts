import { baseChainInfo, type ChainType, type SpokeChainKey } from '@sodax/types';

/**
 * Network metadata. Which networks exist is decided by the SODAX API at runtime
 * (GET /v1/swaps/tokens); this module only maps an API chain key to the family
 * that signs for it, a display name, a logo and an explorer, using the
 * `baseChainInfo` table that ships with @sodax/types. A chain key the table does
 * not know yet still renders, under its raw key.
 */

export type Family = ChainType;

type Info = {
  name: string;
  type: ChainType;
  chainId: number | string;
  logo?: string;
  explorer?: { txUrl?: string; addressUrl?: string };
};

const INFO = baseChainInfo as unknown as Record<string, Info>;

/** Display order for families: the wallets most people hold first. */
export const FAMILY_ORDER: Family[] = [
  'EVM',
  'SOLANA',
  'SUI',
  'STELLAR',
  'XRP',
  'BITCOIN',
  'NEAR',
  'INJECTIVE',
  'STACKS',
  'ICON',
  'TRON',
  'TON',
  'ZCASH',
  'CARDANO',
] as Family[];

export const FAMILY_LABEL: Record<string, string> = {
  EVM: 'EVM',
  SOLANA: 'Solana',
  SUI: 'Sui',
  STELLAR: 'Stellar',
  XRP: 'XRP Ledger',
  BITCOIN: 'Bitcoin',
  NEAR: 'NEAR',
  INJECTIVE: 'Injective',
  STACKS: 'Stacks',
  ICON: 'ICON',
  TRON: 'Tron',
  TON: 'TON',
  ZCASH: 'Zcash',
  CARDANO: 'Cardano',
};

const NAME_FIX: Record<string, string> = {
  hyper: 'HyperEVM',
  sui: 'Sui',
  near: 'NEAR',
  'xrp': 'XRP Ledger',
};

export function chainName(key: string): string {
  return NAME_FIX[key] ?? INFO[key]?.name ?? key;
}

export function chainFamily(key: string): Family | undefined {
  return INFO[key]?.type;
}

export function evmChainId(key: string): number | undefined {
  const i = INFO[key];
  return i?.type === 'EVM' && typeof i.chainId === 'number' ? i.chainId : undefined;
}

export function chainLogo(key: string): string | undefined {
  return INFO[key]?.logo;
}

export function txUrl(key: string, hash: string): string | undefined {
  const base = INFO[key]?.explorer?.txUrl;
  return base ? `${base}${hash}` : undefined;
}

/** Every chain key the wallet kit knows, grouped by family. */
export function chainKeysByFamily(): Record<string, SpokeChainKey[]> {
  const out: Record<string, SpokeChainKey[]> = {};
  for (const [key, info] of Object.entries(INFO)) {
    (out[info.type] ??= []).push(key as SpokeChainKey);
  }
  return out;
}

const FAMILY_RANK = Object.fromEntries(FAMILY_ORDER.map((f, i) => [f, i]));

/** Queue order: family first (one wallet at a time), then chain (one network switch per chain). */
export function chainSortKey(key: string): string {
  const fam = chainFamily(key) ?? 'ZZZ';
  return `${String(FAMILY_RANK[fam] ?? 99).padStart(2, '0')}:${chainName(key)}`;
}

/** Address shapes, to reject garbage before it reaches an RPC. */
export function looksLikeAddress(family: Family, addr: string): boolean {
  switch (family) {
    case 'EVM':
      return /^0x[0-9a-fA-F]{40}$/.test(addr);
    case 'SOLANA':
      return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr);
    default:
      return addr.length >= 3 && addr.length <= 128;
  }
}
