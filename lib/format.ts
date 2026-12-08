export function usd(v: number | null | undefined, opts: { cents?: boolean } = {}): string {
  if (v == null || !Number.isFinite(v)) return '—';
  if (v > 0 && v < 0.01) return '<$0.01';
  return `$${v.toLocaleString('en-US', { minimumFractionDigits: opts.cents === false ? 0 : 2, maximumFractionDigits: 2 })}`;
}

export function amt(n: number, max = 6): string {
  if (!Number.isFinite(n)) return '—';
  if (n === 0) return '0';
  if (n < 0.000001) return n.toExponential(2);
  const digits = n >= 1000 ? 2 : n >= 1 ? 4 : max;
  return n.toLocaleString('en-US', { maximumFractionDigits: digits });
}

export function short(addr?: string, head = 6, tail = 4): string {
  if (!addr) return '';
  return addr.length > head + tail + 1 ? `${addr.slice(0, head)}…${addr.slice(-tail)}` : addr;
}

export function fromUnits(raw: string | bigint, decimals: number): number {
  const v = typeof raw === 'bigint' ? raw : BigInt(raw);
  const d = 10n ** BigInt(decimals);
  return Number(v / d) + Number(v % d) / Number(d);
}

export function stampDate(d = new Date()): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).replace(',', '').toUpperCase();
}
