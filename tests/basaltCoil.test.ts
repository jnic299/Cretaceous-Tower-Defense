import { describe, expect, it } from 'vitest';
import { BASALT_COIL, MAPS } from '../src/game/data/maps';
import { MapGeometry } from '../src/game/systems/MapGeometry';
import { SPECIES } from '../src/game/data/dinosaurs';
import { TIERS } from '../src/game/data/tiers';
import { scaledHp } from '../src/game/systems/combatMath';

/**
 * Basalt Coil.
 *
 * The map is one idea — a route that loops a full circle and crosses its own
 * track — and the whole level is balanced on it. If the crossing ever stops
 * being a crossing, the best position on the map quietly stops existing and
 * nothing else in the data would notice. So it is asserted here, from the
 * resampled geometry the game actually walks rather than from the authored
 * waypoints.
 */

const geometry = new MapGeometry(BASALT_COIL);
const path = geometry.paths[0];

/** The two points on the route that come closest without being neighbours. */
function closestSelfApproach() {
  let best = { a: 0, b: 0, distance: Infinity };
  for (let i = 0; i < path.points.length; i++) {
    for (let j = i + 40; j < path.points.length; j++) {
      const d = Math.hypot(path.points[i].x - path.points[j].x, path.points[i].y - path.points[j].y);
      if (d < best.distance) best = { a: path.cumulative[i], b: path.cumulative[j], distance: d };
    }
  }
  return best;
}

describe('the coil', () => {
  it('crosses its own track', () => {
    const { a, b, distance } = closestSelfApproach();
    // Inside the corridor half-width, so the two stretches genuinely overlap.
    expect(distance).toBeLessThan(BASALT_COIL.paths[0].width);
    // And far apart along the route, so this is a crossing rather than a
    // doubling back on itself.
    expect(b - a).toBeGreaterThan(path.length * 0.4);
  });

  it('runs a full turn, so the walk is far longer than the crossing it makes', () => {
    // The loop is the level's cost to the attacker: going round it nearly
    // doubles the distance from the tube mouth to the ring.
    const spawn = BASALT_COIL.spawns[0];
    const obj = BASALT_COIL.objective;
    const asTheCrowFlies = Math.hypot(obj.x - spawn.x, obj.y - spawn.y);
    expect(path.length / asTheCrowFlies).toBeGreaterThan(1.8);
  });

  it('is one route, which is the point of it', () => {
    expect(BASALT_COIL.paths).toHaveLength(1);
    expect(BASALT_COIL.spawns).toHaveLength(1);
  });

  it('leaves buildable ground inside the loop', () => {
    // The island is the map's second idea: everything on it covers the whole
    // circle, and nothing on it can retreat. Lava takes a bite out of it, but
    // it has to remain worth standing on.
    let island = 0;
    for (let x = 380; x < 800; x += 16) {
      for (let y = 140; y < 510; y += 16) {
        if (Math.hypot(x - 585, y - 318) > 200) continue;
        if (geometry.isOnPath(x, y, 24)) continue;
        if (geometry.isInLava(x, y, 20) || geometry.isSolid(x, y, 20)) continue;
        island++;
      }
    }
    expect(island).toBeGreaterThan(60);
  });

  it('is genuinely rocky: terrain denies a real share of the field', () => {
    let denied = 0;
    let open = 0;
    for (let x = 40; x < BASALT_COIL.width - 40; x += 24) {
      for (let y = 40; y < BASALT_COIL.height - 40; y += 24) {
        if (geometry.isOnPath(x, y, 24)) continue;
        if (geometry.isInLava(x, y, 20) || geometry.isSolid(x, y, 20)) denied++;
        else open++;
      }
    }
    // Rocky enough to shape where a line can go, open enough to build one.
    expect(denied / (denied + open)).toBeGreaterThan(0.3);
    expect(open).toBeGreaterThan(300);
  });

  it('fields both lava and sight-blocking rock', () => {
    expect(BASALT_COIL.terrain.some((t) => t.kind === 'lava')).toBe(true);
    expect(BASALT_COIL.terrain.filter((t) => t.kind === 'rock' && t.blocksSight).length).toBeGreaterThan(6);
  });
});

