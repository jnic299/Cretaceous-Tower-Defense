import { describe, expect, it } from 'vitest';
import { BOSSES, BOSSES_BY_ID, bossRound, withBossRound } from '../src/game/data/bosses';
import { MAPS, RESEARCH_OUTPOST } from '../src/game/data/maps';
import { SPECIES } from '../src/game/data/dinosaurs';
import { TIERS } from '../src/game/data/tiers';
import { DEFENDERS } from '../src/game/data/defenders';
import { TURRETS } from '../src/game/data/turrets';
import { HEROES_BY_ID } from '../src/game/data/heroes';
import { FIXTURES_BY_ID } from '../src/game/data/fixtures';
import { waveEnemyCount, variantsInWaves } from '../src/game/data/waves';
import { effectiveArmor, scaledHp, scaledSpeed } from '../src/game/systems/combatMath';
import { Dino } from '../src/game/entities/Dino';
import { DefenderUnit, HeroUnit } from '../src/game/entities/PlacedUnit';
import { FixtureUnit } from '../src/game/entities/Fixture';
import { BossWeaponSystem, type Suppressible } from '../src/game/systems/BossWeaponSystem';
import { planSummon } from '../src/game/systems/summoning';
import { SimulationClock } from '../src/game/systems/SimulationClock';
import { MapGeometry, samplePathAt, type PathRuntime } from '../src/game/systems/MapGeometry';
import { CombatSystem } from '../src/game/systems/CombatSystem';
import { SpatialGrid } from '../src/game/systems/SpatialGrid';
import { ProjectileSystem } from '../src/game/systems/ProjectileSystem';
import type { AudioManager } from '../src/audio/AudioManager';
import type { EffectsSystem } from '../src/game/systems/EffectsSystem';
import type { DamageType, DefenderDef, MatchResult } from '../src/game/types';
import { createProfile } from '../src/progression/profile';
import { normalizeProfile } from '../src/persistence/migrations';
import { applyMatchResult } from '../src/progression/applyResult';
import { asScene, fakeScene } from './support/fakeScene';

/**
 * The Boss Challenges: an extra round on the end of a map containing one
 * animal, and a gun on that animal that shoots back at the player's units.
 *
 * The two things worth pinning are that the round is *added* rather than
 * substituted — the whole challenge is meeting it with a finished board — and
 * that the gun suppresses without ever destroying. A player who loses a turret
 * to something they cannot shoot at has lost Supply to bad luck.
 */

const path: PathRuntime = new MapGeometry(RESEARCH_OUTPOST).paths[0];
const TODD = BOSSES_BY_ID.todd;
const RANGER = DEFENDERS.find((d) => d.id === 'ranger')!;
const SENTRY = TURRETS.find((t) => t.id === 'sentryTurret')! as unknown as DefenderDef;
const FRAME_MS = 16;

describe('the boss roster', () => {
  it('ships T.O.D.D. with a working species behind him', () => {
    expect(BOSSES.length).toBeGreaterThan(0);
    for (const boss of BOSSES) {
      const species = SPECIES[boss.species];
      expect(species, boss.id).toBeTruthy();
      expect(TIERS[boss.tier], boss.id).toBeTruthy();
      expect(species.traits, boss.id).toContain('boss');
      expect(boss.amberReward, boss.id).toBeGreaterThan(0);
      expect(boss.threats.length, boss.id).toBeGreaterThan(0);
      expect(boss.counters.length, boss.id).toBeGreaterThan(0);
    }
  });

  it('gives a boss far more health than the heaviest thing in an ordinary wave', () => {
    // It arrives alone against a finished board, so it is sized against the
    // board rather than against a wave budget.
    const ordinary = Object.values(SPECIES)
      .filter((s) => !BOSSES.some((b) => b.species === s.id))
      .map((s) => s.baseHp);
    for (const boss of BOSSES) {
      expect(SPECIES[boss.species].baseHp, boss.id).toBeGreaterThan(Math.max(...ordinary) * 3);
    }
  });

  it('uses unique ids', () => {
    expect(new Set(BOSSES.map((b) => b.id)).size).toBe(BOSSES.length);
  });
});

