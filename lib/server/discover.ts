import 'server-only';
import { spokeChainConfig } from '@sodax/types';
import { chainFamily } from '@/lib/chains';
import { getRegistry } from './registry';
import type { RawBalance, ScanResult } from '@/lib/balances';
import type { RegistryToken } from '@/lib/registry';

/**
 * Server-side balance reads for the two families with keyed indexers:
 * every EVM network SODAX lists (Alchemy where the app's key has the network,
 * the network's public RPC otherwise) and Solana (Helius, else public RPC).
 * Only tokens SODAX can swap are queried, so spam never shows up.
 * The other families are read in the browser through the wallet kit.
 */

const ALCHEMY_KEY = process.env.ALCHEMY_API_KEY;
const HELIUS_KEY = process.env.HELIUS_API_KEY;

/** Alchemy subdomain per SODAX chain key. A network missing here, or refused, falls back to public RPC. */
const ALCHEMY: Record<string, string> = {
  ethereum: 'eth-mainnet',
  '0x2105.base': 'base-mainnet',
  '0xa4b1.arbitrum': 'arb-mainnet',
  '0xa.optimism': 'opt-mainnet',
  '0x89.polygon': 'polygon-mainnet',
  '0x38.bsc': 'bnb-mainnet',
  '0xa86a.avax': 'avax-mainnet',
  sonic: 'sonic-mainnet',
  hyper: 'hyperliquid-mainnet',
  monad: 'monad-mainnet',
};

/** Public RPCs that beat the packaged defaults for server use. */
const RPC_OVERRIDE: Record<string, string> = {
  '0x89.polygon': 'https://polygon-bor-rpc.publicnode.com',
  ethereum: 'https://ethereum-rpc.publicnode.com',
  '0x38.bsc': 'https://bsc-dataseed.binance.org',
};

const NATIVE_EVM = new Set(['0x0000000000000000000000000000000000000000', '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee']);

function publicRpc(chainKey: string): string | undefined {
  if (RPC_OVERRIDE[chainKey]) return RPC_OVERRIDE[chainKey];
  const cfg = (spokeChainConfig as unknown as Record<string, { rpcUrl?: unknown }>)[chainKey];
  return typeof cfg?.rpcUrl === 'string' && cfg.rpcUrl ? cfg.rpcUrl : undefined;
}

type RpcCall = { id: number; method: string; params: unknown[] };

async function rpcBatch(url: string, calls: RpcCall[]): Promise<Map<number, unknown>> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(calls.map((c) => ({ jsonrpc: '2.0', ...c }))),
    signal: AbortSignal.timeout(12_000),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`RPC ${res.status}`);
  const json = (await res.json()) as Array<{ id: number; result?: unknown; error?: unknown }> | { error?: unknown };
  if (!Array.isArray(json)) throw new Error('RPC rejected the batch');
  const out = new Map<number, unknown>();
  for (const r of json) out.set(r.id, r.error ? null : r.result);
  return out;
}

const hexToBig = (v: unknown): bigint => {
  if (typeof v !== 'string' || !v.startsWith('0x') || v === '0x') return 0n;
  try {
    return BigInt(v);
  } catch {
    return 0n;
  }
};

/** balanceOf(owner) calldata. */
const balanceOfData = (owner: string) => `0x70a08231${owner.slice(2).toLowerCase().padStart(64, '0')}`;

async function evmViaRpc(url: string, owner: string, tokens: RegistryToken[]): Promise<Map<string, bigint>> {
  const out = new Map<string, bigint>();
  // Chunk to stay under public-RPC batch limits.
  for (let i = 0; i < tokens.length; i += 20) {
    const slice = tokens.slice(i, i + 20);
    const calls: RpcCall[] = slice.map((t, j) =>
      NATIVE_EVM.has(t.address.toLowerCase())
        ? { id: j, method: 'eth_getBalance', params: [owner, 'latest'] }
        : { id: j, method: 'eth_call', params: [{ to: t.address, data: balanceOfData(owner) }, 'latest'] },
    );
    const res = await rpcBatch(url, calls);
    slice.forEach((t, j) => out.set(t.address, hexToBig(res.get(j))));
  }
  return out;
}

async function evmViaAlchemy(sub: string, owner: string, tokens: RegistryToken[]): Promise<Map<string, bigint>> {
  const url = `https://${sub}.g.alchemy.com/v2/${ALCHEMY_KEY}`;
  const erc20 = tokens.filter((t) => !NATIVE_EVM.has(t.address.toLowerCase()));
  const native = tokens.find((t) => NATIVE_EVM.has(t.address.toLowerCase()));
  const calls: RpcCall[] = [];
  if (erc20.length) calls.push({ id: 1, method: 'alchemy_getTokenBalances', params: [owner, erc20.map((t) => t.address)] });
  if (native) calls.push({ id: 2, method: 'eth_getBalance', params: [owner, 'latest'] });
  const res = await rpcBatch(url, calls);
  const tb = res.get(1) as { tokenBalances?: { contractAddress: string; tokenBalance: string }[] } | null;
  if (erc20.length && !tb) throw new Error('alchemy_getTokenBalances unavailable');
  const out = new Map<string, bigint>();
  const byAddr = new Map(erc20.map((t) => [t.address.toLowerCase(), t.address]));
  for (const row of tb?.tokenBalances ?? []) {
    const a = byAddr.get(row.contractAddress.toLowerCase());
    if (a) out.set(a, hexToBig(row.tokenBalance));
  }
  if (native) out.set(native.address, hexToBig(res.get(2)));
  return out;
}

