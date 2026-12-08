import type { Metadata } from 'next';
import { Masthead } from '@/components/Masthead';
import { ClientRoot } from '@/components/app/ClientRoot';
import { Fees } from '@/components/app/Fees';

export const metadata: Metadata = {
  title: 'Fees and recovery',
  description: 'Partner fee statement, fee claiming, and hub recovery for Just Sweep It.',
};

export default function FeesPage() {
  return (
    <div className="app">
      <Masthead current="fees" />
      <ClientRoot fallback={<p className="loading">Opening the statement…</p>}>
        <Fees />
      </ClientRoot>
    </div>
  );
}
