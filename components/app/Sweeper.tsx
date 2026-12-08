'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { chainFamily, chainLogo, chainName, chainSortKey, txUrl, type Family } from '@/lib/chains';
import { demoFragments, DEMO_ADDRESSES } from '@/lib/demo';
import { amt, fromUnits, short, usd } from '@/lib/format';
import type { Fragment } from '@/lib/balances';
import type { Registry } from '@/lib/registry';
import { promptsFor, type FragmentState, type SweepRequest } from '@/lib/sweep/execute';
import { useQueue } from '@/lib/sweep/queue';
import { Stamp } from '@/components/Stamp';
import { useAddresses, useProviderBridge, useRegistry, useScan } from './hooks';
import { HolderPanel } from './HolderPanel';
import { DestinationPicker, destToken, type Dest } from './Destination';
import { Returned } from './Returned';

const PHASE_LABEL: Record<FragmentState['phase'], string> = {
  queued: 'Queued',
  switching: 'Switch network',
  quoting: 'Quoting',
  approving: 'Approve in wallet',
  trustline: 'Trustline in wallet',
  building: 'Building',
  signing: 'Sign in wallet',
  submitting: 'Handing off',
  relaying: 'Relaying',
  filling: 'Filling',
  done: 'Cleared',
  failed: 'Returned',
  watching: 'Still filling',
};

function StateMark({ s }: { s?: FragmentState }) {
  if (!s) return null;
  const cls =
    s.phase === 'done'
      ? 'state state--done'
      : s.phase === 'failed'
        ? 'state state--failed'
        : s.phase === 'queued'
          ? 'state state--queued'
          : s.phase === 'watching'
            ? 'state state--watching'
            : 'state state--live';
  return <span className={cls}>{PHASE_LABEL[s.phase]}</span>;
}

function TokenCell({ f }: { f: Fragment }) {
  const logo = chainLogo(f.chainKey);
  return (
    <div className="tok">
      <span className="tok__chain">{logo && <img src={logo} alt="" width={26} height={26} />}</span>
      <span>
        <b>{f.token.symbol}</b>
        {f.token.stock && <span className="pill pill--stock">Stock</span>}
        <small>
          {chainName(f.chainKey)} · {f.token.name}
        </small>
      </span>
    </div>
  );
}

