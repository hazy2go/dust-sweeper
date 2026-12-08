import Link from 'next/link';
import { Stamp } from './Stamp';

export function Masthead({ current }: { current?: 'sweep' | 'fees' | 'demo' }) {
  return (
    <header className="mast">
      <Link href="/" className="mast__brand" aria-label="Just Sweep It, home">
        <Stamp size={46} className="mast__stamp" inked={false} />
        <span>
          <span className="mast__word">Just Sweep It</span>
          <span className="mast__form">Form JSI-3 · rev. 12/2026</span>
        </span>
      </Link>
      <span className="mast__title" aria-hidden>
        Deposit ticket
      </span>
      <nav className="mast__nav" aria-label="Main">
        <Link href="/sweep" aria-current={current === 'sweep' ? 'page' : undefined}>
          Sweeper
        </Link>
        <Link href="/sweep?demo=1" aria-current={current === 'demo' ? 'page' : undefined}>
          Demo
        </Link>
        <Link href="/fees" aria-current={current === 'fees' ? 'page' : undefined}>
          Fees
        </Link>
      </nav>
    </header>
  );
}
