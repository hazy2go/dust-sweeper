/**
 * The only @sodax/sdk use in Just Sweep It: two on-chain hub actions the SODAX
 * HTTP API has no endpoint for.
 *
 *   1. Recovery: read assets stranded in a user's hub wallet on Sonic
 *      (fetchHubAssetBalances) and send them back to the source network
 *      (withdrawHubAsset).
 *   2. Fee claiming: convert accrued partner fees on Sonic and deliver them
 *      (partners.feeClaim: preferences, approve, swap).
 *
 * Everything else (quotes, approvals, intents, submit-tx, status, cancel, fee
 * earnings) goes over HTTP. This module is imported dynamically from /fees only,
 * so the SDK never loads on the landing page or the sweeper.
 */
import { Sodax, type HubAssetBalance, type PartnerFeeClaimAssetBalance, type SpokeChainKey } from '@sodax/sdk';

let sodax: Sodax | null = null;
function get(): Sodax {
  if (!sodax) sodax = new Sodax();
  return sodax;
}

const reason = (e: unknown) =>
  e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : String(e);

export type Stranded = { chainKey: SpokeChainKey; srcAddress: string; bal: HubAssetBalance };

export async function fetchStranded(chainKey: SpokeChainKey, srcAddress: string): Promise<Stranded[]> {
  const r = await get().recovery.fetchHubAssetBalances({ chainKey, srcAddress } as never);
  if (!r.ok) throw new Error(reason(r.error));
  return r.value.filter((b) => b.balance > 0n).map((bal) => ({ chainKey, srcAddress, bal }));
}

export async function withdrawStranded(item: Stranded, walletProvider: unknown): Promise<string> {
  const r = await get().recovery.withdrawHubAsset({
    params: {
      srcChainKey: item.chainKey,
      srcAddress: item.srcAddress,
      token: item.bal.spokeTokenAddress,
      amount: item.bal.balance,
    },
    raw: false,
    walletProvider,
  } as never);
  if (!r.ok) throw new Error(reason(r.error));
  return String(r.value);
}

export async function claimableFees(partner: string): Promise<PartnerFeeClaimAssetBalance[]> {
  const r = await get().partners.feeClaim.fetchAssetsBalances(partner);
  if (!r.ok) throw new Error(reason(r.error));
  return [...r.value.values()];
}

export async function feePreferences(partner: string) {
  const r = await get().partners.feeClaim.getAutoSwapPreferences(partner);
  if (!r.ok) throw new Error(reason(r.error));
  return r.value;
}

export async function setFeeDestination(
  partner: `0x${string}`,
  dst: { chainKey: SpokeChainKey; token: string; address: string },
  walletProvider: unknown,
): Promise<void> {
  const r = await get().partners.feeClaim.setSwapPreference({
    params: { srcChainKey: 'sonic', srcAddress: partner, outputToken: dst.token, dstChainKey: dst.chainKey, dstAddress: dst.address },
    raw: false,
    walletProvider,
  } as never);
  if (!r.ok) throw new Error(reason(r.error));
}

/** Approve (if needed) and convert one fee token through the auto-swap intent. */
export async function claimFee(partner: `0x${string}`, fee: PartnerFeeClaimAssetBalance, walletProvider: unknown): Promise<string> {
  const fc = get().partners.feeClaim;
  const ok = await fc.isTokenApproved({ srcChainKey: 'sonic', srcAddress: partner, token: fee.address } as never);
  if (ok.ok && !ok.value) {
    const a = await fc.approveToken({
      params: { srcChainKey: 'sonic', srcAddress: partner, token: fee.address },
      raw: false,
      walletProvider,
    } as never);
    if (!a.ok) throw new Error(reason(a.error));
  }
  const r = await fc.swap({
    params: { srcChainKey: 'sonic', srcAddress: partner, fromToken: fee.address, amount: fee.balance },
    raw: false,
    walletProvider,
  } as never);
  if (!r.ok) throw new Error(reason(r.error));
  return r.value.srcTxHash;
}
