import { chainFamily, type Family } from '@/lib/chains';
import { SLIPPAGE_BPS } from '@/lib/fees';
import { api, apiRetry, ApiError, submitStatus } from './api';
import { signAndBroadcast, signTrustline, WalletDeclined, type BuiltTx } from './sign';
import { forgetPending, rememberPending, updatePending } from './persistence';

/**
 * One fragment, end to end, over the SODAX Swaps API (the submit-tx flow):
 *
 *   POST /quote             exact_input, with Just Sweep It's 15 bps partner fee (added by the proxy)
 *   GET  /deadline          hub clock + 10 minutes
 *   POST /allowance/check   source allowance, plus both recipients can receive
 *   POST /approve           { tx, resetTx? } when the allowance is short
 *   POST /trustline/build   when a Stellar or XRP recipient needs a trustline
 *   POST /intents           { tx, intent, relayData }, tx unsigned
 *        wallet signs tx on the source network
 *   POST /submit-tx         the backend relays, posts execution and wakes the solvers
 *   GET  /submit-tx/status  poll until solved | failed | abandonedAt set
 */

export type Phase =
  | 'queued'
  | 'switching'
  | 'quoting'
  | 'approving'
  | 'trustline'
  | 'building'
  | 'signing'
  | 'submitting'
  | 'relaying'
  | 'filling'
  | 'done'
  | 'failed'
  | 'watching';

export type SweepRequest = {
  id: string;
  symbol: string;
  srcChainKey: string;
  srcAddress: string;
  inputToken: string;
  rawAmount: string;
  dstChainKey: string;
  dstAddress: string;
  outputToken: string;
  outSymbol: string;
  outDecimals: number;
  amountLabel: string;
};

export type FragmentState = {
  id: string;
  phase: Phase;
  quotedOut?: string;
  srcTxHash?: string;
  hubTxHash?: string;
  fillTxHash?: string;
  intent?: Record<string, unknown>;
  error?: string;
  /** funds left the wallet: the intent can be cancelled for a refund */
  cancellable?: boolean;
};

export type Providers = (family: Family) => Promise<unknown>;

const NATIVE_EVM = new Set(['0x0000000000000000000000000000000000000000', '0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee']);
const SOLVE_TIMEOUT_MS = 10 * 60_000;
const POLL_MS = 3_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Wallet prompts one fragment can raise, for the pre-flight count. */
export function promptsFor(srcChainKey: string, inputToken: string): number {
  const fam = chainFamily(srcChainKey);
  if (fam === 'EVM') return NATIVE_EVM.has(inputToken.toLowerCase()) ? 1 : 2;
  if (fam === 'STELLAR') return 2;
  return 1;
}

function errText(e: unknown): string {
  if (e instanceof WalletDeclined) return e.message;
  if (e instanceof ApiError) {
    if (e.status === 429) return 'The SODAX API is rate limiting. Try this one again in a minute.';
    return e.message;
  }
  const m = e instanceof Error ? e.message : String(e);
  if (/insufficient|exceeds balance/i.test(m)) return 'Not enough balance to cover the amount plus network fees.';
  return m || 'Something went wrong.';
}

function humanQuoteError(e: unknown): string {
  const m = errText(e);
  if (/liquidity/i.test(m)) return 'No solver liquidity for this pair right now.';
  if (/too small|minimum/i.test(m)) return 'Too small to route across networks.';
  return `No quote: ${m}`;
}

