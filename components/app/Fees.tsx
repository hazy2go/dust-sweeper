'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { chainFamily, chainName, txUrl, type Family } from '@/lib/chains';
import { PARTNER_ADDRESS, PARTNER_FEE_BPS } from '@/lib/fees';
import { amt, fromUnits, short, usd } from '@/lib/format';
import type { Registry, RegistryToken } from '@/lib/registry';
import type { SweepRequest } from '@/lib/sweep/execute';
import { useAddresses, useProviderBridge, useRegistry } from './hooks';
import { HolderPanel } from './HolderPanel';

type Summary = {
  receiver: string;
  feeByInputToken: Record<string, string>;
  volumeByOutputToken: Record<string, string>;
};

/** Hub-asset address -> a token that maps to it (same decimals; prefer the Sonic listing). */
function hubIndex(reg: Registry) {
  const m = new Map<string, RegistryToken>();
  for (const t of reg.tokens) {
    const k = t.hubAsset?.toLowerCase();
    if (!k) continue;
    if (!m.has(k) || t.chainKey === 'sonic') m.set(k, t);
    if (t.chainKey === 'sonic') m.set(t.address.toLowerCase(), t);
  }
  return m;
}

type Line = { key: string; token?: RegistryToken; amount: number; usd: number | null };

function lines(raw: Record<string, string>, idx: Map<string, RegistryToken>): Line[] {
  return Object.entries(raw)
    .map(([key, v]) => {
      const token = idx.get(key.toLowerCase());
      const amount = token ? fromUnits(v, token.decimals) : 0;
      return { key, token, amount, usd: token?.priceUsd != null ? amount * token.priceUsd : null };
    })
    .sort((a, b) => (b.usd ?? -1) - (a.usd ?? -1));
}

const sdk = () => import('@/lib/hub/sdk');

function asReq(srcChainKey: string): SweepRequest {
  return { srcChainKey } as SweepRequest;
}

