/**
 * Core domain types for Cretaceous Tower Defense.
 *
 * Everything gameplay-facing is described by data (see `src/game/data`) and
 * consumed by systems (see `src/game/systems`). Keeping the vocabulary in one
 * place means balance passes touch data files, never scene code.
 */

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */

export interface Vec2 {
  x: number;
  y: number;
}

/** Convex or concave polygon, in map pixel space. */
export type Polygon = Vec2[];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/* ------------------------------------------------------------------ */
/* Enemy tiers                                                         */
/* ------------------------------------------------------------------ */

export type TierId = 'green' | 'blue' | 'skeleton' | 'orange' | 'red' | 'obsidian';

/** Silhouette markings double as a non-colour durability cue. */
export type TierPattern = 'plain' | 'speckle' | 'bone' | 'stripe' | 'chevron' | 'crackle';

export interface TierDef {
  id: TierId;
  name: string;
  /** 1..6, drives the pip count shown above the health bar. */
  rank: number;
  hpMultiplier: number;
  speedMultiplier: number;
  bountyMultiplier: number;
  /** Flat damage reduction added on top of the species' own armour. */
  armorBonus: number;
  /** Scale bump — tougher animals read as physically bigger. */
  scaleMultiplier: number;
  /** Tint applied to the generated species texture. */
  color: number;
  /** CSS colour for HUD, codex and health bars. */
  cssColor: string;
  pattern: TierPattern;
  description: string;
}

/* ------------------------------------------------------------------ */
/* Damage                                                              */
/* ------------------------------------------------------------------ */

export type DamageType = 'kinetic' | 'piercing' | 'fire' | 'shock' | 'explosive';

export interface BurnSpec {
  dps: number;
  durationMs: number;
}

export interface SlowSpec {
  /** Multiplier applied to movement speed, e.g. 0.55 = 45% slower. */
  factor: number;
  durationMs: number;
  chance: number;
}

export interface StunSpec {
  durationMs: number;
  chance: number;
}

/**
 * A broadcast field that pulls animals off their stride and holds them at the
 * emitter. Every animal in range is affected — there is no headcount limit,
 * because a swarm walking past untouched is the opposite of a lure. What
 * bounds it instead is a per-animal budget: each one can only be held for
 * `holdMs` before it shakes the signal off and ignores the emitter for
 * `recoveryMs`, which is long enough to walk clear. Nothing can be pinned
 * indefinitely, and nothing is immune.
 */
export interface LureSpec {
  radius: number;
  /** How long one animal can be held before it breaks free. */
  holdMs: number;
  /** How long a freed animal ignores the emitter. Must outlast a walk clear. */
  recoveryMs: number;
  /** `holdMs` multiplier for `steadfast` animals — distracted, but briefly. */
  steadfastFactor: number;
  /** How fast, in px/sec, animals that got past are dragged back to it. */
  pullSpeed: number;
}

export interface BuffSpec {
  radius: number;
  fireRateMultiplier: number;
  damageMultiplier: number;
  rangeMultiplier: number;
  /** Which placements benefit. */
  targets: 'machines' | 'all';
}

/** How an attack resolves. One shape keeps data files readable. */
export type AttackPattern =
  | 'projectile' // single travelling shot
  | 'radial' // ring of projectiles in every direction
  | 'cone' // sustained cone (flamethrower)
  | 'hitscan' // instant beam along a line
  | 'chain' // arcs between nearby enemies
  | 'lob' // arcing shell that detonates at a point
  | 'pulse' // stationary emitter that washes an arc around itself
  | 'support'; // no direct damage, applies an aura

export interface AttackSpec {
  pattern: AttackPattern;
  damageType: DamageType;
  /** px/sec for travelling shots. */
  projectileSpeed?: number;
  /** Ring size for `radial`. */
  spikes?: number;
  /** Full arc width in degrees for `cone` and `pulse`. */
  coneAngle?: number;
  /** How often a sustained cone ticks damage, in ms. */
  coneTickMs?: number;
  splashRadius?: number;
  /** Damage multiplier at the edge of a splash, 0..1. */
  splashFalloff?: number;
  chainJumps?: number;
  chainRange?: number;
  /** Extra enemies a shot passes through before expiring. */
  pierceCount?: number;
  /** 0..1 fraction of the target's armour ignored. */
  armorPierce?: number;
  /** Shots cannot be taken at closer than this range. */
  minRange?: number;
  knockback?: number;
  burn?: BurnSpec;
  slow?: SlowSpec;
  stun?: StunSpec;
  buff?: BuffSpec;
  lure?: LureSpec;
  /** Purely presentational hint used by the FX layer. */
  visual?: string;
}

