import Link from 'next/link';
import { Masthead } from '@/components/Masthead';
import { Stamp } from '@/components/Stamp';
import { getRegistry } from '@/lib/server/registry';
import { chainFamily, chainLogo, chainName, FAMILY_LABEL, chainSortKey } from '@/lib/chains';
import { PARTNER_FEE_BPS, PROTOCOL_FEE_BPS } from '@/lib/fees';
import { usd } from '@/lib/format';
import type { Registry } from '@/lib/registry';

export const revalidate = 300;

/** Illustrative fragments for the sample ticket. Values are made up and labelled SAMPLE. */
const SAMPLE = [
  { chain: '0xa4b1.arbitrum', sym: 'USDC', amount: '12.41', usd: 12.41 },
  { chain: 'solana', sym: 'SOL', amount: '0.0412', usd: 6.18 },
  { chain: '0xa.optimism', sym: 'ETH', amount: '0.0026', usd: 9.07 },
  { chain: 'sui', sym: 'SUI', amount: '3.90', usd: 4.84 },
  { chain: 'stellar', sym: 'XLM', amount: '21.7', usd: 5.32 },
  { chain: 'robinhood', sym: 'NVDA', amount: '0.0207', usd: 3.79 },
];

function Arrow() {
  return (
    <svg className="arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
      <path d="M4 12h15M13 6l6 6-6 6" />
    </svg>
  );
}

async function loadRegistry(): Promise<Registry | null> {
  try {
    return await getRegistry();
  } catch {
    return null;
  }
}

