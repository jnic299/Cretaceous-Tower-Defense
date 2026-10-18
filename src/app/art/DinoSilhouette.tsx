import { useMemo } from 'react';
import type { SpeciesId, TierId } from '../../game/types';
import { getSpecies } from '../../game/data/dinosaurs';
import { getTier } from '../../game/data/tiers';
import { buildDinoSilhouette } from './svgShapes';

/**
 * Longest ordinary species, used to size silhouettes against one another. A
 * Boss Challenge animal is longer than this and simply clamps to the top of
 * the range: it is only ever shown on its own card, never in a line-up.
 */
const LONGEST = 118;

/**
 * Height for a species drawn alongside others, so a Compsognathus never
 * appears the same size as a Tyrannosaurus.
 */
export function silhouetteHeight(species: SpeciesId, max: number, min = max * 0.42): number {
  const len = getSpecies(species).body.length;
  return Math.round(min + (max - min) * Math.min(1, len / LONGEST));
}

interface Props {
  species: SpeciesId;
  tier?: TierId;
  height?: number;
  className?: string;
  /** Renders a flat unknown-species silhouette for the codex. */
  unknown?: boolean;
}

/**
 * Species art for the codex and map cards, generated from the exact body spec
 * the battlefield sprites use.
 */
export function DinoSilhouette({ species, tier = 'green', height = 88, className, unknown }: Props) {
  const def = getSpecies(species);
  const t = getTier(tier);
  const s = useMemo(() => buildDinoSilhouette(def.body), [def.body]);

  // A species may override the tier colour for its hide — see `SpeciesDef.hide`
  // — and the card has to agree with the battlefield sprite.
  const hide =
    def.hide !== undefined ? `#${def.hide.toString(16).padStart(6, '0')}` : t.cssColor;
  const base = unknown ? '#2c363c' : hide;
  const dark = unknown ? '#1c252a' : shadeCss(hide, -0.34);
  const light = unknown ? '#374349' : shadeCss(hide, 0.22);
  const line = unknown ? '#111719' : shadeCss(hide, -0.62);

  return (
    <svg
      className={className}
      viewBox={`${s.view.x} ${s.view.y} ${s.view.w} ${s.view.h}`}
      height={height}
      role="img"
      aria-label={unknown ? 'Unidentified species' : def.name}
      style={{ overflow: 'visible' }}
    >
      <g stroke={line} strokeWidth={1.6} strokeLinejoin="round">
        {s.legs.map((d, i) => (
          <path key={i} d={d} fill={dark} />
        ))}
        <path d={s.tail} fill={base} />
        {s.crown && def.body.crown === 'sail' && <path d={s.crown} fill={dark} />}
        <path d={s.body} fill={base} />
        <ellipse
          cx={def.body.bodyLength * 0.05}
          cy={-def.body.bodyWidth * 0.4}
          rx={def.body.bodyLength * 0.7}
          ry={def.body.bodyWidth * 0.34}
          fill={light}
          stroke="none"
          opacity={0.8}
        />
        {s.spines && <path d={s.spines} fill={line} stroke="none" opacity={0.85} />}
        <path d={s.neck} fill={base} />
        {s.crown && def.body.crown !== 'sail' && (
          <path d={s.crown} fill={def.body.crown === 'plates' ? light : dark} />
        )}
        <path d={s.head} fill={light} />
        {s.backMount && <path d={s.backMount} fill={unknown ? dark : '#6e7681'} stroke={line} />}
      </g>
      {!unknown && <circle cx={s.eye.x} cy={s.eye.y} r={s.eye.r} fill="#12161a" />}
    </svg>
  );
}

function shadeCss(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 0xff;
  const g = (n >> 8) & 0xff;
  const b = n & 0xff;
  const f = (v: number) =>
    Math.max(0, Math.min(255, Math.round(amount >= 0 ? v + (255 - v) * amount : v * (1 + amount))));
  return `#${((f(r) << 16) | (f(g) << 8) | f(b)).toString(16).padStart(6, '0')}`;
}
