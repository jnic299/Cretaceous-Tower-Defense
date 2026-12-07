import type { BossDef, WaveDef } from '../types';

/**
 * The Boss Challenges. Selecting one adds a final round to whichever of the
 * four maps is played next; that round contains the boss and nothing else.
 *
 * Because the round is appended rather than substituted, the player meets a
 * boss with a full board and a full match's Supply behind them. That is what
 * the numbers are set against — a boss tuned against a mid-match wave budget
 * would be a formality here.
 */
export const BOSSES: BossDef[] = [
  {
    id: 'todd',
    name: 'T.O.D.D.',
    title: 'Tactical Ordinance Delivery Dinosaur',
    species: 'mamenchisaurus',
    // Plain tier on purpose: a tier multiplies an ordinary species to make a
    // tougher version of it, and there is no ordinary T.O.D.D. His numbers
    // are the ones written on his species, where they can be read and tuned.
    tier: 'green',
    description:
      'A grey Mamenchisaurus the length of a runway, with a field gun bolted across its shoulders. The gun is not interested in the fence. It ranges on whatever is shooting at it and drops an explosive round on it.',
    flavor: 'The requisition form lists it under "agricultural equipment".',
    amberReward: 650,
    entranceMs: 2500,
    threats: [
      'Shells your defences from 330px away, far outside most of their reach',
      'The blast knocks everything near the impact point offline for seconds',
      'Enormous armoured bulk — small-calibre fire barely marks it',
    ],
    counters: [
      'Spread your line: one round can silence a whole cluster',
      'Armour-piercing and explosive damage still bite; massed darts do not',
      'It walks slowly, so the whole map is your engagement window',
    ],
  },

  {
    id: 'bonewing',
    name: 'The Bonewing Dragon',
    title: 'Skeletal Wyrm, Origin Unestablished',
    species: 'bonewingDragon',
    tier: 'skeleton',
    description:
      'A bone-white wyrm that walks the route like everything else and can be shot like everything else. What it does that nothing else does is tear a portal open ahead of itself and let lesser wyrms through it, behind whatever you built to stop it.',
    flavor: 'The incident report has a field for "portal". Nobody can say who added it.',
    amberReward: 900,
    // It is the round's opening act, not its climax: nothing precedes it.
    entranceMs: 0,
    threats: [
      'Portals drop Bone Whelps ahead of it, past your front line',
      'Rail, rifle, dart and spike all land for a third — every piercing weapon you own',
      '19,512 health behind 30 armour: 1.4x T.O.D.D.\'s bulk and six more plating',
    ],
    counters: [
      'Everything that is not piercing lands in full — explosives are the answer here',
      'Hold ground between the portals and the objective, not just at the mouth',
      'The whelps are flimsy — anything with splash clears a portal in one go',
    ],
  },
];

export const BOSSES_BY_ID: Record<string, BossDef> = Object.fromEntries(
  BOSSES.map((b) => [b.id, b]),
);

/**
 * The extra round a selected boss adds, appended after a map's own last wave.
 * One animal, nothing else — the challenge is the animal, not the escort.
 */
export function bossRound(boss: BossDef, index: number): WaveDef {
  return {
    index,
    name: boss.name,
    boss: true,
    reward: 320,
    groups: [
      {
        species: boss.species,
        tier: boss.tier,
        count: 1,
        intervalMs: 0,
        delayMs: boss.entranceMs,
      },
    ],
  };
}

/**
 * A map's wave table with the selected boss's round on the end, or the table
 * untouched when no boss is selected. Appending rather than replacing is what
 * makes the mode a challenge round: the player reaches it having already
 * cleared the map and built a full board.
 */
export function withBossRound(waves: WaveDef[], boss: BossDef | null | undefined): WaveDef[] {
  if (!boss) return waves;
  return [...waves, bossRound(boss, waves.length)];
}
