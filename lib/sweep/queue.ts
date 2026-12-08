import { create } from 'zustand';
import { chainFamily } from '@/lib/chains';
import { executeSweep, type FragmentState, type Providers, type SweepRequest } from './execute';

/** Puts the EVM wallet on the request's network. Throws if the user declines. */
export type EnsureNetwork = (req: SweepRequest, onSwitching: () => void) => Promise<void>;

type QueueState = {
  order: string[];
  requests: Record<string, SweepRequest>;
  states: Record<string, FragmentState>;
  running: boolean;
  current?: string;
  demo: boolean;
  start: (reqs: SweepRequest[], providers: Providers, ensure: EnsureNetwork) => Promise<void>;
  startDemo: (reqs: SweepRequest[]) => Promise<void>;
  patch: (id: string, p: Partial<FragmentState>) => void;
  reset: () => void;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const useQueue = create<QueueState>((set, get) => {
  const patch = (id: string, p: Partial<FragmentState>) =>
    set((s) => ({ states: { ...s.states, [id]: { ...s.states[id], ...p } } }));

  const seed = (reqs: SweepRequest[], demo: boolean) =>
    set({
      order: reqs.map((r) => r.id),
      requests: Object.fromEntries(reqs.map((r) => [r.id, r])),
      states: Object.fromEntries(reqs.map((r) => [r.id, { id: r.id, phase: 'queued' as const }])),
      running: true,
      demo,
    });

  return {
    order: [],
    requests: {},
    states: {},
    running: false,
    demo: false,
    patch,

    start: async (reqs, providers, ensure) => {
      if (get().running) return;
      seed(reqs, false);
      for (const req of reqs) {
        set({ current: req.id });
        try {
          await ensure(req, () => patch(req.id, { phase: 'switching' }));
        } catch (e) {
          patch(req.id, { phase: 'failed', error: e instanceof Error ? e.message : 'Network switch declined.' });
          continue;
        }
        try {
          const final = await executeSweep(req, providers, (p) => patch(req.id, p));
          patch(req.id, final);
        } catch (e) {
          // One fragment never stops the rest.
          patch(req.id, { phase: 'failed', error: e instanceof Error ? e.message : String(e) });
        }
      }
      set({ running: false, current: undefined });
    },

    /** Demo: the same state machine, timed, with no wallet and no transactions. */
    startDemo: async (reqs) => {
      if (get().running) return;
      seed(reqs, true);
      let lastChain = '';
      for (const req of reqs) {
        set({ current: req.id });
        const evm = chainFamily(req.srcChainKey) === 'EVM';
        if (evm && lastChain && req.srcChainKey !== lastChain) {
          patch(req.id, { phase: 'switching' });
          await sleep(500);
        }
        lastChain = req.srcChainKey;
        patch(req.id, { phase: 'quoting' });
        await sleep(420);
        if (evm && !/^0x0{40}$/i.test(req.inputToken)) {
          patch(req.id, { phase: 'approving' });
          await sleep(480);
        }
        patch(req.id, { phase: 'signing', srcTxHash: 'demo' });
        await sleep(520);
        patch(req.id, { phase: 'relaying' });
        await sleep(560);
        patch(req.id, { phase: 'filling' });
        await sleep(520);
        patch(req.id, { phase: 'done' });
      }
      set({ running: false, current: undefined });
    },

    reset: () => set({ order: [], requests: {}, states: {}, running: false, current: undefined, demo: false }),
  };
});