describe('what the coil is for', () => {
  it('sits second to last, between Caldera Station and Fossil Canyon', () => {
    const ids = MAPS.map((m) => m.id);
    expect(ids.at(-2)).toBe('basaltCoil');
    expect(ids.at(-1)).toBe('fossilCanyon');
    expect(ids[ids.indexOf('basaltCoil') - 1]).toBe('calderaStation');
  });

  it('carries a load between the maps it sits between', () => {
    const load = (id: string) => {
      const m = MAPS.find((x) => x.id === id)!;
      return m.waves.reduce(
        (sum, w) => sum + w.groups.reduce((a, grp) => a + grp.count * scaledHp(SPECIES[grp.species], TIERS[grp.tier]), 0),
        0,
      );
    };
    expect(load('basaltCoil')).toBeGreaterThan(load('calderaStation'));
    expect(load('basaltCoil')).toBeLessThan(load('fossilCanyon'));
  });

  it('showcases the Skeleton tier: most of its waves field it', () => {
    const skeleton = BASALT_COIL.waves.filter((w) => w.groups.some((grp) => grp.tier === 'skeleton'));
    expect(skeleton.length / BASALT_COIL.waves.length).toBeGreaterThan(0.75);
    // And it is the tier the map leads with, before anything heavier.
    expect(BASALT_COIL.waves[0].groups.every((grp) => grp.tier === 'skeleton')).toBe(true);
  });
});

describe('the Crimson Armored One', () => {
  const finale = BASALT_COIL.waves.at(-1)!;

  it('closes the map as its boss wave', () => {
    expect(finale.boss).toBe(true);
    expect(finale.name).toBe('The Crimson Armored One');
  });

  it('is a single Crimson Stegosaurus', () => {
    const stego = finale.groups.filter((grp) => grp.species === 'stegosaurus');
    expect(stego).toHaveLength(1);
    expect(stego[0].count).toBe(1);
    expect(stego[0].tier).toBe('red');
    // Crimson is the tier it is named for, and the only one it is fielded at.
    for (const w of BASALT_COIL.waves) {
      for (const grp of w.groups) {
        if (grp.species === 'stegosaurus') expect(grp.tier).toBe('red');
      }
    }
  });

  it('is the heaviest animal on its own map, and on every map before it', () => {
    const stego = scaledHp(SPECIES.stegosaurus, TIERS.red);
    const upTo = MAPS.slice(0, MAPS.findIndex((m) => m.id === 'basaltCoil') + 1);
    for (const map of upTo) {
      for (const w of map.waves) {
        for (const grp of w.groups) {
          if (grp.species === 'stegosaurus') continue;
          expect(scaledHp(SPECIES[grp.species], TIERS[grp.tier]), `${map.id} w${w.index}`).toBeLessThan(stego);
        }
      }
    }
    // Fossil Canyon comes after and is meant to out-weigh it; that is the
    // ladder working, not a regression.
    const canyon = MAPS.find((m) => m.id === 'fossilCanyon')!;
    const heaviestLater = Math.max(
      ...canyon.waves.flatMap((w) => w.groups.map((grp) => scaledHp(SPECIES[grp.species], TIERS[grp.tier]))),
    );
    expect(heaviestLater).toBeGreaterThan(stego);
  });

  it('is armoured enough that small arms are the wrong answer', () => {
    const stego = SPECIES.stegosaurus;
    expect(stego.armor).toBeGreaterThan(SPECIES.ankylosaurus.armor);
    expect(stego.traits).toContain('armored');
    expect(stego.traits).toContain('steadfast');
  });
});
