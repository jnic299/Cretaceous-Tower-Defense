import { describe, expect, it } from 'vitest';
import {
  MapGeometry,
  nearestOnPath,
  samplePathAt,
  type PathRuntime,
} from '../src/game/systems/MapGeometry';
import { RESEARCH_OUTPOST } from '../src/game/data/maps';
import { HEROES, HEROES_BY_ID } from '../src/game/data/heroes';
import { SPECIES } from '../src/game/data/dinosaurs';
import { TIERS } from '../src/game/data/tiers';
import { Dino } from '../src/game/entities/Dino';
import { CombatSystem } from '../src/game/systems/CombatSystem';
import { SpatialGrid } from '../src/game/systems/SpatialGrid';
import { ProjectileSystem } from '../src/game/systems/ProjectileSystem';
import {
  planStrafingRun,
  STRAFE_BLAST,
  STRAFE_LATERAL,
  STRAFE_REACH,
} from '../src/game/systems/heroAbilities';
import type { EffectsSystem } from '../src/game/systems/EffectsSystem';
import type { AudioManager } from '../src/audio/AudioManager';
import { asScene, fakeScene } from './support/fakeScene';

/**
 * Skyhook Strike.
 *
 * The reported bug: the strike did almost no damage and most of its
 * explosions came down off the route the animals walk. The cause was that the
 * rounds were scattered uniformly into a square around the marked point with
 * no relation to the lane — or to the track the visible aircraft flew — so a
 * fifth of them landed in scenery and the rest were spread thin.
 *
 * The fix walks the rounds down the lane itself. These tests hold that: every
 * round on the corridor, the pass following a bend, the aircraft flying the
 * line the rounds actually land on, and measurably more damage than the
 * scatter it replaced.
 */

const geometry = new MapGeometry(RESEARCH_OUTPOST);
const path: PathRuntime = geometry.paths[0];
const HALCYON = HEROES_BY_ID.halcyon;
const ABILITY = HALCYON.ability;
const RADIUS = ABILITY.radius!;
const SHOTS = ABILITY.shots!;

/** The run the game plans when the strike is called at `progress` on the lane. */
function runAt(progress: number, random: () => number = () => 0.5) {
  const aim = samplePathAt(path, progress);
  const near = geometry.nearestPath(aim.x, aim.y)!;
  return planStrafingRun({
    x: aim.x,
    y: aim.y,
    radius: RADIUS,
    shots: SHOTS,
    durationMs: ABILITY.durationMs ?? 2600,
    lane: { path: near.path, progress: near.progress },
    axis: 0,
    random,
  });
}

