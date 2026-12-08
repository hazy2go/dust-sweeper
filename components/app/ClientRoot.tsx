'use client';

import { useSyncExternalStore } from 'react';
import { Providers } from './Providers';

const subscribe = () => () => {};

/**
 * The wallet kit touches window on import paths (injected wallets, TON
 * Connect, Bitcoin extensions), so the app half mounts only in the browser.
 */
export function ClientRoot({ children, fallback }: { children: React.ReactNode; fallback: React.ReactNode }) {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  if (!mounted) return <>{fallback}</>;
  return <Providers>{children}</Providers>;
}
