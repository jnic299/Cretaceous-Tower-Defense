import type { HeroDef } from '../types';

/**
 * One hero per match. Heroes out-perform any single defender by a wide
 * margin, cost a serious chunk of early supply, and can be pulled back and
 * redeployed on a cooldown when a lane collapses.
 */
export const HEROES: HeroDef[] = [
  {
    id: 'ironside',
    name: 'Ironside',
    title: 'Bulwark Tank Commander',
    description:
      'Commander Dessa Voll fights from inside a CTV-9 expeditionary tank. The main gun handles anything heavy; a coaxial gun quietly deletes everything small that gets close.',
    flavor: 'Has never left the vehicle on an operation. Considers this a personal best.',
    unlockCost: 0,
    deployCost: 200,
    terrain: 'land',
    footprint: 35,
    range: 305,
    damage: 100,
    fireRate: 0.78,
    defaultTargeting: 'strongest',
    attack: {
      pattern: 'lob',
      damageType: 'explosive',
      projectileSpeed: 620,
      splashRadius: 80,
      splashFalloff: 0.45,
      visual: 'shell',
    },
    secondary: {
      range: 155,
      damage: 8,
      fireRate: 5,
      attack: { pattern: 'projectile', damageType: 'kinetic', projectileSpeed: 820, visual: 'bullet' },
    },
    ability: {
      id: 'breachingShell',
      name: 'Breaching Shell',
      description: 'Single enormous high-explosive round. Detonates on impact, staggers everything caught in the blast.',
      cooldownMs: 26000,
      kind: 'targeted',
      radius: 138,
      damage: 560,
      damageType: 'explosive',
      stun: { durationMs: 900, chance: 1 },
      visual: 'breach',
    },
    repositionCooldownMs: 12000,
    art: { body: 0x4c5340, accent: 0xd9a441, metal: 0x8f9691, weapon: 'tank', chassis: 'vehicle', scale: 1.25 },
    strengths: ['Splash cannon plus an automatic anti-swarm gun', 'Enormous single ability burst', 'Free from the first mission'],
  },

  {
    id: 'distractomatic',
    name: 'The Distract-o-matic 3000',
    title: 'Autonomous Lure Beacon',
    description:
      'A walking broadcast pylon that shouts across every frequency a dinosaur cares about. Animals stop to argue with it, and the emitter stack answers with a fan of laser arcs.',
    flavor: 'Field manual, page one: the unit is not designed to be liked.',
    unlockCost: 210,
    deployCost: 140,
    terrain: 'land',
    footprint: 30,
    range: 150,
    damage: 16,
    fireRate: 1.4,
    defaultTargeting: 'closest',
    attack: {
      pattern: 'pulse',
      damageType: 'shock',
      coneAngle: 260,
      // Every animal in the field is held, heavies included — the bound is the
      // per-animal budget, not a headcount. See `LureSpec`.
      // `recoveryMs` has to outlast a walk clear of `radius` for the slowest
      // animal in the game, or that animal is re-caught before it can leave
      // the field and is pinned for the whole match. T.O.D.D. walks at 20px/s,
      // which needs 7s to cover 140px; 7600 leaves margin.
      lure: { radius: 140, holdMs: 6000, recoveryMs: 7600, steadfastFactor: 0.5, pullSpeed: 90 },
      visual: 'broadcast',
    },
    ability: {
      id: 'signalBloom',
      name: 'Signal Bloom',
      description:
        'Dumps the entire capacitor bank into one unshielded bloom. Everything around the pylon is pinned where it stands and cooked by the arcs.',
      cooldownMs: 24000,
      kind: 'self',
      radius: 190,
      damage: 240,
      damageType: 'shock',
      stun: { durationMs: 3400, chance: 1 },
      visual: 'broadcast',
    },
    repositionCooldownMs: 10000,
    art: { body: 0x35505c, accent: 0x6fd8e8, metal: 0x9aa3ad, weapon: 'beacon', chassis: 'machine', scale: 1.18 },
    strengths: [
      'The cheapest hero you can buy, and the cheapest of any to field',
      'Stops every animal that enters the field, swarms and heavies alike',
      'Drags stragglers back to the pylon; Signal Bloom pins the crowd longest',
    ],
  },

  {
    id: 'halcyon',
    name: 'Halcyon',
    title: 'Ranger Commander',
    description:
      'Captain Imani Sarr runs the perimeter from the highest ground she can find. Her rifle reaches most of the map, and she can call a rotorcraft over any square metre of it.',
    flavor: 'Files her air support requests before the animals arrive. Has been right every time so far.',
    unlockCost: 450,
    deployCost: 175,
    terrain: 'land',
    footprint: 24,
    range: 330,
    damage: 76,
    fireRate: 1.15,
    defaultTargeting: 'strongest',
    attack: { pattern: 'hitscan', damageType: 'piercing', armorPierce: 0.55, visual: 'rifle' },
    ability: {
      id: 'skyhookStrike',
      name: 'Skyhook Strike',
      description:
        'A rotorcraft runs the length of the marked lane, walking explosive rounds down it from one end to the other.',
      cooldownMs: 30000,
      kind: 'targeted',
      radius: 118,
      // The longest cooldown of any hero ability and the only one that does
      // not stun, so it has to lead on damage where it is meant to: a wave
      // strung out along a lane, rather than a single packed blast, which is
      // Ironside's. See `planStrafingRun` for how the rounds are placed.
      damage: 150,
      damageType: 'explosive',
      shots: 12,
      durationMs: 2600,
      visual: 'airstrike',
    },
    repositionCooldownMs: 9000,
    art: { body: 0x3f5b45, accent: 0xe8d9a0, metal: 0x767d84, weapon: 'rifle', chassis: 'human', hat: 'cap' },
    strengths: ['Best sustained single-target damage of any hero', 'Ability covers a lane on demand', 'Cheap to redeploy'],
  },

  {
    id: 'anvil',
    name: 'Anvil',
    title: 'Exo-Frame Pilot',
    description:
      'Tobias Kerr wears three tonnes of experimental powered armour. Short reach, colossal close-quarters output, and a ground slam that puts an entire pack on the floor.',
    flavor: 'The frame was cleared for lifting. The lifting has been reinterpreted.',
    unlockCost: 600,
    deployCost: 190,
    terrain: 'land',
    footprint: 30,
    range: 158,
    damage: 44,
    fireRate: 2.3,
    defaultTargeting: 'closest',
    attack: {
      pattern: 'projectile',
      damageType: 'kinetic',
      projectileSpeed: 740,
      splashRadius: 44,
      splashFalloff: 0.5,
      knockback: 12,
      visual: 'slug',
    },
    ability: {
      id: 'seismicSlam',
      name: 'Seismic Slam',
      description: 'Drives both fists into the ground. Everything in a wide ring is hurled back and left stunned.',
      cooldownMs: 21000,
      kind: 'self',
      radius: 215,
      damage: 290,
      damageType: 'kinetic',
      stun: { durationMs: 1900, chance: 1 },
      visual: 'slam',
    },
    repositionCooldownMs: 8000,
    art: { body: 0x6a5540, accent: 0xffb347, metal: 0xa9a29a, weapon: 'exo', chassis: 'vehicle', scale: 1.08 },
    strengths: ['Highest close-range damage in the game', 'Slam resets an overrun chokepoint', 'Shortest ability cooldown'],
  },
];

export const HEROES_BY_ID: Record<string, HeroDef> = Object.fromEntries(
  HEROES.map((h) => [h.id, h]),
);