/* ------------------------------------------------------------------ */
/* Defenders, turrets, heroes, fixtures                                */
/* ------------------------------------------------------------------ */

export type TargetMode = 'first' | 'last' | 'strongest' | 'weakest' | 'closest';

export type TerrainAffinity = 'land' | 'water' | 'amphibious';

export type PlacementCategory = 'defender' | 'turret' | 'fixture';

export interface DefenderLevel {
  /** Supply spent to reach this level. Level 1 is the purchase cost. */
  cost: number;
  range: number;
  damage: number;
  /** Shots per second. */
  fireRate: number;
  attack: AttackSpec;
  /** Short line shown on the upgrade button. */
  note: string;
}

/** Parameters the procedural art layer uses to build a unit's sprite. */
export interface UnitArtSpec {
  /** Primary uniform / chassis colour. */
  body: number;
  /** Accent used for gear, straps, panels. */
  accent: number;
  /** Weapon metal colour. */
  metal: number;
  /** Which weapon silhouette to build. */
  weapon:
    | 'dart'
    | 'spikeRing'
    | 'flamer'
    | 'sniper'
    | 'shock'
    | 'launcher'
    | 'wrench'
    | 'boat'
    | 'autocannon'
    | 'tesla'
    | 'rail'
    | 'mortar'
    | 'tank'
    | 'rifle'
    | 'exo'
    | 'beacon'
    | 'rotor';
  /** Machines get a plated base instead of a human silhouette; `air` flies. */
  chassis: 'human' | 'machine' | 'vehicle' | 'air';
  /** Optional headgear flourish for humans. */
  hat?: 'cap' | 'helmet' | 'hood' | 'visor' | 'none';
  scale?: number;
}

/**
 * A defender that flies a beat along the route it was deployed over, instead
 * of holding a fixed position. It runs to the far end of the route, turns,
 * runs back to the objective end, and repeats for the whole match.
 */
export interface PatrolSpec {
  /** Along-route speed, in px/sec. */
  speed: number;
  /** How long the aircraft hangs at each end of the beat before turning, in ms. */
  turnMs: number;
}

export interface DefenderDef {
  id: string;
  name: string;
  /** Occupational title shown under the name. */
  title: string;
  category: PlacementCategory;
  role: string;
  description: string;
  /** One dry line of personality. */
  flavor: string;
  /** Supply cost to deploy in a match. */
  cost: number;
  /** Amber cost to unlock permanently. 0 means available from the start. */
  unlockCost: number;
  terrain: TerrainAffinity;
  /** Footprint radius used for overlap checks. */
  footprint: number;
  defaultTargeting: TargetMode;
  targetModes: TargetMode[];
  /** Cap on how many of this unit one operation may field. Unset means no cap. */
  maxPerMatch?: number;
  /**
   * Set when the unit is airborne: it must be deployed *over* a route rather
   * than beside one, and it patrols that route for the rest of the match.
   */
  patrol?: PatrolSpec;
  levels: [DefenderLevel, DefenderLevel, DefenderLevel];
  art: UnitArtSpec;
  /** Bullet points for the armory card. */
  strengths: string[];
  weaknesses: string[];
}

export interface HeroAbility {
  id: string;
  name: string;
  description: string;
  cooldownMs: number;
  /** Targeted abilities ask for a map click; self abilities fire immediately. */
  kind: 'targeted' | 'self';
  radius?: number;
  damage?: number;
  damageType?: DamageType;
  durationMs?: number;
  /** Number of individual impacts for barrage-style abilities. */
  shots?: number;
  buff?: { fireRateMultiplier: number; damageMultiplier: number };
  stun?: StunSpec;
  burn?: BurnSpec;
  visual: string;
}

export interface HeroDef {
  id: string;
  name: string;
  title: string;
  description: string;
  flavor: string;
  unlockCost: number;
  /** Supply cost to deploy the hero into the match. */
  deployCost: number;
  terrain: TerrainAffinity;
  footprint: number;
  range: number;
  damage: number;
  fireRate: number;
  attack: AttackSpec;
  /** Optional always-on secondary weapon (the tank's coaxial gun). */
  secondary?: {
    range: number;
    damage: number;
    fireRate: number;
    attack: AttackSpec;
  };
  ability: HeroAbility;
  repositionCooldownMs: number;
  defaultTargeting: TargetMode;
  art: UnitArtSpec;
  strengths: string[];
}

