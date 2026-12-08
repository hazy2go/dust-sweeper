/**
 * Sweeps that left the wallet survive a closed tab. Each record is written
 * right after the source transaction is broadcast, before /submit-tx, as the
 * API guide asks: it holds the exact submit body (Solana commits only a hash
 * of the relay payload, so the bytes must be kept) and the intent struct that
 * /intents/cancel needs to build a refund. Nothing sensitive: no keys.
 */

export type PendingSweep = {
  txHash: string;
  srcChainKey: string;
  walletAddress: string;
  intent: Record<string, unknown>;
  relayData: string;
  symbol: string;
  amount: string;
  outSymbol: string;
  at: number;
  /** last status the app saw */
  status?: string;
  /** from /submit-tx/status: an on-chain INTENT_CANCELLED event exists */
  intentCancelled?: boolean;
  /** from /submit-tx/status: the expired swap was already relayed for refund */
  relayedForRefundAt?: string;
};

const KEY = 'justsweepit:pending:v2';

function readAll(): Record<string, PendingSweep> {
  if (typeof window === 'undefined') return {};
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}

function writeAll(all: Record<string, PendingSweep>) {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* storage blocked: the sweep still proceeds */
  }
}

export function rememberPending(p: PendingSweep) {
  const all = readAll();
  all[p.txHash] = p;
  writeAll(all);
}

export function updatePending(txHash: string, patch: Partial<PendingSweep>) {
  const all = readAll();
  if (all[txHash]) {
    all[txHash] = { ...all[txHash], ...patch };
    writeAll(all);
  }
}

export function forgetPending(txHash: string) {
  const all = readAll();
  delete all[txHash];
  writeAll(all);
}

export function listPending(): PendingSweep[] {
  return Object.values(readAll()).sort((a, b) => b.at - a.at);
}
