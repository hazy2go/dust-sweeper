'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useWalletProvider, useXAccounts, useXServices } from '@sodax/wallet-sdk-react';
import type { XToken } from '@sodax/types';
import { chainFamily, evmChainId, type Family } from '@/lib/chains';
import { enrich, type Fragment, type RawBalance, type ScanResult } from '@/lib/balances';
import { indexRegistry, tokenId, type Registry } from '@/lib/registry';
import type { Providers } from '@/lib/sweep/execute';
import type { EnsureNetwork } from '@/lib/sweep/queue';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function useRegistry() {
  return useQuery<Registry>({
    queryKey: ['registry'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const res = await fetch('/api/registry');
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error ?? 'Token registry unavailable.');
      return json as Registry;
    },
  });
}

/** Connected address per family, from the wallet kit's store. */
export function useAddresses(): Partial<Record<Family, string>> {
  const accounts = useXAccounts();
  const out: Partial<Record<Family, string>> = {};
  for (const [fam, acc] of Object.entries(accounts)) if (acc?.address) out[fam as Family] = acc.address;
  return out;
}

/**
 * The scan. EVM and Solana go to /api/discover (Alchemy, Helius, public RPC,
 * server side, so keys stay put). Every other family is read in the browser
 * through the wallet kit's own XService.getBalances, one network at a time.
 */
export function useScan(registry: Registry | undefined, addresses: Partial<Record<Family, string>>) {
  const services = useXServices();
  const key = Object.entries(addresses)
    .sort()
    .map(([f, a]) => `${f}:${a}`)
    .join('|');

  return useQuery({
    queryKey: ['scan', key, registry?.fetchedAt ?? 0],
    enabled: Boolean(registry) && key.length > 0,
    staleTime: 60_000,
    queryFn: async (): Promise<{ fragments: Fragment[]; scanned: string[]; errors: ScanResult['errors'] }> => {
      const reg = registry!;
      const { byId, byChain } = indexRegistry(reg);
      const result: ScanResult = { balances: [], scanned: [], errors: [] };

      const tasks: Promise<void>[] = [];
      if (addresses.EVM || addresses.SOLANA) {
        tasks.push(
          fetch('/api/discover', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ evm: addresses.EVM, solana: addresses.SOLANA }),
          })
            .then(async (r) => {
              const j = await r.json();
              if (!r.ok) throw new Error(j?.message ?? 'Scan failed');
              const s = j as ScanResult;
              result.balances.push(...s.balances);
              result.scanned.push(...s.scanned);
              result.errors.push(...s.errors);
            })
            .catch((e: unknown) => {
              result.errors.push({ chainKey: 'EVM + Solana', message: e instanceof Error ? e.message : String(e) });
            }),
        );
      }

      for (const [chainKey, tokens] of byChain) {
        const fam = chainFamily(chainKey);
        if (!fam || fam === 'EVM' || fam === 'SOLANA') continue;
        const addr = addresses[fam];
        const svc = services[fam];
        if (!addr || !svc) continue;
        tasks.push(
          svc
            .getBalances(addr, tokens as unknown as XToken[])
            .then((map) => {
              result.scanned.push(chainKey);
              for (const t of tokens) {
                const v = map[t.address];
                if (typeof v === 'bigint' && v > 0n) result.balances.push({ chainKey, address: t.address, rawAmount: v.toString() });
              }
            })
            .catch((e: unknown) => {
              result.errors.push({ chainKey, message: e instanceof Error ? e.message : String(e) });
            }),
        );
      }

      await Promise.all(tasks);
      const fragments: Fragment[] = [];
      for (const b of result.balances as RawBalance[]) {
        const t = byId.get(tokenId(b.chainKey, b.address));
        if (t) fragments.push(enrich(b, t));
      }
      fragments.sort((a, b) => (b.usd ?? -1) - (a.usd ?? -1));
      return { fragments, scanned: result.scanned, errors: result.errors };
    },
  });
}

const FAMILIES: Family[] = [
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

/**
 * Live wallet providers for every family, read through a ref at call time:
 * after an EVM network switch the kit rebuilds the provider, so a value
 * captured when the sweep started would go stale mid-ticket.
 */
export function useProviderBridge(): { providers: Providers; ensureNetwork: EnsureNetwork } {
  /* eslint-disable react-hooks/rules-of-hooks -- fixed-length, fixed-order list */
  const list = FAMILIES.map((f) => useWalletProvider({ xChainType: f }));
  /* eslint-enable react-hooks/rules-of-hooks */
  const ref = useRef<Partial<Record<Family, unknown>>>({});
  useEffect(() => {
    const next: Partial<Record<Family, unknown>> = {};
    FAMILIES.forEach((f, i) => (next[f] = list[i]));
    ref.current = next;
  });

  const providers = useCallback<Providers>(async (family) => {
    const deadline = Date.now() + 8_000;
    while (!ref.current[family] && Date.now() < deadline) await sleep(200);
    return ref.current[family];
  }, []);

  const ensureNetwork = useCallback<EnsureNetwork>(
    async (req, onSwitching) => {
      if (chainFamily(req.srcChainKey) !== 'EVM') return;
      const target = evmChainId(req.srcChainKey);
      if (!target) return;
      const p = (await providers('EVM')) as
        | { getChainId?: () => Promise<number>; switchChain?: (id: number) => Promise<void> }
        | undefined;
      if (!p?.getChainId || !p.switchChain) return;
      if ((await p.getChainId()) === target) return;
      onSwitching();
      const stale = ref.current.EVM;
      await p.switchChain(target);
      // Wait for the kit to rebuild the EVM provider bound to the new network.
      const until = Date.now() + 6_000;
      while (Date.now() < until && ref.current.EVM === stale) await sleep(150);
    },
    [providers],
  );

  return { providers, ensureNetwork };
}
