import type { Metadata } from 'next';
import { Masthead } from '@/components/Masthead';
import { ClientRoot } from '@/components/app/ClientRoot';
import { Sweeper } from '@/components/app/Sweeper';

export const metadata: Metadata = {
  title: 'Sweeper',
  description: 'Scan every wallet you have on every SODAX network and sweep the leftovers into one token.',
};

export default async function SweepPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const demo = sp.demo === '1' || sp.demo === 'true';
  return (
    <div className="app">
      <Masthead current={demo ? 'demo' : 'sweep'} />
      <ClientRoot fallback={<p className="loading">Opening the teller window…</p>}>
        <Sweeper demo={demo} />
      </ClientRoot>
    </div>
  );
}