export async function executeSweep(
  req: SweepRequest,
  providers: Providers,
  onPatch: (p: Partial<FragmentState>) => void,
  signal?: AbortSignal,
): Promise<Partial<FragmentState>> {
  const fam = chainFamily(req.srcChainKey);
  if (!fam) return { phase: 'failed', error: `Unknown network ${req.srcChainKey}.` };

  // 1. Quote
  onPatch({ phase: 'quoting' });
  let quoted: bigint;
  try {
    const q = await api<{ quotedAmount: string }>('quote', {
      method: 'POST',
      body: {
        tokenSrc: req.inputToken,
        tokenSrcChainKey: req.srcChainKey,
        tokenDst: req.outputToken,
        tokenDstChainKey: req.dstChainKey,
        amount: req.rawAmount,
        quoteType: 'exact_input',
      },
    });
    quoted = BigInt(q.quotedAmount);
  } catch (e) {
    return { phase: 'failed', error: humanQuoteError(e) };
  }
  if (quoted <= 0n) return { phase: 'failed', error: 'No solver liquidity for this pair right now.' };
  const minOut = (quoted * (10_000n - SLIPPAGE_BPS)) / 10_000n;
  onPatch({ quotedOut: quoted.toString() });

  let deadline: string;
  try {
    deadline = (await api<{ deadline: string }>('deadline', { search: { offsetSeconds: '600' } })).deadline;
  } catch (e) {
    return { phase: 'failed', error: `Could not reach the SODAX API (${errText(e)}).` };
  }

  const params = {
    srcChainKey: req.srcChainKey,
    dstChainKey: req.dstChainKey,
    inputToken: req.inputToken,
    outputToken: req.outputToken,
    inputAmount: req.rawAmount,
    minOutputAmount: minOut.toString(),
    deadline,
    allowPartialFill: false,
    srcAddress: req.srcAddress,
    dstAddress: req.dstAddress,
  };

  const srcProvider = await providers(fam);
  if (!srcProvider) return { phase: 'failed', error: 'The wallet for this network is not ready. Reconnect and retry.' };

  // 2. Allowance, approval, trustlines
  try {
    for (let round = 0; round < 3; round++) {
      const check = await api<{ valid: boolean; reason?: string; field?: string; message?: string }>('allowance/check', {
        method: 'POST',
        body: params,
      });
      if (check.valid) break;
      if (check.reason === 'allowance-insufficient') {
        onPatch({ phase: 'approving' });
        const a = await api<{ tx: BuiltTx; resetTx?: BuiltTx }>('approve', { method: 'POST', body: params });
        if (a.resetTx) await signAndBroadcast(fam, srcProvider, a.resetTx);
        await signAndBroadcast(fam, srcProvider, a.tx);
        continue;
      }
      if (check.reason && /trustline/.test(check.reason) && check.field) {
        const onDst = check.field === 'dstAddress';
        const chainKey = onDst ? req.dstChainKey : req.srcChainKey;
        const tfam = chainFamily(chainKey);
        if (!tfam || (chainKey !== 'stellar' && chainKey !== 'xrp')) throw new Error(check.message ?? check.reason);
        onPatch({ phase: 'trustline' });
        const built = await api<{ tx: BuiltTx }>('trustline/build', {
          method: 'POST',
          body: { chainKey, address: onDst ? req.dstAddress : req.srcAddress, token: onDst ? req.outputToken : req.inputToken },
        });
        await signTrustline(tfam, onDst ? await providers(tfam) : srcProvider, built.tx);
        continue;
      }
      throw new Error(check.message ?? `This sweep cannot be delivered as built (${check.reason ?? 'unknown reason'}).`);
    }
  } catch (e) {
    return { phase: 'failed', error: errText(e) };
  }

  // 3. Build the intent
  onPatch({ phase: 'building' });
  let built: { tx: BuiltTx; intent: Record<string, unknown>; relayData: { payload: string } | string };
  try {
    built = await api('intents', { method: 'POST', body: params });
  } catch (e) {
    return { phase: 'failed', error: `Could not build the sweep (${errText(e)}).` };
  }
  onPatch({ intent: built.intent });

  // 4. Sign on the source network
  onPatch({ phase: 'signing' });
  let txHash: string;
  try {
    txHash = await signAndBroadcast(fam, srcProvider, built.tx);
  } catch (e) {
    return { phase: 'failed', error: errText(e) };
  }
  onPatch({ srcTxHash: txHash, cancellable: true });

  const relayData = typeof built.relayData === 'string' ? built.relayData : built.relayData.payload;
  const submit = {
    txHash,
    srcChainKey: req.srcChainKey,
    walletAddress: req.srcAddress, // the source signer
    intent: built.intent,
    relayData, // the payload string, not the { address, payload } object
  };
  rememberPending({ ...submit, symbol: req.symbol, amount: req.amountLabel, outSymbol: req.outSymbol, at: Date.now() });

  // 5. Hand it to the backend
  onPatch({ phase: 'submitting' });
  try {
    await apiRetry('submit-tx', { method: 'POST', body: submit });
  } catch (e) {
    return {
      phase: 'failed',
      cancellable: true,
      error: `Sent, but SODAX did not take the hand-off (${errText(e)}). Your funds are safe: retry from Recovery, or cancel for a refund.`,
    };
  }

  // 6. Watch it fill
  onPatch({ phase: 'relaying' });
  const until = Date.now() + SOLVE_TIMEOUT_MS;
  let filling = false;
  while (Date.now() < until) {
    if (signal?.aborted) return { phase: 'watching' };
    try {
      const st = await submitStatus(txHash, req.srcChainKey);
      if (st.hubTxHash) onPatch({ hubTxHash: st.hubTxHash });
      if (!filling && (st.status === 'posting_execution' || st.status === 'posted_execution')) {
        filling = true;
        onPatch({ phase: 'filling' });
      }
      if (st.status === 'solved') {
        forgetPending(txHash);
        return { phase: 'done', fillTxHash: st.fillTxHash, cancellable: false };
      }
      if (st.status === 'failed' || st.abandonedAt) {
        const open = st.intentCancelled !== true && !st.relayedForRefundAt;
        updatePending(txHash, {
          status: st.status === 'failed' ? 'failed' : 'abandoned',
          intentCancelled: st.intentCancelled,
          relayedForRefundAt: st.relayedForRefundAt,
        });
        return {
          phase: 'failed',
          cancellable: open,
          error:
            st.userMessage ??
            (st.relayedForRefundAt
              ? 'SODAX gave up on this one and has already relayed a refund to the source network.'
              : st.status === 'failed'
                ? 'The solvers could not fill this one. Cancel it for a refund.'
                : 'SODAX stopped processing this one and flagged it for manual review. Cancel it for a refund.'),
        };
      }
      updatePending(txHash, { status: st.status });
    } catch {
      /* a polling blip is not a failed sweep */
    }
    await sleep(POLL_MS);
  }
  return { phase: 'watching', error: 'Taking longer than usual. It keeps going without this page; check Recovery later.' };
}

/** POST /intents/cancel, signed by the intent's creator on the source network. */
export async function cancelSweep(srcChainKey: string, intent: Record<string, unknown>, providers: Providers): Promise<string> {
  const fam = chainFamily(srcChainKey);
  if (!fam) throw new Error('Unknown network.');
  const { tx } = await api<{ tx: BuiltTx }>('intents/cancel', { method: 'POST', body: { srcChainKey, intent } });
  return signAndBroadcast(fam, await providers(fam), tx);
}

/** Re-send a stored submit-tx body (idempotent), for sweeps whose hand-off failed. */
export async function resubmit(p: { txHash: string; srcChainKey: string; walletAddress: string; intent: unknown; relayData: string }) {
  await apiRetry('submit-tx', { method: 'POST', body: p });
}
