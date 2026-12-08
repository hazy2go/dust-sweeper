'use client';

import { useState } from 'react';
import { useXAccount, useXConnect, useXConnectors, useXDisconnect } from '@sodax/wallet-sdk-react';
import { FAMILY_LABEL, chainFamily, chainName, type Family } from '@/lib/chains';
import { short } from '@/lib/format';
import type { Registry } from '@/lib/registry';

const PRIMARY: Family[] = ['EVM', 'SOLANA', 'SUI', 'STELLAR', 'XRP', 'BITCOIN'] as Family[];
const MORE: Family[] = ['NEAR', 'INJECTIVE', 'STACKS', 'ICON', 'TRON', 'TON', 'ZCASH', 'CARDANO'] as Family[];

function FamilyRow({ family, networks }: { family: Family; networks: string[] }) {
  const connectors = useXConnectors({ xChainType: family });
  const account = useXAccount({ xChainType: family });
  const { mutateAsync: connect, isPending } = useXConnect();
  const disconnect = useXDisconnect();
  const [err, setErr] = useState<string | null>(null);

  const unique = connectors.filter((c, i) => connectors.findIndex((d) => d.name === c.name) === i);
  const installed = unique.filter((c) => c.isInstalled);
  const list = installed.length ? installed : unique.slice(0, 3);
  const live = networks.length;

  return (
    <div className="holder__row">
      <div className="holder__top">
        <span>
          <span className="holder__fam">{FAMILY_LABEL[family] ?? family}</span>{' '}
          <span className="holder__chains">
            {live > 1 ? `${live} networks` : live === 1 ? chainName(networks[0]) : ''}
          </span>
        </span>
        {account.address && (
          <button className="link" onClick={() => disconnect({ xChainType: family }).catch(() => {})}>
            Disconnect
          </button>
        )}
      </div>
      {account.address ? (
        <div className="holder__addr" title={account.address}>
          {short(account.address, 8, 6)}
        </div>
      ) : (
        <div className="wallets">
          {list.length === 0 && <span className="note">No wallet found in this browser.</span>}
          {list.map((c) =>
            c.isInstalled || !c.installUrl ? (
              <button
                key={c.id}
                className="wallet"
                disabled={isPending}
                onClick={async () => {
                  setErr(null);
                  try {
                    await connect(c);
                  } catch (e) {
                    setErr(e instanceof Error ? e.message : 'Connection failed.');
                  }
                }}
              >
                {c.icon && <img src={c.icon} alt="" width={16} height={16} />}
                {c.name}
              </button>
            ) : (
              <a key={c.id} className="wallet wallet--install" href={c.installUrl} target="_blank" rel="noreferrer">
                Get {c.name}
              </a>
            ),
          )}
        </div>
      )}
      {err && <p className="row-error">{err}</p>}
    </div>
  );
}

export function HolderPanel({ registry, demo }: { registry?: Registry; demo: boolean }) {
  const [more, setMore] = useState(false);
  const byFamily: Partial<Record<Family, string[]>> = {};
  const live = new Set(registry?.tokens.map((t) => t.chainKey));
  for (const k of registry?.chainKeys ?? []) {
    const f = chainFamily(k);
    if (f && live.has(k)) (byFamily[f] ??= []).push(k);
  }

  return (
    <aside className="panel" aria-labelledby="holder">
      <h2 id="holder">Account holder</h2>
      <p className="panel__note">
        {demo
          ? 'Demo mode uses a sample wallet. Connecting is optional.'
          : 'Connect every wallet you have. Each one is scanned on all of its networks.'}
      </p>
      <div className="holder">
        {PRIMARY.map((f) => (
          <FamilyRow key={f} family={f} networks={byFamily[f] ?? []} />
        ))}
        {more && MORE.map((f) => <FamilyRow key={f} family={f} networks={byFamily[f] ?? []} />)}
      </div>
      <button className="link holder__more" onClick={() => setMore((m) => !m)} aria-expanded={more}>
        {more ? 'Fewer wallet types' : `More wallet types (${MORE.length})`}
      </button>
    </aside>
  );
}