export type FixtureKind = 'barricade' | 'shockFence' | 'decoy' | 'supplyCache';

export interface FixtureDef {
  id: string;
  name: string;
  title: string;
  category: 'fixture';
  kind: FixtureKind;
  description: string;
  flavor: string;
  cost: number;
  unlockCost: number;
  terrain: TerrainAffinity;
  footprint: number;
  /** Effect radius (aura / decoy pull / fence width). */
  radius: number;
  /**
   * How much punishment the structure absorbs before it is destroyed; 0 means
   * it cannot be worn out at all. This is a fixture's only life meter —
   * fixtures are never on a countdown, so one deployed into a quiet lane keeps
   * its full integrity however long it waits there.
   */
  integrity: number;
  /** Damage per second dealt to anything inside the field. */
  dps?: number;
  slow?: SlowSpec;
  buff?: BuffSpec;
  /** Supply generated per tick for caches. */
  supplyPerTick?: number;
  supplyTickMs?: number;
  strengths: string[];
  weaknesses: string[];
}

export type PlaceableDef = DefenderDef | FixtureDef;

/* ------------------------------------------------------------------ */
/* Dinosaurs                                                           */
/* ------------------------------------------------------------------ */

export type SpeciesId =
  | 'compsognathus'
  | 'velociraptor'
  | 'dilophosaurus'
  | 'pachycephalosaurus'
  | 'triceratops'
  | 'ankylosaurus'
  | 'carnotaurus'
  | 'parasaurolophus'
  | 'tyrannosaurus'
  | 'spinosaurus'
  | 'mamenchisaurus'
  | 'stegosaurus'
  | 'bonewingDragon'
  | 'boneWhelp';

export type DinoTrait =
  | 'pack' // arrives in numbers
  | 'sprint' // periodic burst of speed
  | 'armored' // shrugs off small hits
  | 'steadfast' // resists slows and stuns
  | 'amphibious' // may use water routes
  | 'herd' // buffs nearby dinosaurs of the same species
  | 'boss'
  | 'rally'; // speeds up when damaged

/** Shape parameters the procedural art layer turns into a sprite. */
export interface DinoBodySpec {
  /** Overall pixel length nose-to-tail before tier scaling. */
  length: number;
  bodyWidth: number;
  bodyLength: number;
  neckLength: number;
  neckWidth: number;
  headLength: number;
  headWidth: number;
  jaw: number;
  tailLength: number;
  tailWidth: number;
  legLength: number;
  legWidth: number;
  legPairs: number;
  stance: 'biped' | 'quadruped';
  /** Distinguishing feature drawn on top of the base silhouette. */
  crown: 'none' | 'frill' | 'crest' | 'dome' | 'sail' | 'plates' | 'fans' | 'horns' | 'tube';
  spines: number;
  /** Tail club / spikes. */
  tailTip: 'none' | 'club' | 'fin' | 'spikes';
  /** Hardware strapped to the torso, drawn over the body. */
  backMount?: 'none' | 'cannon';
  /** Wings spread from the shoulders, drawn behind the body. */
  wings?: 'none' | 'bat';
  /**
   * How far the head is carried above the shoulders, as a fraction of
   * `neckLength`. 0 holds the head level with the back, which is right for
   * almost everything; a sauropod needs its neck to sweep up or it reads as a
   * plank. `neckLength` stays the horizontal run either way.
   */
  neckRise?: number;
  /** Radians of body bob during the walk cycle. */
  bobAmount: number;
}

/**
 * A gun carried by an animal, aimed at the player's units rather than at the
 * objective. Rounds never destroy what they hit — a player who loses a turret
 * to something they cannot shoot back at has lost Supply to bad luck. They
 * knock it offline instead, which is a problem the player can play around.
 */
/**
 * One entry in The Boss Challenges. Picking one appends a single extra round
 * to whichever map is played next, containing nothing but this animal — so
 * every number on it is set against a board the player has had a full match
 * to build, not against a wave budget.
 */