describe('the boss round', () => {
  it('is appended to a map rather than replacing any of its waves', () => {
    for (const map of MAPS) {
      const withBoss = withBossRound(map.waves, TODD);
      expect(withBoss.length, map.id).toBe(map.waves.length + 1);
      // Every original wave survives, in order and untouched.
      expect(withBoss.slice(0, map.waves.length)).toEqual(map.waves);
    }
  });

  it('contains the boss and nothing else', () => {
    const round = bossRound(TODD, 12);
    expect(round.groups).toHaveLength(1);
    expect(round.groups[0].species).toBe(TODD.species);
    expect(round.groups[0].count).toBe(1);
    expect(waveEnemyCount(round)).toBe(1);
    expect(round.boss).toBe(true);
  });

  it('numbers itself as the map\'s new final wave', () => {
    for (const map of MAPS) {
      const withBoss = withBossRound(map.waves, TODD);
      const last = withBoss[withBoss.length - 1];
      expect(last.index, map.id).toBe(map.waves.length);
      expect(last.name, map.id).toBe(TODD.name);
    }
  });

  it('leaves the map alone when no boss is armed', () => {
    expect(withBossRound(RESEARCH_OUTPOST.waves, null)).toBe(RESEARCH_OUTPOST.waves);
    expect(withBossRound(RESEARCH_OUTPOST.waves, undefined)).toBe(RESEARCH_OUTPOST.waves);
  });

  it('brings its sprite into the set the match pre-bakes', () => {
    // Art is baked from the wave table, so a boss missing from it would walk
    // on as a missing texture.
    const plain = variantsInWaves(RESEARCH_OUTPOST.waves);
    const withBoss = variantsInWaves(withBossRound(RESEARCH_OUTPOST.waves, TODD));
    expect(plain.some((v) => v.species === TODD.species)).toBe(false);
    expect(withBoss.some((v) => v.species === TODD.species && v.tier === TODD.tier)).toBe(true);
  });
});

/* ------------------------------------------------------------------ */
/* The gun                                                             */
/* ------------------------------------------------------------------ */

interface Harness {
  clock: SimulationClock;
  weapons: BossWeaponSystem;
  boss: Dino;
  run(simMs: number, onFrame?: (now: number) => void): void;
}

/** T.O.D.D. on the route with `targets` standing around him. */
function harness(targets: Suppressible[], bossAt = 600): Harness {
  const scene = fakeScene();
  const clock = new SimulationClock();

  const boss = new Dino(asScene(scene));
  boss.spawn(SPECIES[TODD.species], TIERS[TODD.tier], path, 0, 1, clock.now);
  boss.progress = bossAt;
  boss.update(clock.now, 0);

  const weapons = new BossWeaponSystem({
    scene: asScene(scene),
    clock,
    effects: new Proxy({}, { get: () => () => {} }) as unknown as EffectsSystem,
    onSuppressed: () => {},
  });
  weapons.dinos = [boss];
  weapons.targets = targets;

  return {
    clock,
    weapons,
    boss,
    run(simMs, onFrame) {
      for (let i = 0; i < Math.ceil(simMs / FRAME_MS); i++) {
        clock.advance(FRAME_MS);
        weapons.update(clock.now);
        onFrame?.(clock.now);
      }
    },
  };
}

/** A unit standing at a fixed point, which is all the gun cares about. */
function unitAt(x: number, y: number): DefenderUnit {
  return new DefenderUnit(asScene(fakeScene()), `u-${x}-${y}`, RANGER, x, y);
}

