import type { SummonSpec } from '../types';

/** Where a portal opens and how many come through it. */
export interface SummonPlan {
  /** Distance along the summoner's own route. */
  progress: number;
  count: number;
}

/**
 * Decides whether a portal opens, where, and how many walk out.
 *
 * Kept apart from the scene because the rules here are the ones that make a
 * summoning boss fair rather than arbitrary: the portal always opens on the
 * summoner's own route and always ahead of it, never past the end of that
 * route, and the headcount is capped so a long fight cannot bury the board.
 *
 * Returns null when the cap is already met — the portal is skipped entirely
 * rather than opening onto nothing.
 */
export function planSummon(options: {
  spec: SummonSpec;
  /** How far along its route the summoner currently is. */
  summonerProgress: number;
  pathLength: number;
  /** How many of the summoned species are already on the map. */
  aliveOfSpecies: number;
}): SummonPlan | null {
  const { spec, summonerProgress, pathLength, aliveOfSpecies } = options;

  const room = Math.min(spec.count, spec.maxAlive - aliveOfSpecies);
  if (room <= 0) return null;

  // Ahead of the summoner, but never off the end of the road: a portal past
  // the objective would drop arrivals that are already home.
  const progress = Math.max(
    0,
    Math.min(pathLength - 20, summonerProgress + spec.leadPx),
  );

  return { progress, count: room };
}