export interface BossDef {
  id: string;
  name: string;
  title: string;
  /** The animal that walks in. */
  species: SpeciesId;
  tier: TierId;
  description: string;
  flavor: string;
  /** Amber paid the first time this boss is put down on a given map. */
  amberReward: number;
  /** How long after the round opens the animal appears. */
  entranceMs: number;
  threats: string[];
  counters: string[];
}

export interface BossWeaponSpec {
  /** How far the gun reaches, in px. */
  range: number;
  /** Rounds per second. */
  fireRate: number;
  /** Blast radius at the impact point. */
  splashRadius: number;
  /** How long a unit caught in the blast is knocked offline. */
  stunMs: number;
  /** Time the round spends in the air, so the player can read the warning. */
  travelMs: number;
  /** Grace period after arriving before the first round is sent. */
  openingDelayMs: number;
}

/**
 * A portal an animal opens ahead of itself, and what walks out of it.
 *
 * The summons are spawned onto the summoner's own route, ahead of it, so they
 * arrive between the boss and the objective rather than behind the player's
 * line. A boss that could place enemies anywhere would not be a fight.
 */
export interface SummonSpec {
  /** Simulation ms between portals. */
  intervalMs: number;
  /** Grace period after arriving before the first portal opens. */
  firstAtMs: number;
  /** How many walk out of each portal. */
  count: number;
  species: SpeciesId;
  tier: TierId;
  /** How far ahead along the route the portal opens, in px. */
  leadPx: number;
  /** Time the portal is open before anything comes through. */
  openMs: number;
  /** Hard cap on how many of these one summoner may have alive at once. */
  maxAlive: number;
}

export interface SpeciesDef {
  id: SpeciesId;
  name: string;
  /** Codex heading, deliberately not a real binomial. */
  designation: string;
  baseHp: number;
  /** px/sec at green tier. */
  baseSpeed: number;
  /** Flat reduction applied to every incoming hit. */
  armor: number;
  /** Objective health removed on arrival. */
  objectiveDamage: number;
  /** Base supply granted on defeat, before tier multiplier. */
  bounty: number;
  traits: DinoTrait[];
  /**
   * Overrides the tier colour for the hide. Tier colour is how durability is
   * read at a glance, so only a one-of-a-kind animal should set this — a boss
   * that arrives alone, where there is no tier comparison to make.
   */
  hide?: number;
  /** A weapon that shoots back at the player's units. See `BossWeaponSpec`. */
  weapon?: BossWeaponSpec;
  /** A portal this animal opens to bring friends. See `SummonSpec`. */
  summon?: SummonSpec;
  /**
   * Multiplier on incoming damage of a given type, applied after armour. A
   * value below 1 is resistance. Use it where a creature's construction, not
   * its plating, is what defeats a weapon — plating is what `armor` is for.
   */
  resist?: Partial<Record<DamageType, number>>;
  /** Extra speed multiplier while sprinting, for `sprint` carriers. */
  sprintMultiplier?: number;
  sprintDurationMs?: number;
  sprintIntervalMs?: number;
  body: DinoBodySpec;
  codex: {
    threat: string;
    speedLabel: string;
    durabilityLabel: string;
    trait: string;
    blurb: string;
  };
}

/* ------------------------------------------------------------------ */
/* Maps                                                                */
/* ------------------------------------------------------------------ */

export type TerrainKind = 'water' | 'lava' | 'rock' | 'structure';

export interface TerrainRegion {
  kind: TerrainKind;
  polygon: Polygon;
  /** Rock and structures may block firing lines. */
  blocksSight?: boolean;
  /** Purely visual elevation cue. */
  height?: number;
}

export interface PathDef {
  id: string;
  waypoints: Vec2[];
  /** Half-width of the travelled corridor, in px. */
  width: number;
  /** Dinosaurs on this route swim rather than walk. */
  aquatic?: boolean;
}

export interface SpawnPointDef {
  id: string;
  x: number;
  y: number;
  pathId: string;
  label: string;
}

export interface ObjectiveDef {
  name: string;
  kind: 'station' | 'evac' | 'comms' | 'lab' | 'settlement' | 'generator';
  x: number;
  y: number;
  radius: number;
  hp: number;
}

export type DecorKind =
  | 'tree'
  | 'palm'
  | 'fern'
  | 'boulder'
  | 'reed'
  | 'crate'
  | 'barrel'
  | 'fence'
  | 'tent'
  | 'antenna'
  | 'vent'
  | 'bone'
  | 'lamp'
  | 'deadTree';