describe('the boss gun', () => {
  const WEAPON = SPECIES[TODD.species].weapon!;

  it('is configured to reach past the defences it is shooting at', () => {
    // A gun that outranges nothing would never be a threat; one that can be
    // answered by nothing would not be a fight.
    expect(WEAPON.range).toBeGreaterThan(SENTRY.levels[0].range);
    expect(WEAPON.stunMs).toBeGreaterThan(0);
    expect(WEAPON.travelMs).toBeGreaterThan(300);
    expect(WEAPON.openingDelayMs).toBeGreaterThan(0);
  });

  it('holds its fire for the opening delay rather than shelling on arrival', () => {
    const target = unitAt(path.points[0].x, path.points[0].y);
    const h = harness([target]);
    // Park it right next to the target so range is never the reason.
    h.boss.x = target.x + 40;
    h.boss.y = target.y;

    h.run(WEAPON.openingDelayMs - 200);
    expect(target.isStunned(h.clock.now)).toBe(false);
  });

  it('knocks a defender offline once a round lands', () => {
    const h = harness([]);
    const target = unitAt(h.boss.x + 60, h.boss.y);
    h.weapons.targets = [target];

    h.run(WEAPON.openingDelayMs + WEAPON.travelMs + 200);
    expect(target.isStunned(h.clock.now)).toBe(true);
  });

  it('never destroys what it hits', () => {
    // The whole contract of the gun: a hit is a suppression, not a loss.
    const h = harness([]);
    const fixture = new FixtureUnit(
      asScene(fakeScene()),
      'f1',
      FIXTURES_BY_ID.barricade,
      h.boss.x + 50,
      h.boss.y,
      0,
    );
    h.weapons.targets = [fixture];

    h.run(40_000);
    expect(fixture.alive).toBe(true);
    expect(fixture.integrity).toBe(fixture.maxIntegrity);
  });

  it('shells turrets, fixtures and the hero alike', () => {
    const scene = fakeScene();
    const h = harness([]);
    const turret = new DefenderUnit(asScene(scene), 't', SENTRY, h.boss.x + 30, h.boss.y);
    const fixture = new FixtureUnit(
      asScene(scene),
      'f',
      FIXTURES_BY_ID.barricade,
      h.boss.x + 40,
      h.boss.y + 10,
      0,
    );
    const hero = new HeroUnit(asScene(scene), 'h', HEROES_BY_ID.ironside, h.boss.x + 20, h.boss.y - 20);
    h.weapons.targets = [turret, fixture, hero];

    h.run(WEAPON.openingDelayMs + WEAPON.travelMs + 200);
    const now = h.clock.now;
    // They are inside one blast of each other, so one round covers all three.
    expect([turret.isStunned(now), fixture.isStunned(now), hero.isStunned(now)]).toEqual([
      true,
      true,
      true,
    ]);
  });

  it('aims at the cluster, so spreading a line out is a real answer', () => {
    const h = harness([]);
    // Three units packed inside one blast, and one on its own that is nearer
    // to the gun but more than a blast radius clear of the others.
    const packed = [
      unitAt(h.boss.x + 150, h.boss.y),
      unitAt(h.boss.x + 160, h.boss.y + 14),
      unitAt(h.boss.x + 145, h.boss.y - 16),
    ];
    const lone = unitAt(h.boss.x + 70, h.boss.y + 210);
    expect(Math.hypot(lone.x - packed[0].x, lone.y - packed[0].y)).toBeGreaterThan(
      WEAPON.splashRadius,
    );
    h.weapons.targets = [...packed, lone];

    h.run(WEAPON.openingDelayMs + WEAPON.travelMs + 200);
    const now = h.clock.now;
    for (const p of packed) expect(p.isStunned(now)).toBe(true);
    expect(lone.isStunned(now)).toBe(false);
  });

  it('leaves alone anything standing outside its reach', () => {
    const h = harness([]);
    const far = unitAt(h.boss.x + WEAPON.range + 220, h.boss.y);
    h.weapons.targets = [far];

    h.run(30_000);
    expect(far.isStunned(h.clock.now)).toBe(false);
  });

  it('does not spend rounds on units that are already down', () => {
    const h = harness([]);
    const near = unitAt(h.boss.x + 40, h.boss.y);
    h.weapons.targets = [near];
    h.run(WEAPON.openingDelayMs + WEAPON.travelMs + 100);
    expect(near.isStunned(h.clock.now)).toBe(true);

    // While that one is down and nothing else is standing, the gun holds.
    const before = h.clock.now;
    let fired = false;
    h.run(600, () => {
      if (h.weapons.incoming.length > 0) fired = true;
    });
    expect(fired).toBe(false);
    expect(h.clock.now).toBeGreaterThan(before);
  });

  it('lets a suppressed unit come back on its own', () => {
    const h = harness([]);
    const target = unitAt(h.boss.x + 40, h.boss.y);
    h.weapons.targets = [target];
    h.run(WEAPON.openingDelayMs + WEAPON.travelMs + 50);
    const stunnedAt = h.clock.now;
    expect(target.isStunned(stunnedAt)).toBe(true);
    // Suppression is temporary by contract.
    expect(target.stunnedUntil).toBeLessThanOrEqual(stunnedAt + WEAPON.stunMs + FRAME_MS);
  });

  it('runs its rounds on simulation time, so pause and speed apply', () => {
    // Identical simulation spans must produce identical outcomes however many
    // real frames were spent covering them.
    const outcome = (frameMs: number) => {
      const scene = fakeScene();
      const clock = new SimulationClock();
      const boss = new Dino(asScene(scene));
      boss.spawn(SPECIES[TODD.species], TIERS[TODD.tier], path, 0, 1, clock.now);
      boss.update(clock.now, 0);
      const target = unitAt(boss.x + 40, boss.y);
      const weapons = new BossWeaponSystem({
        scene: asScene(scene),
        clock,
        effects: new Proxy({}, { get: () => () => {} }) as unknown as EffectsSystem,
        onSuppressed: () => {},
      });
      weapons.dinos = [boss];
      weapons.targets = [target];

      const span = WEAPON.openingDelayMs + WEAPON.travelMs + 400;
      for (let t = 0; t < span; t += frameMs) {
        clock.advance(frameMs);
        weapons.update(clock.now);
      }
      return target.stunnedUntil;
    };

    // 8ms and 32ms steps cover the same simulation; the deadline must match.
    expect(Math.round(outcome(8) / 100)).toBe(Math.round(outcome(32) / 100));
  });

  it('never leaves a round in the air unaccounted for', () => {
    const h = harness([]);
    h.weapons.targets = [unitAt(h.boss.x + 40, h.boss.y)];
    h.run(30_000);
    // Each round clears itself on landing, so the in-flight list cannot grow
    // without bound over a long round.
    expect(h.weapons.incoming.length).toBeLessThanOrEqual(1);
  });
});

