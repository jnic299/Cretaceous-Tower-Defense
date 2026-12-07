import type { SpawnGroup, SpeciesId, TierId, WaveDef } from '../types';
import { SPECIES } from './dinosaurs';

/**
 * Compact builders so wave tables stay readable. Each map owns its own wave
 * list; tuning a level means editing one array, never scene code.
 */

/** A single spawn group: `g(species, tier, count, gap, delay, spawnPoint)`. */
export function g(
  species: SpeciesId,
  tier: TierId,
  count: number,
  intervalMs: number,
  delayMs = 0,
  spawnId?: string,
): SpawnGroup {
  return spawnId
    ? { species, tier, count, intervalMs, delayMs, spawnId }
    : { species, tier, count, intervalMs, delayMs };
}

export function wave(
  index: number,
  reward: number,
  groups: SpawnGroup[],
  opts: { name?: string; boss?: boolean } = {},
): WaveDef {
  const w: WaveDef = { index, reward, groups };
  if (opts.name) w.name = opts.name;
  if (opts.boss) w.boss = true;
  return w;
}

/** Total individuals in a wave — used by the HUD and by wave-clear checks. */
export function waveEnemyCount(w: WaveDef): number {
  return w.groups.reduce((sum, grp) => sum + grp.count, 0);
}

/** Last moment at which this wave can still spawn something, in ms. */
export function waveSpawnDurationMs(w: WaveDef): number {
  return w.groups.reduce(
    (max, grp) => Math.max(max, grp.delayMs + Math.max(0, grp.count - 1) * grp.intervalMs),
    0,
  );
}

/** Every distinct species that appears across a wave table. */
export function speciesInWaves(waves: WaveDef[]): SpeciesId[] {
  const seen = new Set<SpeciesId>();
  for (const w of waves) for (const grp of w.groups) seen.add(grp.species);
  return [...seen];
}

/**
 * Every distinct (species, tier) pair — the art layer pre-bakes exactly these.
 *
 * Follows summoning, because a portal puts an animal on the field that no wave
 * group ever names. Missing it does not throw: Phaser quietly substitutes its
 * placeholder texture, so the arrivals turn up as black squares and the only
 * symptom is on screen. The walk is transitive and cycle-guarded, so a summon
 * chain is covered and a species that summons its own kind cannot spin here.
 */
export function variantsInWaves(waves: WaveDef[]): { species: SpeciesId; tier: TierId }[] {
  const seen = new Map<string, { species: SpeciesId; tier: TierId }>();
  const queue: { species: SpeciesId; tier: TierId }[] = [];

  const add = (species: SpeciesId, tier: TierId) => {
    const key = `${species}:${tier}`;
    if (seen.has(key)) return;
    seen.set(key, { species, tier });
    queue.push({ species, tier });
  };

  for (const w of waves) for (const grp of w.groups) add(grp.species, grp.tier);

  while (queue.length > 0) {
    const summon = SPECIES[queue.pop()!.species].summon;
    if (summon) add(summon.species, summon.tier);
  }

  return [...seen.values()];
}
