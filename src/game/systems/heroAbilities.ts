import { samplePathAt, type PathRuntime } from './MapGeometry';

/**
 * Half-length of the pass, as a multiple of the marked radius. The run is a
 * line, not a circle: it covers a stretch of lane rather than a spot, which is
 * what separates this ability from the three point-blasts the other heroes
 * carry.
 */
export const STRAFE_REACH = 1.35;

/**
 * Lateral wobble, as a multiple of the marked radius. Enough that the pass
 * does not read as a ruled line, far too little to walk a round out of the
 * corridor the animals are in.
 */
export const STRAFE_LATERAL = 0.14;

/** Blast radius of a single round, as a multiple of the marked radius. */
export const STRAFE_BLAST = 0.45;

/** One round of a strafing run: where it lands, and how long after the call. */
export interface StrafeShot {
  x: number;
  y: number;
  /** Simulation milliseconds after the ability is used. */
  atMs: number;
}

export interface StrafeRun {
  /** Heading the aircraft flies. The rounds walk along this same line. */
  axis: number;
  shots: StrafeShot[];
}

export interface StrafeOptions {
  /** The point the player marked. */
  x: number;
  y: number;
  /** The marked radius. Rounds stay inside it. */
  radius: number;
  shots: number;
  durationMs: number;
  /** Lead-in before the first round, while the aircraft is still inbound. */
  leadInMs?: number;
  /**
   * The route to walk the rounds down, when the strike was called near one.
   * Following the lane rather than a straight line keeps the rounds on target
   * around a bend, which is where a straight run would walk off into scenery.
   */
  lane?: { path: PathRuntime; progress: number } | null;
  /** Heading to use when there is no route near the marked point. */
  axis: number;
  /** 0..1 source for the lateral wobble. Injectable so tests are exact. */
  random?: () => number;
}

/**
 * Plans where a strafing run's rounds land.
 *
 * The run walks its rounds along a line through the marked point rather than
 * scattering them over the marked area. Scattering was the original bug: with
 * rounds thrown uniformly into a box around the target, most of them came down
 * in the scenery either side of the corridor the animals walk in, and a
 * strafing run that mostly hits grass does no damage however large the number
 * printed on it.
 *
 * Where the strike is called near a route, the rounds follow that route — so a
 * player who marks the lane gets the lane shelled end to end, bends included.
 */
export function planStrafingRun(options: StrafeOptions): StrafeRun {
  const {
    x,
    y,
    radius,
    shots,
    durationMs,
    leadInMs = 450,
    lane = null,
    axis,
    random = Math.random,
  } = options;

  const reach = radius * STRAFE_REACH;
  const lateral = radius * STRAFE_LATERAL;

  const runAxis = lane ? samplePathAt(lane.path, lane.progress).angle : axis;
  const out: StrafeShot[] = [];

  for (let i = 0; i < shots; i++) {
    // -1 at the start of the pass, +1 at the end.
    const t = shots === 1 ? 0 : (i / (shots - 1)) * 2 - 1;
    const along = t * reach;
    const off = (random() - 0.5) * 2 * lateral;

    let px: number;
    let py: number;
    if (lane) {
      const at = samplePathAt(lane.path, lane.progress + along);
      px = at.x - Math.sin(at.angle) * off;
      py = at.y + Math.cos(at.angle) * off;
    } else {
      px = x + Math.cos(runAxis) * along - Math.sin(runAxis) * off;
      py = y + Math.sin(runAxis) * along + Math.cos(runAxis) * off;
    }

    out.push({ x: px, y: py, atMs: leadInMs + (i * durationMs) / shots });
  }

  return { axis: runAxis, shots: out };
}
