import type { Family } from '@/lib/chains';

/**
 * The one place a wallet library is used: sign and broadcast a transaction
 * exactly as the SODAX API built it, wait for it to land, and return its hash
 * in the source chain's own format (what /submit-tx expects).
 *
 * Providers come from @sodax/wallet-sdk-react's useWalletProvider. Each family
 * exposes a "sign an API-built raw tx" method in @sodax/types 2.4.0; the shapes
 * below mirror those interfaces at this single boundary.
 */

export type BuiltTx = Record<string, unknown>;

type EvmP = {
  sendTransaction(tx: { from: `0x${string}`; to: `0x${string}`; value: bigint; data: `0x${string}` }): Promise<string>;
  waitForTransactionReceipt(hash: string): Promise<{ status?: string }>;
};
type SolP = {
  signAndSendTransaction?(tx: { from: string; to: string; value: bigint; data: string }): Promise<string>;
  waitForConfirmation(sig: string, c: string): Promise<{ value?: { err?: unknown } }>;
};
type SuiP = { signAndExecuteTxn(t: { toJSON: () => Promise<string> }): Promise<string> };
type GenericSignSend = { signAndSendTransaction?(tx: unknown): Promise<string>; waitForTransactionReceipt?(h: string): Promise<unknown> };
type IconP = { sendTransaction(tx: unknown): Promise<string>; waitForTransactionReceipt?(h: string): Promise<unknown> };
type NearP = { signAndSubmitTxn(tx: unknown): Promise<string> };
type XrpP = {
  signTransaction(tx: unknown): Promise<{ tx_blob: string; hash?: string }>;
  signTrustSet?(tx: unknown): Promise<{ tx_blob: string; hash?: string }>;
  sendTransaction?(signed: { tx_blob: string; hash?: string }): Promise<string>;
  waitForTransactionReceipt?(h: string): Promise<unknown>;
};
type BtcP = { signTransaction(psbt: string, finalize?: boolean): Promise<string> };

const big = (v: unknown) => BigInt(String(v ?? '0'));

export class WalletDeclined extends Error {}

export async function signAndBroadcast(family: Family, provider: unknown, tx: BuiltTx): Promise<string> {
  if (!provider) throw new Error('Wallet not connected for this network.');
  try {
    return await dispatch(family, provider, tx);
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    if (/reject|denied|declin|cancel|user abort/i.test(m)) throw new WalletDeclined('You declined in the wallet. Nothing was sent.');
    throw e;
  }
}

async function dispatch(family: Family, provider: unknown, tx: BuiltTx): Promise<string> {
  switch (family) {
    case 'EVM': {
      const p = provider as EvmP;
      const hash = await p.sendTransaction({
        from: String(tx.from) as `0x${string}`,
        to: String(tx.to) as `0x${string}`,
        value: big(tx.value),
        data: String(tx.data ?? '0x') as `0x${string}`,
      });
      const r = await p.waitForTransactionReceipt(hash);
      if (r?.status && r.status !== 'success') throw new Error('The transaction reverted on-chain.');
      return hash;
    }
    case 'SOLANA': {
      const p = provider as SolP;
      if (!p.signAndSendTransaction) throw new Error('This Solana wallet cannot sign API-built transactions.');
      const sig = await p.signAndSendTransaction({
        from: String(tx.from ?? ''),
        to: String(tx.to ?? ''),
        value: big(tx.value),
        data: String(tx.data),
      });
      const res = await p.waitForConfirmation(sig, 'confirmed');
      if (res?.value?.err) throw new Error('The transaction failed on Solana.');
      return sig;
    }
    case 'SUI': {
      const json = typeof tx.data === 'string' ? tx.data : JSON.stringify(tx.data ?? tx);
      return (provider as SuiP).signAndExecuteTxn({ toJSON: async () => json });
    }
    case 'STELLAR':
    case 'INJECTIVE':
    case 'STACKS':
    case 'TRON': {
      const p = provider as GenericSignSend;
      if (!p.signAndSendTransaction) throw new Error('This wallet cannot sign API-built transactions.');
      const payload = 'value' in tx ? { ...tx, value: big(tx.value) } : tx;
      const hash = await p.signAndSendTransaction(payload);
      if (p.waitForTransactionReceipt) await p.waitForTransactionReceipt(hash);
      return hash;
    }
    case 'ICON': {
      const p = provider as IconP;
      const hash = await p.sendTransaction(tx);
      if (p.waitForTransactionReceipt) await p.waitForTransactionReceipt(hash);
      return hash;
    }
    case 'NEAR':
      return (provider as NearP).signAndSubmitTxn(tx);
    case 'XRP': {
      const p = provider as XrpP;
      const unsigned = (tx.transaction as unknown) ?? tx;
      const signed = await p.signTransaction(unsigned);
      let hash = signed.hash ?? '';
      // A submitting wallet returns the hash with an empty blob; otherwise broadcast it ourselves.
      if (signed.tx_blob && p.sendTransaction) hash = await p.sendTransaction(signed);
      if (!hash) throw new Error('The XRP wallet returned no transaction hash.');
      if (p.waitForTransactionReceipt) await p.waitForTransactionReceipt(hash);
      return hash;
    }
    case 'BITCOIN': {
      const psbt = String(tx.data ?? '');
      if (!psbt) throw new Error('No PSBT in the transaction the API built.');
      const signedHex = await (provider as BtcP).signTransaction(psbt, true);
      const res = await fetch('https://mempool.space/api/tx', { method: 'POST', body: signedHex });
      if (!res.ok) throw new Error(`Bitcoin broadcast failed (${res.status}).`);
      return (await res.text()).trim();
    }
    default:
      throw new Error(`Sweeping from ${family} is not wired yet.`);
  }
}

/** Trustlines (Stellar, XRP) for receiving a token. */
export async function signTrustline(family: Family, provider: unknown, tx: BuiltTx): Promise<string> {
  if (family === 'XRP') {
    const p = provider as XrpP;
    if (!p.signTrustSet) throw new Error('This XRP wallet cannot add trustlines.');
    const signed = await p.signTrustSet(tx);
    let hash = signed.hash ?? '';
    if (signed.tx_blob && p.sendTransaction) hash = await p.sendTransaction(signed);
    if (p.waitForTransactionReceipt && hash) await p.waitForTransactionReceipt(hash);
    return hash;
  }
  return signAndBroadcast(family, provider, tx);
}