export default async function Home() {
  const reg = await loadRegistry();

  const gross = SAMPLE.reduce((s, r) => s + r.usd, 0);
  const pctFee = (gross * (PARTNER_FEE_BPS + PROTOCOL_FEE_BPS)) / 10_000;
  const flat = SAMPLE.length * 0.08;
  const net = gross - pctFee - flat;

  const counts = new Map<string, number>();
  for (const t of reg?.tokens ?? []) counts.set(t.chainKey, (counts.get(t.chainKey) ?? 0) + 1);
  const networks = [...(reg?.chainKeys ?? [])].sort((a, b) => chainSortKey(a).localeCompare(chainSortKey(b)));

  const stocksByChain = new Map<string, string[]>();
  for (const t of reg?.tokens ?? []) {
    if (!t.stock) continue;
    const l = stocksByChain.get(t.chainKey) ?? [];
    l.push(t.symbol);
    stocksByChain.set(t.chainKey, l);
  }
  const stockChains = [...stocksByChain.entries()].sort((a, b) => b[1].length - a[1].length);
  const stockCount = [...stocksByChain.values()].reduce((s, l) => s + l.length, 0);
  const uniqueStocks = new Set([...stocksByChain.values()].flat().map((s) => s.replace(/x$/, ''))).size;
  const families = new Set(networks.map((k) => chainFamily(k)).filter(Boolean)).size;

  return (
    <>
      <Masthead />
      <main>
        <section className="ticket" aria-labelledby="hook">
          <div className="ticket__hook">
            <div>
              <h1 id="hook" className="hook">
                Every chain you touched. <em>One deposit.</em>
              </h1>
              <p className="lede">
                Just Sweep It finds the forgotten balances in your wallets on every network SODAX swaps on, and
                sweeps them into one token on one network. You see the fees before you sign anything.
              </p>
            </div>
            <p className="label" style={{ margin: 0 }}>
              Non-custodial · intent-based, filled by solvers · {PARTNER_FEE_BPS / 100}% app fee
            </p>
          </div>

          <div className="ticket__items">
            <div className="ticket__items-head">
              <span className="label">List fragments singly</span>
              <span className="sample">SAMPLE TICKET</span>
            </div>
            <table className="lines">
              <thead>
                <tr>
                  <th scope="col">Network</th>
                  <th scope="col">Token</th>
                  <th scope="col" className="r">
                    Amount
                  </th>
                  <th scope="col" className="r">
                    Value
                  </th>
                </tr>
              </thead>
              <tbody>
                {SAMPLE.map((r, i) => (
                  <tr key={r.chain}>
                    <td>
                      <span className="chainmark">
                        {chainLogo(r.chain) && <img src={chainLogo(r.chain)} alt="" width={18} height={18} />}
                        {chainName(r.chain)}
                      </span>
                    </td>
                    <td>
                      <b>{r.sym}</b>
                    </td>
                    <td className="r">
                      <span className="num write" style={{ ['--i' as string]: i, display: 'inline-block' }}>
                        {r.amount}
                      </span>
                    </td>
                    <td className="r">
                      <span className="num write" style={{ ['--i' as string]: i + 0.4, display: 'inline-block' }}>
                        {usd(r.usd)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="totals">
              <div>Total</div>
              <div>{usd(gross)}</div>
              <div>Less fees, est.</div>
              <div style={{ color: 'var(--carbon-70)' }}>−{usd(pctFee + flat)}</div>
              <div className="totals__net-l">Net deposit · USDC on Base</div>
              <div className="totals__net-v">≈ {usd(net)}</div>
            </div>

            <Stamp size={150} className="landed-stamp" date="CLEARED" />
          </div>
        </section>

        <div className="sign">
          <span className="sign__x" aria-hidden>
            X
          </span>
          <span className="sign__line">Sign here. Every fragment asks your wallet once, in order.</span>
          <div className="sign__actions">
            <Link href="/sweep" className="btn btn--solid">
              Open the sweeper <Arrow />
            </Link>
            <Link href="/sweep?demo=1" className="btn">
              Run the demo, no wallet
            </Link>
          </div>
        </div>

        <div className="micr" aria-label="Live counts from the SODAX API">
          <span>
            <i>⑆</i> <b>{reg ? networks.length : '—'}</b> networks
          </span>
          <span>
            <i>⑆</i> <b>{reg ? families : '—'}</b> wallet families
          </span>
          <span>
            <i>⑈</i> <b>{reg ? reg.tokens.length : '—'}</b> swappable tokens
          </span>
          <span>
            <i>⑈</i> <b>{reg ? stockCount : '—'}</b> stock listings
          </span>
          <span>
            <i>⑉</i> read live from api.sodax.com
          </span>
        </div>

        <div className="back">
          <section className="sheet" aria-labelledby="accepted">
            <div className="sheet__head">
              <h2 id="accepted" className="h2">
                Accepted on the back of the ticket
              </h2>
              <p className="sheet__intro">
                Every network the SODAX API lists, with how many tokens it can sweep today. The list comes from the
                API on every page load, so a new chain shows up here the day SODAX adds it.{' '}
                <b>Networks at zero</b> are wired for wallets already and fill in when their tokens go live.
              </p>
            </div>
            {reg ? (
              <div className="ledger">
                {networks.map((k) => {
                  const n = counts.get(k) ?? 0;
                  const logo = chainLogo(k);
                  return (
                    <div key={k}>
                      {logo ? <img src={logo} alt="" width={22} height={22} loading="lazy" /> : <span />}
                      <span>
                        <span className="ledger__name">{chainName(k)}</span>
                        <span className="ledger__fam">{FAMILY_LABEL[chainFamily(k) ?? ''] ?? 'Other'}</span>
                      </span>
                      <span className={`ledger__count${n ? '' : ' zero'}`}>{n}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="note note--err">The SODAX token registry did not answer. Reload in a minute.</p>
            )}
          </section>

          <section className="sheet" aria-labelledby="equities">
            <div className="sheet__head">
              <h2 id="equities" className="h2">
                Equities accepted
              </h2>
              <p className="sheet__intro">
                Tokenized stocks and ETFs sweep like any other fragment, and you can deposit into one.{' '}
                <b>
                  {stockCount} listings of {uniqueStocks} names on {stockChains.length} networks
                </b>
                , detected from the API&rsquo;s own token names. Hover a ticker for its full name.
              </p>
            </div>
            <div className="equities">
              {stockChains.map(([chain, syms]) => (
                <div className="equities__row" key={chain}>
                  <div className="equities__chain">
                    <b>{chainName(chain)}</b>
                    <span className="label">{syms.length} listed</span>
                  </div>
                  <div className="tickers">
                    {syms.map((s) => {
                      const tok = reg?.tokens.find((t) => t.chainKey === chain && t.symbol === s);
                      return (
                        <span className="tick" key={s} title={tok?.name}>
                          {s}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="sheet" aria-labelledby="clears">
            <div className="sheet__head">
              <h2 id="clears" className="h2">
                How a sweep clears
              </h2>
              <p className="sheet__intro">
                Each fragment is its own SODAX intent: built by the API, signed by you on its own network, then filled
                by the solver network into the token you picked.
              </p>
            </div>
            <div className="steps">
              <div className="step">
                <span className="step__n">1 of 3</span>
                <h3>Scan</h3>
                <p>
                  Connect any wallets you have: EVM, Solana, Sui, Stellar, XRP, Bitcoin, NEAR and more. We read only
                  the tokens SODAX can swap, price them from the SODAX oracle, and set aside the dust that fees would
                  eat.
                </p>
              </div>
              <div className="step">
                <span className="step__n">2 of 3</span>
                <h3>Endorse</h3>
                <p>
                  Tick the fragments, pick one token on one network. The teller window shows value, fees, net, and
                  exactly how many wallet prompts are coming before the first one appears.
                </p>
              </div>
              <div className="step">
                <span className="step__n">3 of 3</span>
                <h3>Deposit</h3>
                <p>
                  Fragments clear one at a time. Each row gets its stamp when the solvers fill it. One failure never
                  stops the rest of the ticket.
                </p>
              </div>
            </div>
          </section>

          <section className="sheet returned" aria-labelledby="returned">
            <div className="sheet__head">
              <h2 id="returned" className="h2">
                Returned items
              </h2>
              <p className="sheet__intro" style={{ color: 'var(--carbon)' }}>
                Nothing on this ticket can get lost. Every way a sweep can stall has a way back, and the Fees page
                lists them.
              </p>
            </div>
            <div className="returned-grid">
              <div>
                <h3>An intent that did not fill</h3>
                <p>
                  The app keeps every sweep it sends. If the solvers cannot fill one, cancel it from your wallet and the
                  funds come back to the source network. Built with the API&rsquo;s <code>/intents/cancel</code>.
                </p>
              </div>
              <div>
                <h3>Funds parked on the hub</h3>
                <p>
                  If a deposit reached the Sonic hub but never became an intent, the Fees page finds it in your hub
                  wallet and sends it home. This is one of two spots where the app uses the SODAX SDK, because there is
                  no HTTP endpoint for it yet.
                </p>
              </div>
            </div>
          </section>

          <section className="sheet" aria-labelledby="schedule">
            <div className="sheet__head">
              <h2 id="schedule" className="h2">
                Fee schedule
              </h2>
              <p className="sheet__intro">Charged only on what you sweep. Nothing to connect, scan, or browse.</p>
            </div>
            <table className="schedule">
              <tbody>
                <tr>
                  <td>
                    Just Sweep It
                    <small>Partner fee, added to every SODAX quote and intent this app builds.</small>
                  </td>
                  <td>{(PARTNER_FEE_BPS / 100).toFixed(2)}%</td>
                </tr>
                <tr>
                  <td>
                    SODAX protocol
                    <small>Taken by the solver network inside the quote. The quote you see is net of it.</small>
                  </td>
                  <td>≤ {(PROTOCOL_FEE_BPS / 100).toFixed(2)}%</td>
                </tr>
                <tr>
                  <td>
                    Network gas
                    <small>Paid to each source network. Fragments that would lose most of their value are held back.</small>
                  </td>
                  <td>varies</td>
                </tr>
              </tbody>
            </table>
          </section>
        </div>

        <section className="sheet close" aria-labelledby="close">
          <Stamp size={180} className="stamp-big" date="YOUR TURN" />
          <div>
            <h2 id="close" className="h2">
              Bring it all home.
            </h2>
            <p className="lede" style={{ marginBottom: 24 }}>
              Connect a wallet, see what is out there, sweep what is worth it.
            </p>
            <div className="sign__actions">
              <Link href="/sweep" className="btn btn--solid">
                Open the sweeper <Arrow />
              </Link>
              <Link href="/sweep?demo=1" className="btn">
                Run the demo
              </Link>
            </div>
          </div>
        </section>
      </main>
      <footer className="foot">
        <span>Built on the SODAX API · wallets by @sodax/wallet-sdk-react</span>
        <span>
          <a href="https://github.com/hazy2go/dust-sweeper">Source</a> ·{' '}
          <a href="https://docs.sodax.com">SODAX docs</a> · Not financial advice. You sign every transaction.
        </span>
      </footer>
    </>
  );
}
