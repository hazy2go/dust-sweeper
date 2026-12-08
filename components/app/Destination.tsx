'use client';

import { chainFamily, chainName, chainSortKey, FAMILY_LABEL, looksLikeAddress } from '@/lib/chains';
import type { Registry, RegistryToken } from '@/lib/registry';
import type { Family } from '@/lib/chains';

export type Dest = { chainKey: string; token: string };

export function destinationChains(reg: Registry): string[] {
  const live = new Set(reg.tokens.map((t) => t.chainKey));
  return reg.chainKeys.filter((k) => live.has(k)).sort((a, b) => chainSortKey(a).localeCompare(chainSortKey(b)));
}

export function DestinationPicker({
  reg,
  dest,
  onChange,
  addresses,
  manual,
  onManual,
  disabled,
}: {
  reg: Registry;
  dest: Dest;
  onChange: (d: Dest) => void;
  addresses: Partial<Record<Family, string>>;
  manual: string;
  onManual: (v: string) => void;
  disabled?: boolean;
}) {
  const chains = destinationChains(reg);
  const tokens = reg.tokens.filter((t) => t.chainKey === dest.chainKey);
  const coins = tokens.filter((t) => !t.stock).sort((a, b) => a.symbol.localeCompare(b.symbol));
  const stocks = tokens.filter((t) => t.stock).sort((a, b) => a.symbol.localeCompare(b.symbol));
  const fam = chainFamily(dest.chainKey);
  const connected = fam ? addresses[fam] : undefined;
  const bad = !connected && manual.length > 0 && fam && !looksLikeAddress(fam, manual.trim());

  const byFamily = new Map<string, string[]>();
  for (const k of chains) {
    const f = FAMILY_LABEL[chainFamily(k) ?? ''] ?? 'Other';
    byFamily.set(f, [...(byFamily.get(f) ?? []), k]);
  }

  return (
    <div className="depositbar__to">
      <label>
        <span className="label">Deposit to</span>
        <br />
        <select
          value={dest.chainKey}
          disabled={disabled}
          onChange={(e) => {
            const k = e.target.value;
            const list = reg.tokens.filter((t) => t.chainKey === k);
            const pick = list.find((t) => t.symbol === 'USDC') ?? list.find((t) => !t.stock) ?? list[0];
            onChange({ chainKey: k, token: pick?.address ?? '' });
          }}
        >
          {[...byFamily.entries()].map(([f, ks]) => (
            <optgroup key={f} label={f}>
              {ks.map((k) => (
                <option key={k} value={k}>
                  {chainName(k)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label>
        <span className="label">As</span>
        <br />
        <select value={dest.token} disabled={disabled} onChange={(e) => onChange({ ...dest, token: e.target.value })}>
          <optgroup label="Tokens">
            {coins.map((t) => (
              <option key={t.address} value={t.address}>
                {t.symbol}
              </option>
            ))}
          </optgroup>
          {stocks.length > 0 && (
            <optgroup label={`Stocks & ETFs (${stocks.length})`}>
              {stocks.map((t) => (
                <option key={t.address} value={t.address}>
                  {t.symbol} · {t.name.replace(/\s*\((xStock|Robinhood Token)\)|\s*(xStock|Robinhood Token)$/i, '')}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </label>
      {!connected && (
        <label>
          <span className="label">
            {FAMILY_LABEL[fam ?? ''] ?? ''} address{bad ? ' · check it' : ''}
          </span>
          <br />
          <input
            className="addr-input"
            value={manual}
            disabled={disabled}
            onChange={(e) => onManual(e.target.value)}
            placeholder="Connect or paste"
            spellCheck={false}
            autoComplete="off"
            aria-invalid={bad || undefined}
          />
        </label>
      )}
    </div>
  );
}

export function destToken(reg: Registry, d: Dest): RegistryToken | undefined {
  return reg.tokens.find((t) => t.chainKey === d.chainKey && t.address === d.token);
}
