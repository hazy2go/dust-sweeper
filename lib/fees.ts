/** The partner fee Just Sweep It charges on every sweep, in basis points. */
export const PARTNER_FEE_BPS = 15;

/** Where partner fees accrue on the Sonic hub. Public by nature: it is in every intent. */
export const PARTNER_ADDRESS = (process.env.NEXT_PUBLIC_PARTNER_SONIC_ADDRESS ??
  '0x0000000000000000000000000000000000000000') as `0x${string}`;

/** Upper bound of the protocol fee, used for the pre-flight estimate only. Quotes are authoritative. */
export const PROTOCOL_FEE_BPS = 10;

/** Slippage applied to the quoted output to form minOutputAmount. */
export const SLIPPAGE_BPS = 50n;

/** A fragment is offered when its value beats its fees by this margin. */
export const VIABILITY_MARGIN = 2;

/** Anything worth less than this is dust outright. */
export const DUST_FLOOR_USD = 0.05;