/* ------------------------------------------------------------------ */
/* What suppression actually costs the player                          */
/* ------------------------------------------------------------------ */

describe('a suppressed unit', () => {
  /** A sentry beside the route with one animal walking into its range. */
  function board(stunMs: number) {
    const scene = fakeScene();
    const geometry = new MapGeometry(RESEARCH_OUTPOST);
    const grid = new SpatialGrid(RESEARCH_OUTPOST.width, RESEARCH_OUTPOST.height, 96);
    const clock = new SimulationClock();

    const combat = new CombatSystem({
      scene: asScene(scene),
      geometry,
      grid,
      effects: new Proxy({}, { get: () => () => {} }) as unknown as EffectsSystem,
      audio: { play: () => {} } as unknown as AudioManager,
      hooks: { onKill: () => {} },
    });
    const projectiles = new ProjectileSystem(asScene(scene), grid, combat);
    combat.attachProjectiles(projectiles);

    const spot = samplePathAt(path, 600);
    const unit = new DefenderUnit(
      asScene(scene),
      'u',
      SENTRY,
      spot.x - Math.sin(spot.angle) * 56,
      spot.y + Math.cos(spot.angle) * 56,
    );
    if (stunMs > 0) unit.stun(0, stunMs);

    const dino = new Dino(asScene(scene));
    dino.spawn(SPECIES.triceratops, TIERS.green, path, 0, 1, clock.now);
    dino.progress = 600;
    dino.laneOffset = 0;
    dino.maxHp = 1e6;
    dino.hp = 1e6;
    dino.update(clock.now, 0);

    combat.dinos = [dino];
    combat.defenders = [unit];
    combat.fixtures = [];

    for (let i = 0; i < Math.ceil(2000 / FRAME_MS); i++) {
      clock.advance(FRAME_MS);
      const now = clock.now;
      dino.update(now, FRAME_MS);
      grid.rebuild([dino]);
      combat.update(now, FRAME_MS);
      projectiles.update(FRAME_MS);
    }
    return unit;
  }

  it('stops shooting while it is down, and shoots again once it is up', () => {
    const suppressed = board(5000);
    const working = board(0);
    expect(suppressed.damageDealt).toBe(0);
    expect(working.damageDealt).toBeGreaterThan(0);
  });

  it('keeps everything the player paid for', () => {
    // Suppression must never read as a loss: same level, same investment.
    const unit = board(5000);
    expect(unit.level).toBe(0);
    expect(unit.sellValue).toBe(board(0).sellValue);
  });

  it('comes back without anything having to clear it', () => {
    const unit = board(900);
    // 900ms of stun inside a 2000ms run: it fired in the remainder.
    expect(unit.damageDealt).toBeGreaterThan(0);
  });
});

