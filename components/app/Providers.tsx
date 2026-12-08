'use client';

import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SodaxWalletProvider, type SodaxWalletConfig } from '@sodax/wallet-sdk-react';
import { EVM_CHAIN_KEYS, spokeChainConfig, ChainKeys } from '@sodax/types';

/**
 * Every chain family @sodax/wallet-sdk-react 2.4.0 can connect is mounted:
 * all fifteen EVM networks on one wagmi connection, then Solana, Sui, Stellar,
 * ICON, Injective, NEAR, Stacks, Bitcoin, Tron, XRP, TON, Zcash and Cardano.
 * The kit only connects wallets and signs what the SODAX API builds.
 */

const RPC_OVERRIDE: Record<string, string> = {
  ethereum: 'https://ethereum-rpc.publicnode.com',
  '0x89.polygon': 'https://polygon-bor-rpc.publicnode.com',
  '0x38.bsc': 'https://bsc-dataseed.binance.org',
};

function rpcFor(key: string): string | undefined {
  if (RPC_OVERRIDE[key]) return RPC_OVERRIDE[key];
  const c = (spokeChainConfig as unknown as Record<string, { rpcUrl?: unknown }>)[key];
  return typeof c?.rpcUrl === 'string' && c.rpcUrl ? c.rpcUrl : undefined;
}

function buildConfig(): SodaxWalletConfig {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://just-sweep-it-app.vercel.app';
  const evmChains: Record<string, { rpcUrl?: string }> = {};
  for (const key of EVM_CHAIN_KEYS) evmChains[key] = { rpcUrl: rpcFor(key) };

  const wc = process.env.NEXT_PUBLIC_WC_PROJECT_ID;
  return {
    EVM: {
      ssr: false,
      reconnectOnMount: true,
      chains: evmChains as NonNullable<SodaxWalletConfig['EVM']>['chains'],
      ...(wc ? { walletConnect: { projectId: wc } } : {}),
    },
    SOLANA: { chains: { [ChainKeys.SOLANA_MAINNET]: { rpcUrl: `${origin}/api/rpc/solana` } } },
    SUI: {},
    STELLAR: {},
    ICON: { chains: { [ChainKeys.ICON_MAINNET]: { rpcUrl: 'https://ctz.solidwallet.io/api/v3' } } },
    INJECTIVE: {},
    NEAR: {},
    STACKS: {},
    BITCOIN: {},
    TRON: {},
    XRP: {},
    TON: { manifestUrl: `${origin}/tonconnect-manifest.json` },
    ZCASH: {},
    CARDANO: {},
  };
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } }));
  const [config] = useState(buildConfig);
  return (
    <QueryClientProvider client={client}>
      <SodaxWalletProvider config={config}>{children}</SodaxWalletProvider>
    </QueryClientProvider>
  );
}
