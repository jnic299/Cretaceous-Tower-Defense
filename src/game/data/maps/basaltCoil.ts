import type { MapDef } from '../../types';
import { g, wave } from '../waves';
import { blobPolygon } from './helpers';

/**
 * MAP 4 — Basalt Coil.
 *
 * One route, and it is a loop. The approach climbs from the tube mouth, curls
 * through most of a full turn, and comes back down across its own track at the
 * base of the circle before running on to the ring — a pinch, not a circle
 * with a road through it. Nothing passes through the middle of the loop.
 *
 * Two consequences drive the whole level. A position beside the crossing
 * covers the lane twice, which is the best real estate on the map and the
 * first thing a player should find. And the ground inside the coil is an
 * island: everything placed there is in range of the whole circle, but it is
 * ringed by the route, so there is no retreat from it.
 *
 * Basalt stacks crowd the outside of the circle. They block line of sight as
 * well as placement, so the long shots the open middle seems to offer mostly
 * are not there. Lava does the rest of the denial.
 *
 * It is also where the Skeleton tier earns its keep: the loop is long, and
 * the quickest tier in the game is the one that punishes a thin line on it.
 */
export const BASALT_COIL: MapDef = {
  id: 'basaltCoil',
  name: 'Basalt Coil',
  subtitle: 'Flow Field 7 — Containment Ring',
  description:
    'A containment ring built inside a collapsed lava tube. The access road spirals through a full turn and crosses itself, so everything that comes in passes the same ground twice — if you can hold it.',
  theme: 'volcanic',
  difficulty: 4,
  unlockCost: 675,
  starsRequired: 7,
  width: 1280,
  height: 720,
  startingSupply: 345,
  firstClearAmber: 380,
  amberPerStar: 105,
  features: [
    'The route loops a full circle and crosses its own track',
    'Basalt stacks block placement and firing lines alike',
    'Open lava — nothing may be placed in it',
  ],
  expectedSpecies: [
    'compsognathus',
    'velociraptor',
    'dilophosaurus',
    'pachycephalosaurus',
    'parasaurolophus',
    'triceratops',
    'ankylosaurus',
    'carnotaurus',
    'stegosaurus',
  ],
  palette: {
    ground: 0x332e33,
    groundAlt: 0x3f383b,
    groundDeep: 0x1f1b20,
    path: 0x6a5d55,
    pathEdge: 0x463b36,
    foliage: 0x45352c,
    foliageDark: 0x2a201a,
    rock: 0x8e8578,
    accent: 0xff7a3c,
    fog: 0x180a07,
  },
  objective: {
    name: 'Containment Ring 7',
    kind: 'generator',
    x: 1180,
    y: 334,
    radius: 46,
    hp: 100,
  },
  paths: [
    {
      id: 'coil',
      width: 30,
      waypoints: [
        { x: -50, y: 566 },
        { x: 150, y: 560 },
        { x: 320, y: 544 },
        { x: 440, y: 516 },
        { x: 510, y: 494 },
        { x: 560, y: 480 },
        { x: 605, y: 474 },
        { x: 647, y: 458 },
        { x: 684, y: 431 },
        { x: 712, y: 396 },
        { x: 731, y: 355 },
        { x: 740, y: 310 },
        { x: 737, y: 265 },
        { x: 722, y: 222 },
        { x: 698, y: 184 },
        { x: 664, y: 153 },
        { x: 625, y: 132 },
        { x: 581, y: 121 },
        { x: 535, y: 122 },
        { x: 492, y: 134 },
        { x: 452, y: 156 },
        { x: 420, y: 187 },
        { x: 396, y: 226 },
        { x: 383, y: 269 },
        { x: 381, y: 315 },
        { x: 390, y: 359 },
        { x: 410, y: 399 },
        { x: 440, y: 434 },
        { x: 492, y: 500 },
        { x: 560, y: 560 },
        { x: 676, y: 596 },
        { x: 812, y: 600 },
        { x: 938, y: 566 },
        { x: 1048, y: 492 },
        { x: 1132, y: 396 },
      ],
    },
  ],
  spawns: [{ id: 'tubeMouth', x: -50, y: 566, pathId: 'coil', label: 'Tube Mouth' }],
  terrain: [
    { kind: 'rock', height: 24, blocksSight: true, polygon: blobPolygon(653, 44, 48, 36, 9, 11) },
    { kind: 'rock', height: 30, blocksSight: true, polygon: blobPolygon(783, 144, 56, 43, 9, 12) },
    { kind: 'rock', height: 36, blocksSight: true, polygon: blobPolygon(832, 300, 64, 50, 9, 13) },
    { kind: 'rock', height: 24, blocksSight: true, polygon: blobPolygon(783, 456, 72, 36, 9, 14) },
    { kind: 'rock', height: 30, blocksSight: true, polygon: blobPolygon(653, 556, 48, 43, 9, 15) },
    { kind: 'rock', height: 36, blocksSight: true, polygon: blobPolygon(490, 563, 56, 50, 9, 16) },
    { kind: 'rock', height: 24, blocksSight: true, polygon: blobPolygon(352, 475, 64, 36, 9, 17) },
    { kind: 'rock', height: 30, blocksSight: true, polygon: blobPolygon(289, 324, 72, 43, 9, 18) },
    { kind: 'rock', height: 36, blocksSight: true, polygon: blobPolygon(313, 185, 48, 50, 9, 19) },
    { kind: 'rock', height: 24, blocksSight: true, polygon: blobPolygon(424, 64, 56, 36, 9, 20) },
    { kind: 'rock', height: 30, blocksSight: true, polygon: blobPolygon(236, 442, 64, 43, 9, 31) },
    { kind: 'rock', height: 24, blocksSight: true, polygon: blobPolygon(392, 610, 48, 36, 9, 32) },
    { kind: 'rock', height: 36, blocksSight: true, polygon: blobPolygon(700, 668, 64, 50, 9, 33) },
    { kind: 'rock', height: 30, blocksSight: true, polygon: blobPolygon(966, 646, 48, 43, 9, 34) },
    { kind: 'rock', height: 24, blocksSight: true, polygon: blobPolygon(1116, 540, 64, 36, 9, 35) },
    { kind: 'rock', height: 36, blocksSight: true, polygon: blobPolygon(120, 332, 48, 50, 9, 36) },
    { kind: 'lava', polygon: blobPolygon(560, 292, 78, 62, 12, 7) },
    { kind: 'lava', polygon: blobPolygon(196, 160, 88, 60, 11, 19) },
    { kind: 'lava', polygon: blobPolygon(880, 182, 96, 64, 11, 29) },
    { kind: 'lava', polygon: blobPolygon(176, 672, 92, 50, 11, 37) },
    { kind: 'lava', polygon: blobPolygon(1124, 652, 88, 54, 11, 43) },
    {
      kind: 'structure',
      blocksSight: false,
      polygon: [
        { x: 1116, y: 276 },
        { x: 1240, y: 276 },
        { x: 1240, y: 398 },
        { x: 1116, y: 398 },
      ],
    },
  ],
  decor: [
    { kind: 'boulder', x: 262, y: 330, scale: 1.1 },
    { kind: 'boulder', x: 466, y: 196, scale: 0.95 },
    { kind: 'boulder', x: 700, y: 236, scale: 1.05 },
    { kind: 'boulder', x: 668, y: 436, scale: 1 },
    { kind: 'boulder', x: 452, y: 476, scale: 1.1 },
    { kind: 'boulder', x: 936, y: 186, scale: 1 },
    { kind: 'boulder', x: 980, y: 468, scale: 0.9 },
    { kind: 'boulder', x: 86, y: 300, scale: 1.05 },
    { kind: 'vent', x: 520, y: 262 },
    { kind: 'vent', x: 640, y: 376 },
    { kind: 'vent', x: 318, y: 560 },
    { kind: 'vent', x: 880, y: 610 },
    { kind: 'vent', x: 1008, y: 196 },
    { kind: 'vent', x: 232, y: 96 },
    { kind: 'bone', x: 404, y: 300, rotation: 0.5 },
    { kind: 'bone', x: 742, y: 330, rotation: -0.4 },
    { kind: 'bone', x: 556, y: 470, rotation: 1.1 },
    { kind: 'bone', x: 300, y: 660, rotation: -0.8 },
    { kind: 'bone', x: 1096, y: 476, rotation: 0.3 },
    { kind: 'deadTree', x: 148, y: 470, scale: 1.05 },
    { kind: 'deadTree', x: 366, y: 86, scale: 1 },
    { kind: 'deadTree', x: 820, y: 86, scale: 0.95 },
    { kind: 'deadTree', x: 1222, y: 196, scale: 1 },
    { kind: 'deadTree', x: 62, y: 180, scale: 0.9 },
    { kind: 'crate', x: 1124, y: 252 },
    { kind: 'barrel', x: 1252, y: 250 },
    { kind: 'barrel', x: 1246, y: 440, scale: 0.9 },
    { kind: 'antenna', x: 1180, y: 274, scale: 1.15 },
    { kind: 'lamp', x: 1108, y: 420 },
    { kind: 'fence', x: 1150, y: 418, scale: 1.1 },
  ],
  waves: [
    wave(1, 48, [g('compsognathus', 'skeleton', 10, 420)], { name: 'Bonewalkers' }),
    wave(2, 54, [g('velociraptor', 'blue', 8, 760)]),
    wave(3, 60, [
      g('velociraptor', 'skeleton', 8, 700),
      g('compsognathus', 'skeleton', 10, 360, 1600),
    ], { name: 'Through The Coil' }),
    wave(4, 68, [
      g('dilophosaurus', 'skeleton', 6, 1000),
      g('pachycephalosaurus', 'blue', 3, 1800, 2200),
    ]),
    wave(5, 76, [
      g('compsognathus', 'skeleton', 16, 300),
      g('velociraptor', 'skeleton', 8, 680, 2400),
    ], { name: 'Rattle' }),
    wave(6, 86, [
      g('parasaurolophus', 'skeleton', 4, 1700),
      g('dilophosaurus', 'skeleton', 6, 1000, 2000),
    ]),
    wave(7, 96, [
      g('ankylosaurus', 'skeleton', 3, 2400),
      g('velociraptor', 'skeleton', 10, 620, 1400),
    ], { name: 'Plated Column' }),
    wave(8, 108, [
      g('triceratops', 'skeleton', 4, 2300),
      g('compsognathus', 'orange', 16, 300, 1800),
    ]),
    wave(9, 122, [
      g('carnotaurus', 'skeleton', 4, 2100),
      g('dilophosaurus', 'orange', 8, 940, 1600),
    ], { name: 'Second Lap' }),
    wave(10, 138, [
      g('pachycephalosaurus', 'skeleton', 8, 1400),
      g('velociraptor', 'orange', 12, 580, 2000),
      g('compsognathus', 'orange', 10, 320, 7000),
    ]),
    wave(11, 156, [
      g('ankylosaurus', 'orange', 5, 2200),
      g('compsognathus', 'skeleton', 24, 260, 1500),
      g('dilophosaurus', 'orange', 6, 980, 6500),
    ], { name: 'Crush Load' }),
    wave(12, 176, [
      g('triceratops', 'orange', 4, 2300),
      g('carnotaurus', 'skeleton', 4, 2000, 2600),
    ]),
    wave(13, 198, [
      g('carnotaurus', 'orange', 4, 2200),
      g('velociraptor', 'orange', 16, 520, 1800),
      g('parasaurolophus', 'orange', 5, 1600, 8000),
    ], { name: 'Both Laps At Once' }),
    wave(14, 222, [
      g('carnotaurus', 'red', 3, 2300),
      g('ankylosaurus', 'orange', 5, 2100, 3000),
      g('velociraptor', 'skeleton', 20, 460, 1400),
    ], { name: 'Crimson Runners' }),
    wave(15, 248, [
      g('triceratops', 'red', 4, 2400),
      g('pachycephalosaurus', 'orange', 10, 1200, 2600),
      g('compsognathus', 'skeleton', 30, 240, 1000),
    ], { name: 'The Ring Holds' }),
    wave(
      16,
      320,
      [
        g('stegosaurus', 'red', 1, 0, 1500),
        g('carnotaurus', 'red', 4, 2400, 9000),
        g('ankylosaurus', 'orange', 6, 2000, 4000),
        g('velociraptor', 'skeleton', 22, 440, 2000),
        g('compsognathus', 'skeleton', 30, 230, 14000),
      ],
      { name: 'The Crimson Armored One', boss: true },
    ),
  ],
};