async function scanEvmChain(chainKey: string, owner: string, tokens: RegistryToken[]): Promise<RawBalance[]> {
  let amounts: Map<string, bigint> | undefined;
  const sub = ALCHEMY[chainKey];
  if (sub && ALCHEMY_KEY) {
    try {
      amounts = await evmViaAlchemy(sub, owner, tokens);
    } catch {
      amounts = undefined;
    }
  }
  if (!amounts) {
    const url = publicRpc(chainKey);
    if (!url) throw new Error('no RPC for this network');
    amounts = await evmViaRpc(url, owner, tokens);
  }
  const out: RawBalance[] = [];
  for (const t of tokens) {
    let raw = amounts.get(t.address) ?? 0n;
    // Hedera's EVM relay reports native HBAR in 18-decimal weibars; the token has 8.
    if (chainKey === 'hedera' && NATIVE_EVM.has(t.address.toLowerCase()) && t.decimals < 18) {
      raw = raw / 10n ** BigInt(18 - t.decimals);
    }
    if (raw > 0n) out.push({ chainKey, address: t.address, rawAmount: raw.toString() });
  }
  return out;
}

const SOL_NATIVE = new Set(['11111111111111111111111111111111', 'So11111111111111111111111111111111111111112']);
const TOKEN_PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'];

async function solRpc<T>(method: string, params: unknown[]): Promise<T> {
  const url =
    process.env.SOLANA_RPC_URL ??
    (HELIUS_KEY ? `https://mainnet.helius-rpc.com/?api-key=${HELIUS_KEY}` : 'https://api.mainnet-beta.solana.com');
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(12_000),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Solana RPC ${res.status}`);
  const json = (await res.json()) as { result?: T; error?: { message?: string } };
  if (json.error) throw new Error(json.error.message ?? 'Solana RPC error');
  return json.result as T;
}

type ParsedAccounts = {
  value: { account: { data: { parsed: { info: { mint: string; tokenAmount: { amount: string } } } } } }[];
};

async function scanSolana(owner: string, tokens: RegistryToken[]): Promise<RawBalance[]> {
  const byMint = new Map(tokens.map((t) => [t.address, t]));
  const sums = new Map<string, bigint>();
  const [lamports, ...programs] = await Promise.all([
    solRpc<{ value: number }>('getBalance', [owner]),
    ...TOKEN_PROGRAMS.map((programId) =>
      solRpc<ParsedAccounts>('getTokenAccountsByOwner', [owner, { programId }, { encoding: 'jsonParsed' }]),
    ),
  ]);
  for (const p of programs) {
    for (const acc of p?.value ?? []) {
      const info = acc.account?.data?.parsed?.info;
      if (!info || !byMint.has(info.mint)) continue;
      sums.set(info.mint, (sums.get(info.mint) ?? 0n) + BigInt(info.tokenAmount?.amount ?? '0'));
    }
  }
  const native = tokens.find((t) => SOL_NATIVE.has(t.address));
  if (native) sums.set(native.address, BigInt(lamports?.value ?? 0));
  return [...sums.entries()]
    .filter(([, v]) => v > 0n)
    .map(([address, v]) => ({ chainKey: 'solana', address, rawAmount: v.toString() }));
}

export async function discoverServer(input: { evm?: string; solana?: string }): Promise<ScanResult> {
  const reg = await getRegistry();
  const byChain = new Map<string, RegistryToken[]>();
  for (const t of reg.tokens) {
    const l = byChain.get(t.chainKey) ?? [];
    l.push(t);
    byChain.set(t.chainKey, l);
  }

  const result: ScanResult = { balances: [], scanned: [], errors: [] };
  const tasks: Promise<void>[] = [];
  const run = (chainKey: string, p: Promise<RawBalance[]>) =>
    tasks.push(
      p.then(
        (b) => {
          result.scanned.push(chainKey);
          result.balances.push(...b);
        },
        (e: unknown) => {
          result.errors.push({ chainKey, message: e instanceof Error ? e.message : String(e) });
        },
      ),
    );

  for (const [chainKey, tokens] of byChain) {
    const fam = chainFamily(chainKey);
    if (fam === 'EVM' && input.evm) run(chainKey, scanEvmChain(chainKey, input.evm, tokens));
    if (fam === 'SOLANA' && input.solana) run(chainKey, scanSolana(input.solana, tokens));
  }
  await Promise.all(tasks);
  return result;
}
