'use client';

import { useCallback, useEffect, useState } from 'react';
import { chainName, txUrl } from '@/lib/chains';
import { short } from '@/lib/format';
import { submitStatus } from '@/lib/sweep/api';
import { cancelSweep, resubmit, type Providers } from '@/lib/sweep/execute';
import { forgetPending, listPending, updatePending, type PendingSweep } from '@/lib/sweep/persistence';

/**
 * Returned items: sweeps that left a wallet and have not been seen filling.
 * Each can be re-handed to SODAX (idempotent /submit-tx) or cancelled for a
 * refund to the source network (/intents/cancel, signed by the same wallet).
 * Cancel is only offered while the intent is still open: the status row's
 * `intentCancelled` is not true and `relayedForRefundAt` is not set.
 */
function isOpen(p: Pick<PendingSweep, 'intentCancelled' | 'relayedForRefundAt'>) {
  return p.intentCancelled !== true && !p.relayedForRefundAt;
}

export function Returned({ providers }: { providers: Providers }) {
  const [items, setItems] = useState<PendingSweep[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<Record<string, { text: string; ok?: boolean }>>({});

  const refresh = useCallback(async () => {
    const list = listPending();
    setItems(list);
    for (const p of list) {
      try {
        const st = await submitStatus(p.txHash, p.srcChainKey);
        if (st.status === 'solved') {
          forgetPending(p.txHash);
          setMsg((m) => ({ ...m, [p.txHash]: { text: 'Filled. Cleared from this list.', ok: true } }));
        } else
          updatePending(p.txHash, {
            status: st.abandonedAt && st.status !== 'failed' ? 'abandoned' : st.status,
            intentCancelled: st.intentCancelled,
            relayedForRefundAt: st.relayedForRefundAt,
          });
      } catch {
        /* not known yet: leave it */
      }
    }
    setItems(listPending());
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (items.length === 0) return null;

  const act = async (p: PendingSweep, kind: 'retry' | 'cancel') => {
    setBusy(p.txHash);
    try {
      if (kind === 'retry') {
        await resubmit(p);
        setMsg((m) => ({ ...m, [p.txHash]: { text: 'Handed to SODAX again. Status updates on the next check.', ok: true } }));
      } else {
        // Re-check right before signing: never build a cancel for an intent that is no longer open.
        const st = await submitStatus(p.txHash, p.srcChainKey).catch(() => null);
        if (st) {
          updatePending(p.txHash, { intentCancelled: st.intentCancelled, relayedForRefundAt: st.relayedForRefundAt });
          if (!isOpen(st)) {
            setMsg((m) => ({
              ...m,
              [p.txHash]: {
                text: st.relayedForRefundAt
                  ? 'A refund was already relayed for this one. Nothing to cancel.'
                  : 'This intent is already cancelled. Nothing to cancel.',
              },
            }));
            return;
          }
        }
        const hash = await cancelSweep(p.srcChainKey, p.intent, providers);
        forgetPending(p.txHash);
        setMsg((m) => ({ ...m, [p.txHash]: { text: `Cancelled. Refund tx ${short(hash)} on ${chainName(p.srcChainKey)}.`, ok: true } }));
      }
    } catch (e) {
      setMsg((m) => ({ ...m, [p.txHash]: { text: e instanceof Error ? e.message : String(e) } }));
    } finally {
      setBusy(null);
      setItems(listPending());
    }
  };

  return (
    <section className="returned-box" aria-labelledby="returned-title">
      <div className="work__head">
        <div>
          <h2 id="returned-title" className="sheet-title">
            Returned items
          </h2>
          <span className="work__status">Sweeps that left your wallet and have not been seen filling yet.</span>
        </div>
        <button className="btn btn--small" onClick={refresh}>
          Check again
        </button>
      </div>
      <table className="items">
        <tbody>
          {items.map((p) => {
            const link = txUrl(p.srcChainKey, p.txHash);
            const m = msg[p.txHash];
            return (
              <tr key={p.txHash}>
                <td>
                  <b>{p.amount}</b> → {p.outSymbol}
                  <small style={{ display: 'block', color: 'var(--carbon-70)' }}>
                    {chainName(p.srcChainKey)} · {new Date(p.at).toLocaleString()} · status {p.status ?? 'unknown'}
                  </small>
                  {m && <p className={m.ok ? 'note note--ok' : 'row-error'}>{m.text}</p>}
                </td>
                <td className="r" style={{ whiteSpace: 'nowrap' }}>
                  {link && (
                    <a className="link" href={link} target="_blank" rel="noreferrer" style={{ marginRight: 12 }}>
                      Source tx
                    </a>
                  )}
                  <button className="btn btn--small" disabled={busy === p.txHash} onClick={() => act(p, 'retry')}>
                    Hand off again
                  </button>{' '}
                  {p.relayedForRefundAt ? (
                    <span className="note note--ok">Refund relayed {new Date(p.relayedForRefundAt).toLocaleString()}</span>
                  ) : p.intentCancelled === true ? (
                    <span className="note note--ok">Already cancelled</span>
                  ) : (
                    <button className="btn btn--small" disabled={busy === p.txHash} onClick={() => act(p, 'cancel')}>
                      Cancel for refund
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