export interface DecorItem {
  kind: DecorKind;
  x: number;
  y: number;
  scale?: number;
  rotation?: number;
}

export interface MapPalette {
  ground: number;
  groundAlt: number;
  groundDeep: number;
  path: number;
  pathEdge: number;
  foliage: number;
  foliageDark: number;
  /** Exposed rock and cliff faces. Kept separate so each site reads distinctly. */
  rock: number;
  accent: number;
  fog: number;
}

export interface SpawnGroup {
  species: SpeciesId;
  tier: TierId;
  count: number;
  /** Gap between individuals, in ms. */
  intervalMs: number;
  /** Offset from the start of the wave, in ms. */
  delayMs: number;
  spawnId?: string;
}

export interface WaveDef {
  index: number;
  name?: string;
  boss?: boolean;
  /** Supply granted when the wave is cleared. */
  reward: number;
  groups: SpawnGroup[];
}

export interface MapDef {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  theme: 'jungle' | 'wetlands' | 'volcanic' | 'canyon';
  difficulty: 1 | 2 | 3 | 4 | 5;
  /** Amber cost to unlock. 0 means unlocked from the start. */
  unlockCost: number;
  /** Total stars needed across all maps before this one can be bought. */
  starsRequired: number;
  width: number;
  height: number;
  palette: MapPalette;
  objective: ObjectiveDef;
  paths: PathDef[];
  spawns: SpawnPointDef[];
  terrain: TerrainRegion[];
  decor: DecorItem[];
  waves: WaveDef[];
  /** Starting supply for the match. */
  startingSupply: number;
  /** Headline environmental features for the map-select card. */
  features: string[];
  expectedSpecies: SpeciesId[];
  /** Amber paid the first time the map is beaten. */
  firstClearAmber: number;
  /** Amber per star, awarded for newly earned stars. */
  amberPerStar: number;
}

/* ------------------------------------------------------------------ */
/* Challenges                                                          */
/* ------------------------------------------------------------------ */

export type ChallengeRuleId =
  | 'noTurrets'
  | 'rangersOnly'
  | 'fragileObjective'
  | 'swarm'
  | 'heavyweights'
  | 'speedRush'
  | 'noHero'
  | 'holdTheLine';

export interface ChallengeDef {
  id: string;
  name: string;
  description: string;
  flavor: string;
  mapId: string;
  rules: ChallengeRuleId[];
  /** Multipliers / overrides applied by the rules. */
  modifiers: {
    objectiveHpMultiplier?: number;
    enemySpeedMultiplier?: number;
    enemyCountMultiplier?: number;
    startingSupplyMultiplier?: number;
    allowedCategories?: PlacementCategory[];
    allowedDefenderIds?: string[];
    heroAllowed?: boolean;
    /** Only run this many waves; used by "hold for N waves". */
    waveLimit?: number;
    /** Force every enemy up at least this many tiers. */
    tierBoost?: number;
  };
  amberReward: number;
  /** Stars needed before the challenge appears. */
  starsRequired: number;
}

/* ------------------------------------------------------------------ */
/* Match results                                                       */
/* ------------------------------------------------------------------ */

/**
 * How a match ended. `abandoned` is a loss that the player chose, and is
 * distinguished from a defeat so the results screen can say so honestly —
 * the rewards are identical either way.
 */
export type MatchEndReason = 'victory' | 'defeat' | 'abandoned';

export interface MatchResult {
  mapId: string;
  challengeId?: string;
  endReason: MatchEndReason;
  /** Always `endReason === 'victory'`. Kept because reward rules read it. */
  victory: boolean;
  stars: 0 | 1 | 2 | 3;
  objectiveHpRemaining: number;
  objectiveHpMax: number;
  wavesCleared: number;
  wavesTotal: number;
  kills: number;
  bossesDefeated: number;
  supplyEarned: number;
  /** Gross Supply committed during the match; refunds do not reduce it. */
  supplySpent: number;
  /** Defenders, turrets, fixtures and the hero, counted once at deployment. */
  unitsPlaced: number;
  upgradesPurchased: number;
  amberEarned: number;
  amberBreakdown: { label: string; amount: number }[];
  durationMs: number;
  speciesSeen: SpeciesId[];
  /** Feeds the codex's lifetime tally. */
  killsBySpecies: Partial<Record<SpeciesId, number>>;
  newlyUnlockedStars: number;
}