/* ------------------------------------------------------------------ */
/* Arming the mode, and what a clear is worth                          */
/* ------------------------------------------------------------------ */

describe('the armed challenge on a profile', () => {
  it('is off for a new profile', () => {
    expect(createProfile().selectedBossId).toBeNull();
  });

  it('survives a save that predates the mode entirely', () => {
    // Old saves have no boss fields at all; they must load with the mode off
    // rather than refusing to load.
    const old = normalizeProfile({ amber: 500, unlocked: { defenders: ['ranger'] } });
    expect(old.selectedBossId).toBeNull();
    expect(old.bossResults).toEqual({});
    expect(old.amber).toBe(500);
  });

  it('round-trips an armed challenge', () => {
    const armed = normalizeProfile({ ...createProfile(), selectedBossId: 'todd' });
    expect(armed.selectedBossId).toBe('todd');
  });

  it('treats a corrupt selection as the mode being off', () => {
    for (const bad of [42, {}, [], true]) {
      expect(normalizeProfile({ ...createProfile(), selectedBossId: bad }).selectedBossId).toBeNull();
    }
  });
});

describe('putting a boss down', () => {
  const result = (victory: boolean): MatchResult => ({
    mapId: RESEARCH_OUTPOST.id,
    endReason: victory ? 'victory' : 'defeat',
    victory,
    stars: 0,
    objectiveHpRemaining: victory ? 100 : 0,
    objectiveHpMax: 100,
    wavesCleared: victory ? 13 : 4,
    wavesTotal: 13,
    kills: 60,
    bossesDefeated: victory ? 1 : 0,
    supplyEarned: 900,
    supplySpent: 640,
    unitsPlaced: 11,
    upgradesPurchased: 4,
    amberEarned: 0,
    amberBreakdown: [],
    durationMs: 300_000,
    speciesSeen: [],
    killsBySpecies: {},
    newlyUnlockedStars: 0,
  });

  it('pays the bounty the first time, and never again on that map', () => {
    const fresh = createProfile();
    const first = applyMatchResult(fresh, result(true), RESEARCH_OUTPOST, undefined, { boss: TODD });
    expect(first.profile.amber - fresh.amber).toBeGreaterThanOrEqual(TODD.amberReward);
    expect(first.profile.bossResults.todd.defeatedOn).toEqual([RESEARCH_OUTPOST.id]);

    const second = applyMatchResult(first.profile, result(true), RESEARCH_OUTPOST, undefined, {
      boss: TODD,
    });
    const repeatGain = second.profile.amber - first.profile.amber;
    const firstGain = first.profile.amber - fresh.amber;
    expect(repeatGain).toBeLessThan(firstGain);
    expect(second.profile.bossResults.todd.defeatedOn).toEqual([RESEARCH_OUTPOST.id]);
    expect(second.profile.bossResults.todd.attempts).toBe(2);
  });

  it('pays again on a map it has not been beaten on', () => {
    const fresh = createProfile();
    const outpost = applyMatchResult(fresh, result(true), RESEARCH_OUTPOST, undefined, { boss: TODD });
    const other = MAPS.find((m) => m.id !== RESEARCH_OUTPOST.id)!;
    const second = applyMatchResult(
      outpost.profile,
      { ...result(true), mapId: other.id },
      other,
      undefined,
      { boss: TODD },
    );
    expect(second.profile.bossResults.todd.defeatedOn).toEqual([RESEARCH_OUTPOST.id, other.id]);
    expect(second.profile.amber - outpost.profile.amber).toBeGreaterThanOrEqual(TODD.amberReward);
  });

  it('records a loss as an attempt and pays no bounty', () => {
    const fresh = createProfile();
    const lost = applyMatchResult(fresh, result(false), RESEARCH_OUTPOST, undefined, { boss: TODD });
    expect(lost.profile.bossResults.todd.defeatedOn).toEqual([]);
    expect(lost.profile.bossResults.todd.attempts).toBe(1);
    expect(lost.profile.amber - fresh.amber).toBeLessThan(TODD.amberReward);
  });

  it('leaves the boss record alone on an ordinary run', () => {
    const fresh = createProfile();
    const plain = applyMatchResult(fresh, result(true), RESEARCH_OUTPOST);
    expect(plain.profile.bossResults).toEqual({});
  });
});