export function Sweeper({ demo }: { demo: boolean }) {
  const reg = useRegistry();
  const live = useAddresses();
  const addresses = demo ? { ...DEMO_ADDRESSES, ...live } : live;
  const scan = useScan(demo ? undefined : reg.data, live);
  const { providers, ensureNetwork } = useProviderBridge();
  const q = useQueue();

  const fragments: Fragment[] = useMemo(() => {
    if (!reg.data) return [];
    const list = demo ? demoFragments(reg.data) : (scan.data?.fragments ?? []);
    return [...list].sort(
      (a, b) => chainSortKey(a.chainKey).localeCompare(chainSortKey(b.chainKey)) || (b.usd ?? 0) - (a.usd ?? 0),
    );
  }, [demo, reg.data, scan.data]);

  const [dest, setDest] = useState<Dest | null>(null);
  const [manual, setManual] = useState('');
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [showDust, setShowDust] = useState(false);
  const [teller, setTeller] = useState(false);

  useEffect(() => {
    if (reg.data && !dest) {
      const usdc = reg.data.tokens.find((t) => t.chainKey === '0x2105.base' && t.symbol === 'USDC');
      const t = usdc ?? reg.data.tokens[0];
      if (t) setDest({ chainKey: t.chainKey, token: t.address });
    }
  }, [reg.data, dest]);

  useEffect(() => {
    if (!teller) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setTeller(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [teller]);

  // Default selection: everything worth sweeping. Reset when the scan changes.
  const fragKey = fragments.map((f) => f.id).join(',');
  useEffect(() => setPicked(null), [fragKey]);
  const selected = picked ?? new Set(fragments.filter((f) => f.verdict === 'sweep').map((f) => f.id));

  const out = reg.data && dest ? destToken(reg.data, dest) : undefined;
  const dstFam = dest ? chainFamily(dest.chainKey) : undefined;
  const dstAddress = (dstFam && addresses[dstFam]) || manual.trim();

  const visible = fragments.filter((f) => showDust || f.verdict === 'sweep' || selected.has(f.id) || q.states[f.id]);
  const hidden = fragments.length - visible.length;
  const isSame = (f: Fragment) => !!dest && f.chainKey === dest.chainKey && f.token.address === dest.token;
  const chosen = fragments.filter((f) => selected.has(f.id) && !isSame(f));

  const gross = chosen.reduce((s, f) => s + (f.usd ?? 0), 0);
  const fees = chosen.reduce((s, f) => s + f.feeUsd, 0);
  const net = Math.max(0, gross - fees);
  const prompts = chosen.reduce((s, f) => s + promptsFor(f.chainKey, f.token.address), 0);
  const evmChains = new Set(chosen.filter((f) => chainFamily(f.chainKey) === 'EVM').map((f) => f.chainKey));
  const families = new Set(chosen.map((f) => chainFamily(f.chainKey)));

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  };

  const ready = chosen.length > 0 && !!out && !!dstAddress && !q.running;

  const run = () => {
    if (!out || !dest) return;
    const reqs: SweepRequest[] = chosen.map((f) => ({
      id: f.id,
      symbol: f.token.symbol,
      srcChainKey: f.chainKey,
      srcAddress: addresses[chainFamily(f.chainKey) as Family] ?? '',
      inputToken: f.token.address,
      rawAmount: f.rawAmount,
      dstChainKey: dest.chainKey,
      dstAddress,
      outputToken: out.address,
      outSymbol: out.symbol,
      outDecimals: out.decimals,
      amountLabel: `${amt(f.amount)} ${f.token.symbol}`,
    }));
    setTeller(false);
    if (demo) q.startDemo(reqs);
    else q.start(reqs, providers, ensureNetwork);
  };

  const done = q.order.filter((id) => q.states[id]?.phase === 'done').length;
  const failed = q.order.filter((id) => q.states[id]?.phase === 'failed').length;
  const total = q.order.length;
  const finished = total > 0 && !q.running;
  const anyConnected = Object.keys(live).length > 0;

  let body: React.ReactNode;
  if (reg.isError) {
    body = (
      <div className="empty">
        <h3>The token list did not load.</h3>
        <p>Just Sweep It reads every network and token from the SODAX API, and it did not answer. Nothing was sent.</p>
        <button className="btn" onClick={() => reg.refetch()}>
          Try again
        </button>
      </div>
    );
  } else if (!reg.data) {
    body = <p className="loading">Reading networks and tokens from the SODAX API…</p>;
  } else if (!demo && !anyConnected) {
    body = (
      <div className="empty">
        <h3>Connect a wallet to fill in the ticket.</h3>
        <p>
          Connect as many as you like: one EVM wallet covers all {reg.data.chainKeys.filter((k) => chainFamily(k) === 'EVM').length}{' '}
          EVM networks, and Solana, Sui, Stellar, XRP, Bitcoin, NEAR and the rest each scan their own. Nothing is signed
          until you endorse the ticket.
        </p>
        <Link className="btn" href="/sweep?demo=1">
          Or run the demo with a sample wallet
        </Link>
      </div>
    );
  } else if (!demo && scan.isPending) {
    body = <p className="loading">Scanning {Object.keys(live).length} wallet{Object.keys(live).length > 1 ? 's' : ''} across every network…</p>;
  } else if (!demo && scan.isError) {
    body = (
      <div className="empty">
        <h3>The scan did not finish.</h3>
        <p>{scan.error instanceof Error ? scan.error.message : 'Unknown error.'}</p>
        <button className="btn" onClick={() => scan.refetch()}>
          Scan again
        </button>
      </div>
    );
  } else if (fragments.length === 0) {
    body = (
      <div className="empty">
        <h3>Nothing to sweep. Clean wallet.</h3>
        <p>
          We checked {scan.data?.scanned.length ?? 0} networks and found no SODAX-swappable balances. Connect another
          wallet type on the left to check more.
        </p>
      </div>
    );
  } else {
    body = (
      <>
        {total > 0 && (
          <div className="progressline" aria-live="polite">
            <span className="label">
              {q.running ? `Clearing ${done + failed + 1} of ${total}` : `${done} cleared · ${failed} returned`}
            </span>
            <span className="progressline__bar">
              <span style={{ width: `${((done + failed) / total) * 100}%` }} />
            </span>
            {finished && (
              <button className="btn btn--small" onClick={() => q.reset()}>
                New ticket
              </button>
            )}
          </div>
        )}
        <div className="items-wrap">
        <table className="items">
          <thead>
            <tr>
              <th scope="col" style={{ width: 36 }}>
                <span className="visually-hidden">Include</span>
              </th>
              <th scope="col">Fragment</th>
              <th scope="col" className="r hide-xs">
                Amount
              </th>
              <th scope="col" className="r">
                Value
              </th>
              <th scope="col" className="r hide-sm">
                Est. cost
              </th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((f) => {
              const s = q.states[f.id];
              const same = isSame(f);
              const on = selected.has(f.id) && !same;
              const link = s?.srcTxHash && s.srcTxHash !== 'demo' ? txUrl(f.chainKey, s.srcTxHash) : undefined;
              return (
                <tr key={f.id} className={on ? '' : 'off'}>
                  <td>
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={q.running || same}
                      onChange={() => toggle(f.id)}
                      aria-label={`Include ${f.token.symbol} on ${chainName(f.chainKey)}`}
                    />
                  </td>
                  <td>
                    <TokenCell f={f} />
                    {same && <p className="row-error" style={{ color: 'var(--form)' }}>Already the deposit token.</p>}
                  </td>
                  <td className="r hide-xs">
                    <span className="num">{amt(f.amount)}</span>
                  </td>
                  <td className="r">
                    <span className="num">{usd(f.usd)}</span>
                    {f.verdict === 'dust' && <span className="pill pill--dust">dust</span>}
                    {f.verdict === 'unpriced' && <span className="pill pill--dust">no price</span>}
                  </td>
                  <td className="r hide-sm">
                    <span className="num" style={{ color: 'var(--carbon-70)' }}>
                      {usd(f.feeUsd)}
                    </span>
                  </td>
                  <td>
                    <StateMark s={s} />
                    {s?.quotedOut && out && s.phase !== 'failed' && (
                      <div className="row-links mono">
                        ≈ {amt(fromUnits(s.quotedOut, out.decimals))} {out.symbol}
                      </div>
                    )}
                    {s?.error && <p className="row-error">{s.error}</p>}
                    {(link || s?.fillTxHash) && (
                      <div className="row-links">
                        {link && (
                          <a href={link} target="_blank" rel="noreferrer">
                            Source tx
                          </a>
                        )}
                        {s?.fillTxHash && dest && txUrl(dest.chainKey, s.fillTxHash) && (
                          <a href={txUrl(dest.chainKey, s.fillTxHash)} target="_blank" rel="noreferrer">
                            Fill tx
                          </a>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
        {hidden > 0 && (
          <p className="dustline note">
            {hidden} fragment{hidden > 1 ? 's' : ''} held back as dust (fees would take most of it) or unpriced.{' '}
            <button className="link" onClick={() => setShowDust(true)}>
              Show them
            </button>
          </p>
        )}
        {!demo && scan.data && scan.data.errors.length > 0 && (
          <p className="dustline note note--err">
            Could not read {scan.data.errors.map((e) => chainName(e.chainKey)).join(', ')}. The rest of the ticket is
            complete.{' '}
            <button className="link" onClick={() => scan.refetch()}>
              Rescan
            </button>
          </p>
        )}
        {finished && done > 0 && (
          <div className="cleared">
            <Stamp size={140} className="thunk" date={`${done} OF ${total}`} word="CLEARED" />
            <p className="note">
              {done} fragment{done > 1 ? 's' : ''} landed as {out?.symbol} on {dest && chainName(dest.chainKey)}.
              {failed > 0 && ` ${failed} came back; the reason is on each row.`}
            </p>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="app__body">
      <HolderPanel registry={reg.data} demo={demo} />
      <main className="work" id="ticket">
        <div className="work__head">
          <div>
            <h1 className="sheet-title">{demo ? 'Sample ticket' : 'Your ticket'}</h1>
            <span className="work__status">
              {fragments.length > 0
                ? `${fragments.length} fragments on ${new Set(fragments.map((f) => f.chainKey)).size} networks`
                : 'Fragments appear here after the scan'}
            </span>
          </div>
          {!demo && anyConnected && !scan.isPending && (
            <button className="btn btn--small" onClick={() => scan.refetch()} disabled={scan.isFetching || q.running}>
              {scan.isFetching ? 'Scanning…' : 'Rescan'}
            </button>
          )}
        </div>
        {demo && (
          <div className="banner banner--demo" role="note">
            <span>
              <b>Demo.</b> Real SODAX tokens and prices, made-up balances. Nothing is quoted, signed or sent.
            </span>
            <Link href="/sweep" className="link">
              Use my wallets
            </Link>
          </div>
        )}
        {body}
        {!demo && <Returned providers={providers} />}
      </main>

      {reg.data && dest && fragments.length > 0 && (
        <div className="depositbar">
          <DestinationPicker
            reg={reg.data}
            dest={dest}
            onChange={setDest}
            addresses={addresses}
            manual={manual}
            onManual={setManual}
            disabled={q.running}
          />
          <span />
          <div className="depositbar__nums">
            <div>
              <span className="label">Value</span>
              <span className="num">{usd(gross)}</span>
            </div>
            <div>
              <span className="label">Est. fees</span>
              <span className="num">−{usd(fees)}</span>
            </div>
            <div>
              <span className="label">Net deposit</span>
              <span className="num big">≈ {usd(net)}</span>
            </div>
          </div>
          <button className="btn btn--solid" disabled={!ready} onClick={() => setTeller(true)}>
            {q.running ? 'Clearing…' : `Sweep ${chosen.length}`}
          </button>
        </div>
      )}

      {teller && out && dest && (
        <div className="teller-backdrop" role="dialog" aria-modal="true" aria-labelledby="teller-title" onClick={() => setTeller(false)}>
          <div className="teller" onClick={(e) => e.stopPropagation()}>
            <div className="teller__head">
              <h2 id="teller-title">Before you sign</h2>
            </div>
            <div className="teller__body">
              <div className="teller__plan">
                <div>
                  <span>Fragments</span>
                  <span className="num">
                    {chosen.length} on {new Set(chosen.map((f) => f.chainKey)).size} networks
                  </span>
                </div>
                <div>
                  <span>Deposit</span>
                  <span className="num">
                    {out.symbol} on {chainName(dest.chainKey)}
                  </span>
                </div>
                <div>
                  <span>To</span>
                  <span className="num" title={dstAddress}>
                    {short(dstAddress, 8, 6)}
                  </span>
                </div>
                <div>
                  <span>Value · est. fees</span>
                  <span className="num">
                    {usd(gross)} · −{usd(fees)}
                  </span>
                </div>
                <div>
                  <span>
                    <b>Net deposit, estimated</b>
                  </span>
                  <span className="num">
                    <b>≈ {usd(net)}</b>
                  </span>
                </div>
              </div>
              <p className="note">
                {demo ? (
                  'Demo: the queue runs on a timer. No wallet opens.'
                ) : (
                  <>
                    Expect up to <b>{prompts} wallet prompts</b> across {families.size} wallet
                    {families.size > 1 ? 's' : ''}
                    {evmChains.size > 1 ? `, and ${evmChains.size - 1} EVM network switches` : ''}. Each fragment is
                    quoted fresh right before you sign it, with 0.5% slippage protection. Declining one skips it; the rest
                    carry on.
                  </>
                )}
              </p>
            </div>
            <div className="teller__foot">
              <button className="btn btn--ghost" onClick={() => setTeller(false)}>
                Back
              </button>
              <button className="btn btn--solid" onClick={run} autoFocus>
                {demo ? 'Run the demo' : 'Endorse and sweep'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
