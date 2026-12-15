/**
 * Test builds only (`--mode test`): `window.__parole.plan(gameId, seed)` plans a session the
 * way PlayScreen does, without playing it, so e2e tests can check which words come up and why.
 */
import { findGame } from '../games/registry';
import { loadSession } from './PlayScreen';

export interface PlannedForTest {
  itemId: string;
  role: string;
  /** The pack word's stage (null for custom items or words without a stage). */
  stage: string | null;
}

declare global {
  interface Window {
    __parole?: { plan(gameId: string, seed: number): Promise<PlannedForTest[]> };
  }
}

export function installTestHooks(): void {
  window.__parole = {
    async plan(gameId, seed) {
      const game = findGame(gameId);
      if (!game) throw new Error(`unknown game ${gameId}`);
      const { pack, plan } = await loadSession(game, seed);
      const stages = new Map(pack.words.map((w) => [w.id, w.stage]));
      return plan.map((r) => ({
        itemId: r.itemId,
        role: r.role,
        stage: stages.get(r.itemId) ?? null,
      }));
    },
  };
}