/* ------------------------------------------------------------------ */
/* The Bonewing Dragon                                                 */
/* ------------------------------------------------------------------ */

describe('the Bonewing Dragon', () => {
  const BONEWING = BOSSES_BY_ID.bonewing;
  const DRAGON = SPECIES[BONEWING.species];
  const WHELP = SPECIES.boneWhelp;

  it('brings what it summons into the set the match pre-bakes', () => {
    // Found in play: the whelps walked on as black squares. Nothing threw —
    // Phaser substitutes a placeholder for a texture that was never baked, so
    // the only symptom was on screen. The art set is built from the wave
    // table, and no wave group ever names a summoned species, so the walk has
    // to follow `summon` to reach it.
    const baked = variantsInWaves(withBossRound(RESEARCH_OUTPOST.waves, BONEWING));
    const spec = DRAGON.summon!;
    expect(
      baked.some((v) => v.species === spec.species && v.tier === spec.tier),
      'the summoned species is missing from the pre-baked art set',
    ).toBe(true);
    // And it is there because the dragon is: without the boss round it has no
    // reason to be baked, which is what keeps the set as small as it should be.
    const plain = variantsInWaves(RESEARCH_OUTPOST.waves);
    expect(plain.some((v) => v.species === spec.species)).toBe(false);
  });

  it('cannot hang the pre-bake walk if something summons its own kind', () => {
    // The walk is transitive, so the guard against revisiting a pair is what
    // stops a self-summoning species spinning. Asserted on a synthetic table
    // rather than waiting for the data to acquire that shape.
    const selfSummon = {
      ...DRAGON,
      summon: { ...DRAGON.summon!, species: DRAGON.id, tier: BONEWING.tier },
    };
    const original = SPECIES[DRAGON.id];
    (SPECIES as Record<string, typeof DRAGON>)[DRAGON.id] = selfSummon;
    try {
      const baked = variantsInWaves(withBossRound(RESEARCH_OUTPOST.waves, BONEWING));
      expect(baked.filter((v) => v.species === DRAGON.id)).toHaveLength(1);
    } finally {
      (SPECIES as Record<string, typeof DRAGON>)[DRAGON.id] = original;
    }
  });

  it('is a harder boss than T.O.D.D. on both health and armour', () => {
    const todd = SPECIES[BOSSES_BY_ID.todd.species];
    const toddTier = TIERS[BOSSES_BY_ID.todd.tier];
    const tier = TIERS[BONEWING.tier];
    expect(scaledHp(DRAGON, tier)).toBeGreaterThan(scaledHp(todd, toddTier));
    expect(effectiveArmor(DRAGON, tier)).toBeGreaterThan(effectiveArmor(todd, toddTier));
  });

  it('opens its round rather than arriving part-way through it', () => {
    expect(BONEWING.entranceMs).toBe(0);
    const round = bossRound(BONEWING, 9);
    expect(round.groups[0].delayMs).toBe(0);
  });

  it('can be shot like anything else on the ground', () => {
    // It is a dragon, but it walks the route and takes fire from every
    // ordinary defender. Nothing about it is airborne or untargetable.
    expect(DRAGON.traits).not.toContain('amphibious');
    expect(scaledSpeed(DRAGON, TIERS[BONEWING.tier])).toBeGreaterThan(0);
    expect(DRAGON.resist?.kinetic ?? 1).toBe(1);
    expect(DRAGON.resist?.explosive ?? 1).toBe(1);
    expect(DRAGON.resist?.fire ?? 1).toBe(1);
    expect(DRAGON.resist?.shock ?? 1).toBe(1);
  });

  it('summons Skeleton-tier whelps, and only ahead of itself', () => {
    const summon = DRAGON.summon!;
    expect(summon).toBeTruthy();
    expect(summon.species).toBe('boneWhelp');
    expect(summon.tier).toBe('skeleton');
    expect(summon.leadPx).toBeGreaterThan(0);
    expect(summon.count).toBeGreaterThan(0);
    expect(summon.maxAlive).toBeGreaterThanOrEqual(summon.count);
    // The portal has to be visible before anything uses it, or the arrival
    // is unreactable.
    expect(summon.openMs).toBeGreaterThan(400);
  });

  it('keeps the whelps killable, so a portal is pressure and not a wall', () => {
    const tier = TIERS.skeleton;
    expect(scaledHp(WHELP, tier)).toBeLessThan(scaledHp(SPECIES.velociraptor, TIERS.orange));
    expect(WHELP.traits).not.toContain('boss');
  });
});