export function Fees() {
  const reg = useRegistry();
  const addresses = useAddresses();
  const { providers, ensureNetwork } = useProviderBridge();

  const summary = useQuery<Summary>({
    queryKey: ['partner-summary'],
    queryFn: async () => {
      const r = await fetch(`/api/sodax/be/partners/${PARTNER_ADDRESS}/summary`);
      const j = await r.json();
      if (!r.ok) throw new Error(j?.message ?? 'Summary unavailable.');
      return (j?.data ?? j) as Summary;
    },
    staleTime: 60_000,
  });

  const idx = useMemo(() => (reg.data ? hubIndex(reg.data) : null), [reg.data]);
  const fees = summary.data && idx ? lines(summary.data.feeByInputToken, idx) : [];
  const volume = summary.data && idx ? lines(summary.data.volumeByOutputToken, idx) : [];
  const feeTotal = fees.reduce((s, l) => s + (l.usd ?? 0), 0);
  const volTotal = volume.reduce((s, l) => s + (l.usd ?? 0), 0);

  const evm = addresses.EVM;
  const isPartner = !!evm && evm.toLowerCase() === PARTNER_ADDRESS.toLowerCase();

  return (
    <div className="app__body">
      <HolderPanel registry={reg.data} demo={false} />
      <main className="statement">
        <section aria-labelledby="earned">
          <div>
            <h1 id="earned" className="sheet-title">
              Fee statement
            </h1>
            <p className="note">
              Every sweep pays a {PARTNER_FEE_BPS / 100}% partner fee to{' '}
              <span className="mono" title={PARTNER_ADDRESS}>
                {short(PARTNER_ADDRESS, 8, 6)}
              </span>{' '}
              on Sonic. Totals come from the SODAX partner summary and are priced with the SODAX oracle.
            </p>
          </div>
          {summary.isPending || reg.isPending ? (
            <p className="loading">Reading the partner summary…</p>
          ) : summary.isError || reg.isError ? (
            <p className="note note--err">
              The partner summary did not load.{' '}
              <button className="link" onClick={() => summary.refetch()}>
                Try again
              </button>
            </p>
          ) : (
            <>
              <div className="kv">
                <div>
                  <span className="label">Fees earned</span>
                  <span className="num">{usd(feeTotal)}</span>
                </div>
                <div>
                  <span className="label">Volume delivered</span>
                  <span className="num">{usd(volTotal)}</span>
                </div>
                <div>
                  <span className="label">Fee tokens</span>
                  <span className="num">{fees.length}</span>
                </div>
              </div>
              {fees.length === 0 ? (
                <p className="note">No fees yet. The first sweep through this app starts the statement.</p>
              ) : (
                <table className="items">
                  <thead>
                    <tr>
                      <th scope="col">Fee token</th>
                      <th scope="col" className="r">
                        Amount
                      </th>
                      <th scope="col" className="r">
                        Value
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {fees.map((l) => (
                      <tr key={l.key}>
                        <td>
                          <b>{l.token?.symbol ?? short(l.key)}</b>{' '}
                          <small style={{ color: 'var(--carbon-70)' }}>
                            {l.token ? `paid from ${chainName(l.token.chainKey)}` : 'unknown hub asset'}
                          </small>
                        </td>
                        <td className="r">
                          <span className="num">{l.token ? amt(l.amount) : '—'}</span>
                        </td>
                        <td className="r">
                          <span className="num">{usd(l.usd)}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
        </section>

        <ClaimSection isPartner={isPartner} evm={evm} providers={providers} ensure={ensureNetwork} />
        <HubRecovery reg={reg.data} addresses={addresses} providers={providers} ensure={ensureNetwork} />
      </main>
    </div>
  );
}

type Bridge = ReturnType<typeof useProviderBridge>;

function ClaimSection({
  isPartner,
  evm,
  providers,
  ensure,
}: {
  isPartner: boolean;
  evm?: string;
  providers: Bridge['providers'];
  ensure: Bridge['ensureNetwork'];
}) {
  const claimable = useQuery({
    queryKey: ['claimable', PARTNER_ADDRESS],
    enabled: isPartner,
    queryFn: async () => {
      const m = await sdk();
      const [bal, prefs] = await Promise.all([m.claimableFees(PARTNER_ADDRESS), m.feePreferences(PARTNER_ADDRESS)]);
      return { bal: bal.filter((b) => b.balance > 0n), prefs };
    },
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<{ text: string; ok?: boolean } | null>(null);

  const prefs = claimable.data?.prefs as { outputToken?: string; dstChain?: string; dstAddress?: string } | undefined;
  const hasPref = !!prefs?.outputToken && !/^0x0{40}$/i.test(prefs.outputToken);

  const run = async (label: string, fn: () => Promise<string | void>) => {
    setBusy(label);
    setNote(null);
    try {
      await ensure(asReq('sonic'), () => {});
      const res = await fn();
      setNote({ text: res ? `Sent: ${short(res)}` : 'Done.', ok: true });
      claimable.refetch();
    } catch (e) {
      setNote({ text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <section aria-labelledby="claim">
      <div>
        <h2 id="claim" className="sheet-title">
          Claim
        </h2>
        <p className="note">
          Fees sit on the Sonic hub until the partner wallet converts them. There is no HTTP endpoint for this, so this
          section (and hub recovery below) loads the SODAX SDK on demand.
        </p>
      </div>
      {!evm ? (
        <p className="note">Connect the partner wallet (EVM) on the left to claim.</p>
      ) : !isPartner ? (
        <p className="note">
          The connected EVM wallet <span className="mono">{short(evm)}</span> is not the partner wallet. Only{' '}
          <span className="mono">{short(PARTNER_ADDRESS)}</span> can claim.
        </p>
      ) : claimable.isPending ? (
        <p className="loading">Reading claimable balances on Sonic…</p>
      ) : claimable.isError ? (
        <p className="note note--err">{(claimable.error as Error).message}</p>
      ) : (
        <>
          <p className="note">
            {hasPref
              ? `Claims convert and deliver to ${short(prefs?.dstAddress)} on ${chainName(String(prefs?.dstChain ?? ''))}.`
              : 'No delivery preference is set yet. Set one first: fees convert to USDC on Sonic and land in the partner wallet.'}
          </p>
          {!hasPref && (
            <button
              className="btn btn--small"
              disabled={!!busy}
              onClick={() =>
                run('pref', async () => {
                  const m = await sdk();
                  const usdc = (await fetch('/api/registry').then((r) => r.json())).tokens.find(
                    (t: RegistryToken) => t.chainKey === 'sonic' && t.symbol === 'USDC',
                  );
                  if (!usdc) throw new Error('USDC on Sonic is not in the registry.');
                  await m.setFeeDestination(
                    PARTNER_ADDRESS as `0x${string}`,
                    { chainKey: 'sonic' as never, token: usdc.address, address: PARTNER_ADDRESS },
                    await providers('EVM' as Family),
                  );
                })
              }
            >
              Set delivery: USDC on Sonic
            </button>
          )}
          {claimable.data.bal.length === 0 ? (
            <p className="note">Nothing to claim right now.</p>
          ) : (
            <table className="items">
              <tbody>
                {claimable.data.bal.map((b) => (
                  <tr key={b.address}>
                    <td>
                      <b>{b.symbol}</b>
                    </td>
                    <td className="r">
                      <span className="num">{amt(fromUnits(b.balance, b.decimal))}</span>
                    </td>
                    <td className="r">
                      <button
                        className="btn btn--small"
                        disabled={!hasPref || !!busy}
                        onClick={() =>
                          run(b.address, async () =>
                            (await sdk()).claimFee(PARTNER_ADDRESS as `0x${string}`, b, await providers('EVM' as Family)),
                          )
                        }
                      >
                        {busy === b.address ? 'Claiming…' : 'Claim'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
      {note && <p className={note.ok ? 'note note--ok' : 'note note--err'}>{note.text}</p>}
    </section>
  );
}

type Found = Awaited<ReturnType<Awaited<ReturnType<typeof sdk>>['fetchStranded']>>[number];

function HubRecovery({
  reg,
  addresses,
  providers,
  ensure,
}: {
  reg?: Registry;
  addresses: Partial<Record<Family, string>>;
  providers: Bridge['providers'];
  ensure: Bridge['ensureNetwork'];
}) {
  const [found, setFound] = useState<Found[] | null>(null);
  const [scanning, setScanning] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, { text: string; ok?: boolean }>>({});

  const connected = Object.keys(addresses).length > 0;

  const scan = async () => {
    if (!reg) return;
    setScanning(true);
    setErrors([]);
    const m = await sdk();
    const live = new Set(reg.tokens.map((t) => t.chainKey));
    const jobs = reg.chainKeys
      .filter((k) => live.has(k) && k !== 'sonic')
      .flatMap((k) => {
        const fam = chainFamily(k);
        const addr = fam ? addresses[fam] : undefined;
        return addr ? [{ k, addr }] : [];
      });
    const out: Found[] = [];
    const errs: string[] = [];
    await Promise.all(
      jobs.map(({ k, addr }) =>
        m
          .fetchStranded(k as never, addr)
          .then((r) => out.push(...r))
          .catch(() => errs.push(chainName(k))),
      ),
    );
    setFound(out);
    setErrors(errs);
    setScanning(false);
  };

  return (
    <section aria-labelledby="hub">
      <div>
        <h2 id="hub" className="sheet-title">
          Hub recovery
        </h2>
        <p className="note">
          If a sweep&rsquo;s deposit reached the Sonic hub but never became an intent, the funds wait in your hub
          wallet. This checks every connected wallet on every network and sends anything found back where it came from.
          Unfilled intents are handled on the sweeper page instead (cancel for refund).
        </p>
      </div>
      {!connected ? (
        <p className="note">Connect a wallet on the left to check its hub wallet.</p>
      ) : (
        <div>
          <button className="btn btn--small" onClick={scan} disabled={scanning || !reg}>
            {scanning ? 'Checking the hub…' : found ? 'Check again' : 'Check the hub'}
          </button>
        </div>
      )}
      {found && found.length === 0 && <p className="note note--ok">Nothing stranded. Every deposit made it through.</p>}
      {errors.length > 0 && <p className="note note--err">Could not check {errors.join(', ')}.</p>}
      {found && found.length > 0 && (
        <table className="items">
          <tbody>
            {found.map((f) => {
              const id = `${f.chainKey}:${f.bal.spokeTokenAddress}`;
              const n = notes[id];
              return (
                <tr key={id}>
                  <td>
                    <b>{f.bal.symbol}</b> <small style={{ color: 'var(--carbon-70)' }}>from {chainName(f.chainKey)}</small>
                    {n && <p className={n.ok ? 'note note--ok' : 'row-error'}>{n.text}</p>}
                  </td>
                  <td className="r">
                    <span className="num">{amt(fromUnits(f.bal.balance, f.bal.decimal))}</span>
                  </td>
                  <td className="r">
                    <button
                      className="btn btn--small"
                      disabled={!!busy}
                      onClick={async () => {
                        setBusy(id);
                        try {
                          await ensure(asReq(f.chainKey), () => {});
                          const fam = chainFamily(f.chainKey) as Family;
                          const hash = await (await sdk()).withdrawStranded(f, await providers(fam));
                          const link = txUrl(f.chainKey, hash);
                          setNotes((s) => ({ ...s, [id]: { text: `Sent home: ${short(hash)}${link ? '' : ''}`, ok: true } }));
                        } catch (e) {
                          setNotes((s) => ({ ...s, [id]: { text: e instanceof Error ? e.message : String(e) } }));
                        } finally {
                          setBusy(null);
                        }
                      }}
                    >
                      {busy === id ? 'Sending…' : 'Send home'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