describe('the strafing run', () => {
  it('puts every round on the corridor the animals walk', () => {
    // The whole bug: rounds in the scenery either side of the lane.
    const tolerance = path.def.width * 0.5 + RADIUS * STRAFE_BLAST;
    for (const progress of [300, 600, 900, 1200]) {
      for (const shot of runAt(progress, Math.random).shots) {
        expect(nearestOnPath(path, shot.x, shot.y).distance, `at ${progress}`).toBeLessThan(
          tolerance,
        );
      }
    }
  });

  it('still walks the lane when the player clicks near it rather than on it', () => {
    // Nobody clicks the centre-line. As long as the mark is within the
    // ability's own radius of a route, the pass belongs to that route.
    for (const progress of [300, 600, 900, 1200]) {
      const at = samplePathAt(path, progress);
      for (const off of [-RADIUS * 0.9, -40, 40, RADIUS * 0.9]) {
        const ax = at.x - Math.sin(at.angle) * off;
        const ay = at.y + Math.cos(at.angle) * off;
        const near = geometry.nearestPath(ax, ay)!;
        expect(near.distance).toBeLessThanOrEqual(RADIUS);
        const run = planStrafingRun({
          x: ax,
          y: ay,
          radius: RADIUS,
          shots: SHOTS,
          durationMs: 2600,
          lane: { path: near.path, progress: near.progress },
          axis: 0,
          random: Math.random,
        });
        for (const shot of run.shots) {
          // Impact points sit on the centre-line plus the wobble, whatever the
          // click was offset by — the blast then covers the corridor.
          expect(
            nearestOnPath(path, shot.x, shot.y).distance,
            `progress ${progress} off ${off}`,
          ).toBeLessThanOrEqual(RADIUS * STRAFE_LATERAL + 0.5);
        }
      }
    }
  });

  it('follows the lane around a bend instead of flying off it', () => {
    // Pick the bendiest stretch on the map and check the run tracks it. A
    // straight pass through the same point would leave the corridor.
    let worst = { progress: 0, turn: 0 };
    for (let p = RADIUS * STRAFE_REACH; p < path.length - RADIUS * STRAFE_REACH; p += 40) {
      const a = samplePathAt(path, p - RADIUS * STRAFE_REACH).angle;
      const b = samplePathAt(path, p + RADIUS * STRAFE_REACH).angle;
      const turn = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
      if (turn > worst.turn) worst = { progress: p, turn };
    }
    expect(worst.turn).toBeGreaterThan(0.5); // the map really does bend here

    const run = runAt(worst.progress);
    const straight = samplePathAt(path, worst.progress);
    let followedBetter = 0;
    for (const shot of run.shots) {
      const onLane = nearestOnPath(path, shot.x, shot.y).distance;
      // Where the same offset would have landed on a straight pass.
      const along = Math.hypot(shot.x - straight.x, shot.y - straight.y);
      const sx = straight.x + Math.cos(straight.angle) * along;
      const sy = straight.y + Math.sin(straight.angle) * along;
      if (onLane < nearestOnPath(path, sx, sy).distance) followedBetter++;
    }
    expect(followedBetter).toBeGreaterThan(SHOTS / 2);
  });

  it('walks the rounds in order from one end of the pass to the other', () => {
    const run = runAt(600);
    const along = run.shots.map((s) => nearestOnPath(path, s.x, s.y).progress);
    for (let i = 1; i < along.length; i++) expect(along[i]).toBeGreaterThan(along[i - 1]);
  });

  it('leaves no gap between consecutive rounds', () => {
    // Spaced wider than a blast and the pass becomes a dotted line with
    // animals walking between the craters.
    const run = runAt(600);
    for (let i = 1; i < run.shots.length; i++) {
      const gap = Math.hypot(
        run.shots[i].x - run.shots[i - 1].x,
        run.shots[i].y - run.shots[i - 1].y,
      );
      expect(gap).toBeLessThan(RADIUS * STRAFE_BLAST * 2);
    }
  });

  it('covers a stretch of lane rather than a spot', () => {
    // This is what separates it from the three point-blast abilities.
    const run = runAt(600);
    const along = run.shots.map((s) => nearestOnPath(path, s.x, s.y).progress);
    expect(Math.max(...along) - Math.min(...along)).toBeGreaterThan(RADIUS * 2);
  });

  it('flies the aircraft down the same line the rounds land on', () => {
    // These were unrelated before: the craft crossed on a random heading while
    // the rounds fell in a box, so the pass the player watched was not the
    // pass that did the damage.
    const run = runAt(600);
    const first = run.shots[0];
    const last = run.shots[run.shots.length - 1];
    const shotLine = Math.atan2(last.y - first.y, last.x - first.x);
    const delta = Math.abs(Math.atan2(Math.sin(run.axis - shotLine), Math.cos(run.axis - shotLine)));
    expect(delta).toBeLessThan(0.6);
  });

  it('keeps the wobble small enough never to leave the corridor', () => {
    expect(RADIUS * STRAFE_LATERAL).toBeLessThan(path.def.width * 0.5);
  });

  it('lands every round inside the ability duration, in order', () => {
    const run = runAt(600);
    for (let i = 1; i < run.shots.length; i++) {
      expect(run.shots[i].atMs).toBeGreaterThan(run.shots[i - 1].atMs);
    }
    const last = run.shots[run.shots.length - 1].atMs;
    expect(last).toBeLessThanOrEqual(450 + (ABILITY.durationMs ?? 2600));
  });

  it('falls back to a straight pass when called away from any route', () => {
    // Marking open ground still has to produce a run, just one with no lane
    // to follow.
    const axis = 0.7;
    const run = planStrafingRun({
      x: 40,
      y: 40,
      radius: RADIUS,
      shots: SHOTS,
      durationMs: 2600,
      lane: null,
      axis,
      random: () => 0.5,
    });
    expect(run.axis).toBe(axis);
    expect(run.shots).toHaveLength(SHOTS);
    // Collinear along the given heading, and walked along it rather than
    // piled on the marked point.
    const along: number[] = [];
    for (const shot of run.shots) {
      const dx = shot.x - 40;
      const dy = shot.y - 40;
      expect(Math.abs(-Math.sin(axis) * dx + Math.cos(axis) * dy)).toBeLessThan(0.001);
      along.push(Math.cos(axis) * dx + Math.sin(axis) * dy);
    }
    expect(Math.max(...along) - Math.min(...along)).toBeCloseTo(RADIUS * STRAFE_REACH * 2, 3);
  });
});

/* ------------------------------------------------------------------ */
/* What it is worth against a wave                                     */
/* ------------------------------------------------------------------ */