describe('damage resistance', () => {
  /** One shot of `type` into a lone animal, through the real combat system. */
  function hit(speciesId: keyof typeof SPECIES, type: DamageType, damage: number, pierce: number) {
    const scene = fakeScene();
    const grid = new SpatialGrid(RESEARCH_OUTPOST.width, RESEARCH_OUTPOST.height, 96);
    const combat = new CombatSystem({
      scene: asScene(scene),
      geometry: new MapGeometry(RESEARCH_OUTPOST),
      grid,
      effects: new Proxy({}, { get: () => () => {} }) as unknown as EffectsSystem,
      audio: { play: () => {} } as unknown as AudioManager,
      hooks: { onKill: () => {} },
    });
    const d = new Dino(asScene(scene));
    d.spawn(SPECIES[speciesId], TIERS.skeleton, path, 0, 1, 0);
    d.maxHp = 1e9;
    d.hp = 1e9;
    combat.dinos = [d];
    combat.defenders = [];
    combat.fixtures = [];
    combat.applyDamage(d, damage, type, { armorPierce: pierce, quiet: true }, null);
    return 1e9 - d.hp;
  }

  it('cuts a rail round down, because a rail round is piercing', () => {
    // The Heavy Rail Turret's level-three shot: 395 damage, full armour pierce.
    const onDragon = hit('bonewingDragon', 'piercing', 395, 1);
    const onOrdinary = hit('triceratops', 'piercing', 395, 1);
    expect(onDragon).toBeLessThan(onOrdinary * 0.45);
  });

  it('leaves every other kind of damage alone', () => {
    // Same raw number, same armour, through a type the body does couple with.
    const piercing = hit('bonewingDragon', 'piercing', 400, 1);
    const explosive = hit('bonewingDragon', 'explosive', 400, 1);
    expect(explosive).toBeGreaterThan(piercing * 2.5);
  });

  it('applies after armour rather than instead of it', () => {
    // An unpierced hit is cut twice: once by 30 armour, once by the resist.
    const pierced = hit('bonewingDragon', 'piercing', 400, 1);
    const blunt = hit('bonewingDragon', 'piercing', 400, 0);
    expect(blunt).toBeLessThan(pierced);
  });

  it('does not touch an animal with no resistance of its own', () => {
    const armoured = hit('ankylosaurus', 'piercing', 200, 1);
    expect(armoured).toBeCloseTo(200, 5);
  });
});

describe('where a portal opens', () => {
  const spec = SPECIES.bonewingDragon.summon!;

  it('opens ahead of the summoner, on its own route', () => {
    const plan = planSummon({ spec, summonerProgress: 500, pathLength: 3000, aliveOfSpecies: 0 })!;
    expect(plan.progress).toBe(500 + spec.leadPx);
    expect(plan.count).toBe(spec.count);
  });

  it('never opens past the end of the road', () => {
    // Arrivals beyond the objective would already be home.
    const plan = planSummon({ spec, summonerProgress: 2950, pathLength: 3000, aliveOfSpecies: 0 })!;
    expect(plan.progress).toBeLessThanOrEqual(3000 - 20);
    expect(plan.progress).toBeGreaterThan(0);
  });

  it('trims the headcount to the cap, then skips the portal entirely', () => {
    const nearCap = planSummon({
      spec,
      summonerProgress: 400,
      pathLength: 3000,
      aliveOfSpecies: spec.maxAlive - 1,
    })!;
    expect(nearCap.count).toBe(1);

    const atCap = planSummon({
      spec,
      summonerProgress: 400,
      pathLength: 3000,
      aliveOfSpecies: spec.maxAlive,
    });
    expect(atCap).toBeNull();
  });

  it('never sends more through one portal than the spec allows', () => {
    for (let alive = 0; alive <= spec.maxAlive; alive++) {
      const plan = planSummon({ spec, summonerProgress: 400, pathLength: 3000, aliveOfSpecies: alive });
      if (plan) expect(plan.count).toBeLessThanOrEqual(spec.count);
    }
  });
});