describe('what the strike is worth', () => {
  /** Ten animals strung along the lane, as a wave actually arrives. */
  function wave(spread: number) {
    const scene = fakeScene();
    const grid = new SpatialGrid(RESEARCH_OUTPOST.width, RESEARCH_OUTPOST.height, 96);
    const combat = new CombatSystem({
      scene: asScene(scene),
      geometry,
      grid,
      effects: new Proxy({}, { get: () => () => {} }) as unknown as EffectsSystem,
      audio: { play: () => {} } as unknown as AudioManager,
      hooks: { onKill: () => {} },
    });
    combat.attachProjectiles(new ProjectileSystem(asScene(scene), grid, combat));

    const dinos: Dino[] = [];
    for (let i = 0; i < 10; i++) {
      const d = new Dino(asScene(scene));
      d.spawn(SPECIES.velociraptor, TIERS.orange, path, 0, 1, 0);
      d.progress = 600 + (i - 5) * spread;
      d.laneOffset = ((i % 3) - 1) * (path.def.width * 0.3);
      d.maxHp = 1e6;
      d.hp = 1e6;
      d.update(0, 0);
      dinos.push(d);
    }
    combat.dinos = dinos;
    combat.defenders = [];
    combat.fixtures = [];
    grid.rebuild(dinos);
    return { combat, dinos };
  }

  const totalHp = (dinos: Dino[]) => dinos.reduce((a, d) => a + d.hp, 0);

  function seeded(seed: number) {
    let s = seed;
    return () => {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      return s / 0x7fffffff;
    };
  }

  /** Fires the real plan and returns the damage it did. */
  function fire(spread: number, seed: number): number {
    const { combat, dinos } = wave(spread);
    const before = totalHp(dinos);
    for (const shot of runAt(600, seeded(seed)).shots) {
      combat.detonate(
        shot.x,
        shot.y,
        RADIUS * STRAFE_BLAST,
        ABILITY.damage!,
        0.5,
        'explosive',
        {},
        null,
        0,
      );
    }
    return before - totalHp(dinos);
  }

  /** The scatter this replaced: uniform in a square around the marked point. */
  function fireScatter(spread: number, seed: number): number {
    const { combat, dinos } = wave(spread);
    const aim = samplePathAt(path, 600);
    const rnd = seeded(seed);
    const before = totalHp(dinos);
    for (let i = 0; i < SHOTS; i++) {
      const box = RADIUS * 0.75;
      combat.detonate(
        aim.x + (rnd() - 0.5) * box * 2,
        aim.y + (rnd() - 0.5) * box * 2,
        RADIUS * STRAFE_BLAST,
        ABILITY.damage!,
        0.5,
        'explosive',
        {},
        null,
        0,
      );
    }
    return before - totalHp(dinos);
  }

  const mean = (f: (seed: number) => number, runs = 60) => {
    let sum = 0;
    for (let i = 0; i < runs; i++) sum += f(i * 7919 + 13);
    return sum / runs;
  };

  it('does substantially more damage than the scatter it replaced', () => {
    for (const spread of [20, 40, 70]) {
      const walked = mean((s) => fire(spread, s));
      const scattered = mean((s) => fireScatter(spread, s));
      expect(walked, `spread ${spread}`).toBeGreaterThan(scattered * 1.3);
    }
  });

  it('actually damages something with every round it fires', () => {
    // The complaint was rounds landing where nothing was. Allow one round of
    // the pass to overshoot the tail of the wave.
    const { combat, dinos } = wave(30);
    let landedOnSomething = 0;
    for (const shot of runAt(600, Math.random).shots) {
      const before = totalHp(dinos);
      combat.detonate(shot.x, shot.y, RADIUS * STRAFE_BLAST, ABILITY.damage!, 0.5, 'explosive', {}, null, 0);
      if (totalHp(dinos) < before) landedOnSomething++;
    }
    expect(landedOnSomething).toBeGreaterThanOrEqual(SHOTS - 1);
  });

  it('leads the other heroes on the wave shape it is for', () => {
    // It has the longest cooldown of any hero ability and is the only one that
    // does not stun, so on a wave strung out along a lane — the shape it
    // exists for — it should out-damage the point blasts.
    const strung = mean((s) => fire(70, s));
    for (const hero of HEROES) {
      if (hero.id === HALCYON.id) continue;
      const ability = hero.ability;
      const peak = mean((s) => {
        const { combat, dinos } = wave(70);
        void s;
        const aim = samplePathAt(path, 600);
        const before = totalHp(dinos);
        combat.detonate(
          aim.x,
          aim.y,
          ability.radius ?? 120,
          ability.damage ?? 100,
          0.5,
          ability.damageType ?? 'explosive',
          {},
          null,
          0,
        );
        return before - totalHp(dinos);
      }, 6);
      expect(strung, hero.id).toBeGreaterThan(peak);
    }
  });

  it('still leaves Ironside the biggest single burst on a packed wave', () => {
    // His identity is the one enormous shell; hers is covering a lane.
    const tight = mean((s) => fire(20, s));
    const ironside = HEROES_BY_ID.ironside.ability;
    const burst = mean(() => {
      const { combat, dinos } = wave(20);
      const aim = samplePathAt(path, 600);
      const before = totalHp(dinos);
      combat.detonate(aim.x, aim.y, ironside.radius!, ironside.damage!, 0.45, 'explosive', {}, null, 0);
      return before - totalHp(dinos);
    }, 6);
    expect(tight).toBeLessThan(burst);
  });
});
