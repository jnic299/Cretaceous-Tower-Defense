# Development Log

Working notes for Cretaceous Tower Defense: what is finished, what is
deliberately deferred, and why the important decisions went the way they did.

---

## Status

**V1 is complete and playable end to end.** Title → map select → hero and
loadout → match → results → armory → unlock → replay, with progression that
survives a page refresh.

### Completed systems

**Foundation**
- Vite + TypeScript project references, ESLint flat config, Vitest
- Phaser 3.90 canvas hosted by React, torn down with the screen that owns it
- Typed event bus (`src/game/events.ts`) as the only React ↔ Phaser channel
- Versioned saves behind `GameSaveRepository`, localStorage implementation
- Static build verified; Vercel config committed

**Simulation**
- Waypoint routes resampled through a centripetal Catmull-Rom spline
- Per-animal lane offsets and speed variance, so a wave reads as a herd
- Walk-cycle animation driven by distance travelled — slowed animals visibly
  slow their gait
- Seven attack patterns: projectile, radial, cone, hitscan, chain, lobbed,
  pulse (a stationary arc sweep)
- Armour as flat reduction with a damage floor, plus per-weapon armour piercing
- Status effects: burn (ignores armour), slow, stun, knockback, lure
- Splash with linear falloff; chain arcs with per-jump decay
- Line-of-sight rejection against map geometry, bounding-box pre-pass, with
  lobbed weapons deliberately exempt
- Uniform spatial grid rebuilt per frame for targeting, splash and chain queries
- Five targeting modes, selectable per placement
- Airborne patrol units that fly the route they are deployed over
- Aura system (Field Engineer, Supply Cache) recomputed on a throttle
- Species traits: pack, sprint, armoured, steadfast, herd, rally, boss,
  amphibious
- Pooled projectiles with swept collision, so fast rounds cannot tunnel

**Content**
- Five maps: Research Outpost, Delta Wetlands, Caldera Station, Basalt Coil,
  Fossil Canyon
- Fourteen species across six durability tiers
- Nine defenders (one of them airborne), five turrets, four fixtures, four heroes
- Six challenges with data-driven rule modifiers
- The Boss Challenges: an optional extra round on any map — T.O.D.D., and the
  Bonewing Dragon, which summons its own escort through a portal
- 76 hand-authored waves with boss finales

**Presentation**
- Fully procedural art: dinosaurs from body specs, units as base + rotating
  top, terrain baked to one texture per map
- Muzzle flashes, beams, lightning arcs, flame cones, explosions, floating
  damage numbers, corpses, dust, ambient particles, screen shake
- Wind sway on foliage, animated water glint, pulsing lava glow, drifting embers
- Procedural audio: 25 synthesised cues plus an ambient generative bed

**Progression**
- Amber and Supply as separate economies
- Three-star ratings, armory unlocks, star-gated maps, lifetime stats, codex
- Save migration (v1 → v2) with defensive normalisation

**Testing**
- 321 written `it()` declarations, executing as 365 cases (`tests/dataIntegrity`
  parameterises 10 of them over the five maps). Run `npm test` to reproduce.
- A committed Playwright smoke suite: 11 browser tests, `npm run test:e2e`

---

## Major design decisions

**Phaser 3, not Phaser 4.** The brief allowed either and asked not to chase
novelty. Phaser 3.90 is the mature line with settled APIs; nothing in this game
needs Phaser 4.

**React never drives the game loop.** Phaser owns simulation and rendering. The
scene publishes an immutable HUD snapshot roughly fifteen times a second, and
React sends back discrete commands. Measured in the browser, the deploy bar
records zero DOM mutations over four seconds of live play — the HUD costs
effectively nothing per frame.

**All art is generated.** Rather than ship placeholder rectangles or lean on
emoji, every sprite is drawn from a specification: dinosaurs from proportions,
units from a chassis and weapon type, terrain from map polygons. Two payoffs —
the art is internally consistent because it comes from one construction
language, and a new species is a data entry rather than an art task. The same
specs feed the SVG art in the menus, so the codex shows the same creature as
the battlefield.

**Textures are baked, not drawn live.** A map's entire static environment
becomes one texture at match start; dinosaur frames are baked only for the
species and tier combinations that map's waves actually field. This keeps the
environment at one draw call and bounds texture memory to what the level needs.

**Colour is never the only channel.** Tier is carried by colour, by a pip count
beside the health bar, and by a silhouette marking pattern. A high-contrast
setting shows every bar at all times.

**Placement is one pure function.** `evaluatePlacement` is shared by the ghost
preview, the click handler and the tests, so the preview can never disagree
with what a click actually does. It returns the most informative failure first
— a player hovering lava is told about the lava, not about their Supply.

**Fixtures cannot break pathing.** Routes are fixed, so nothing can wall a lane
off. The Barricade is a heavy slow that grinds down as animals push through;
the Decoy holds nearby animals in place until they destroy it. Both are
temporary by construction — but by *use*, never by a countdown. A fixture's
integrity is its only meter, so one deployed into a quiet lane is still at full
strength whenever the animals finally arrive. Nothing a player buys can expire
while they are still setting up.

**Audio is synthesised.** No sample files means nothing in the repository can
be anyone else's audio, and the whole game is a few hundred kilobytes of code.

**Balance lives in data, and the data is tested.** `tests/dataIntegrity.test.ts`
asserts the invariants a balance table must hold. A typo in a wave list fails
in CI rather than in a player's match.

---

## Balance notes

Tuned so that the shape of the difficulty curve is visible in play:

- Armour is flat reduction with a floor at 30% of printed damage, which is
  what makes rapid low-calibre fire the wrong answer to plating without making
  it futile. A Ranger dart against an orange Ankylosaurus keeps barely a third
  of its damage; a Rail Turret round barely notices the plate. Burn bypasses
  armour entirely, which is Fred's answer to the same problem. The floor
  matters more than it looks: at 0.1 a weapon whose per-hit damage sat under
  the plating did literally nothing, and its next upgrade jumped six-fold.
- Objective damage rises far more slowly than health across tiers. Late waves
  are meant to be difficult to kill, not to end the level on one leak.
- Amber pays for progress, not for grinding. Waves and bosses pay every run;
  first clears and *newly earned* stars pay once. A three-star map replayed
  still pays wave Amber.
- A first three-star clear of Research Outpost pays enough Amber to buy a
  meaningful unlock immediately.
- The early Amber path is deliberately short: River Patrol (200) is the
  cheapest defender unlock and the answer to Delta Wetlands' water lanes, and
  The Distract-o-matic 3000 (210) is the cheapest hero. Neither competes with
  Delta's own 300 Amber gate on the same clear.
- The lure field is the only mechanic that can stop an animal outright, so it
  carries three hard limits: `steadfast` animals (every heavy and every boss)
  ignore it, no more than five animals are held at once, and the field is
  duty-cycled so every captive gets a walking window each period. All three
  are covered by `tests/lureField.test.ts`, which drives the shipping
  `CombatSystem`.

Verified by driving the built game: a thin six-unit board reaches the final
boss wave of Research Outpost and loses; an eighteen-unit board with a hero and
upgrades wins at 56% integrity for two stars. Both outcomes are the intended
shape — the level is losable and the win is earned.

---

## Known issues and limitations

- **Desktop only by design.** The layout targets 1280×720 and up. It scales
  down but the HUD gets tight below roughly 1100px wide. Touch input is not
  handled; the fixed 1280×720 world and `Scale.FIT` mean tablet support is a
  layout and input problem, not an architectural one.
- **Frame rate was not measured on real hardware.** Verification ran under
  SwiftShader software rasterisation in a container, which caps at single-digit
  FPS on an empty field — that number reflects the software rasteriser, not the
  simulation. The simulation side is bounded (spatial-grid queries, pooled
  projectiles, one draw call for terrain, sprite reuse for enemies), but a
  profile on a real GPU under a heavy obsidian wave is still outstanding.
- **Balance at 2x and 3x is now materially easier than previously measured,
  and has not been retuned.** See "Balance after the timing fix" below. The
  numbers themselves are untouched; the decision to retune is not ours to make
  on this evidence alone.
- **The tutorial is coaching, not a scripted sequence.** It reacts to real
  events rather than gating the player, which means a player who ignores it
  can walk into wave 1 undefended.
- **No pause menu restart.** Abandoning returns to map select; the results
  screen offers a replay.
- **Wave composition is hand-authored, not generated.** Sixty waves are tuned
  by hand, which is the right call for five maps and would not scale to forty.

---

## Deferred

Deliberately out of scope for V1, in rough priority order:

1. A Boss Challenge animal per site, rather than two that can be armed anywhere
2. Endless / survival mode reusing the existing wave builder
3. Per-defender upgrade *branches* rather than a single three-step line
4. Cosmetic unlocks
5. Cloud saves — the repository interface is already the seam for this
6. Tablet layout and touch input

---

## Verified end to end

`npm test` and `npm run test:e2e` both pass. Driving the production build in a
browser from an empty save, after the integrity pass:

| Step | Result |
| --- | --- |
| Fresh profile → first clear of Research Outpost | Perimeter Held, 1 star |
| Kit available | Ranger and Sentry Turret only |
| Placements / upgrades / hero abilities used | 20 / 10 / 8 |
| Species met | 6, including the Tyrannosaurus boss on wave 12 |
| Amber earned, then spent | 328 → Spike Gunner unlocked → 68 remaining |
| After a page reload | Amber, stars and unlocks all intact |
| Console errors | 0 |

Checked again in the browser for v1.7, reproducing the report: two Decoy
Beacons deployed during the build phase of Research Outpost, then left alone.
At 18 seconds of simulation — past the 16-second lifetime that used to kill
them, with nothing yet on the map — both still read 100% condition in the
inspector. They began losing condition only once wave 1 arrived and they had
animals to hold. The Armory card for a fixture now reads its integrity (420 for
the Decoy, "Permanent" for the Shock Fence and Supply Cache) where it used to
read a lifetime.

Checked again in the browser for v1.12: the map select screen lists Research
Outpost, Delta Wetlands, Caldera Station, Basalt Coil, Fossil Canyon in that
order; the coil renders with its route curling through a full turn and crossing
itself at the pinch, basalt stacks ringing the circle and lava inside it; and
running the finale (on a temporarily
shortened wave table, restored afterwards) put the crimson Stegosaurus on the
straight with a column of bone-white Skeleton raptors coming down the loop
behind it, under a HUD reading THE CRIMSON ARMORED ONE. No console errors.

Checked again in the browser for v1.11: the codex durability ladder shows six
rungs — Verdant, Cobalt, Skeleton, Amberhide, Crimson, Obsidian — with the
right health and pip count on each, and running Research Outpost to wave 8
puts bone-white Skeleton raptors on the lane beside the Cobalt swarm, plainly
distinct from it. No console errors.

Checked again in the browser for v1.10: with Halcyon deployed and a wave on
the lane, arming Skyhook Strike draws the chain of impact points along the
route under the cursor, and firing it killed four of the five animals walking
that stretch. No console errors.

Checked again in the browser for v1.9, driving the production build: the title
screen carries the Boss Challenges button at the top right reading "Off"; the
screen lists T.O.D.D.; arming him switches the button to his name and takes
Research Outpost from twelve waves to thirteen, with the thirteenth named after
him. Fighting him (on a temporarily shortened map, so the round was reachable
inside a browser run): the Boss Meter appears when he walks on with no bar over
his head, tracks his health down from 14,000, and shows "ROUND INCOMING" and
"1 OFFLINE" as his gun lands on the line. No console errors.

---

## Balance after the timing fix

Fixing game speed changed what 2x and 3x actually do, so measurements taken at
those speeds before the fix no longer describe the game.

**What was wrong.** Gameplay deadlines — attack cooldowns, status expiry, hero
cooldowns — were read from Phaser's `scene.time.now`, which is raw wall-clock
time. Movement, waves and burn ticks advanced on the scaled simulation delta.
At 3x the world moved three times faster while defenders' cooldowns kept
ticking in real time, so **every defender fired at a third of its intended rate
relative to the enemies it was shooting at**, while slows and stuns lasted three
times longer in gameplay terms. Pausing did not stop the wall clock at all.

**What that means for the numbers.** 1x was very nearly correct already: at
speed 1 the scaled delta and the wall clock advance together, so single-speed
balance is essentially unchanged. The change is confined to 2x, 3x and pause.

**Measured, same build, same bot, same map (Research Outpost at 3x):**

| Board | Before the fix | After the fix |
| --- | --- | --- |
| 18 placements, hero, upgrades | Won, 56% integrity (2 stars) | — |
| 12 placements, hero, 14 upgrades | — | Won |
| 6 placements, hero, 10 upgrades | **Lost at the boss wave** | **Won** |

A board that previously could not survive wave 12 now clears it. That is the
timing fix, not a content change.

**No balance values were altered in this pass**, per the brief. The open
question is whether the tuning should now be re-tested at 1x and adjusted:
the difficulty players actually experienced at 2x and 3x was inflated by a bug,
and the game is now easier at those speeds than any previously recorded run
suggests. That is a design decision, and it needs a deliberate replay pass
rather than a reaction to two bot runs.

---

## Changelog

**v1.13 — The Bonewing Dragon**

A second Boss Challenge, and the first animal in the game that brings its own
reinforcements.

- **It is a ground target, deliberately.** A flying boss that only certain
  weapons can reach would gate the fight on whether the player happens to own
  those weapons, which is a shopping problem rather than a tactical one. The
  wyrm has wings and walks the route: everything on the board can shoot it.
- **It leads the round instead of closing it.** `entranceMs` is 0, so the
  portals start opening while the player is still reading the health bar —
  which is the point, since the summons are the fight and a long walk-in would
  spend the first quarter of it on an empty board.
- **19,512 health behind 30 armour,** against T.O.D.D.'s 14,000 behind 24 —
  1.4x the bulk and six more plating, as asked. It is fielded at Skeleton,
  which is where the 3.6x multiplier comes from; the species itself is 5,420.
- **Reduced damage from the Heavy Rail Turret, by damage type.** `SpeciesDef`
  gained `resist`, a per-`DamageType` multiplier applied in `CombatSystem`
  *after* armour, because the two model different things: armour is plating
  that blunts a hit, resistance is a body a given kind of hit does not couple
  into. A rail slug ignores plating by design (`armorPierce: 1`) and so is
  answered by the second mechanism, not the first. At `piercing: 0.35` the rail
  falls from 395 DPS against this animal to 138 — from 2.4x the next best
  option to second place behind the Mortar Battery's 166. That reshuffle is the
  whole intent: the best anti-armour tool in the game is the wrong tool here.
  It is type-wide and so also covers the Sniper, Spike Gunner, Ranger and
  Halcyon, which the briefing says plainly rather than implying the rail is a
  special case.
- **Portals, and what makes them fair.** `planSummon` is a pure function kept
  out of the scene, because the rules in it are what separate a summoning boss
  from an arbitrary one: a portal always opens on the summoner's own route,
  always ahead of it, never past the end of that route, and the headcount is
  capped. Three Bone Whelps every 11 seconds, 190px ahead, first at 6 seconds,
  with a 900ms open before anything walks out — so the player sees where it
  lands and has time to answer. At nine alive the portal is skipped entirely
  rather than opening onto nothing, which a browser run confirmed: peak enemies
  alive was 10, the dragon plus exactly the cap.
- **Bone Whelps** are 252 health at 83px/s with `piercing: 0.55` — flimsy, fast
  and a poor use of a rail round, which is consistent with the parent. They
  exist to get behind the line, not to trade.
- **The boss meter now tracks the animal by reference.** It used to find the
  boss by species each frame; a boss that summons its own kind would have
  handed the meter whichever one the search reached first. `MatchScene` holds
  `bossUnit` instead, tagged at spawn and only for the one that is not
  portal-born.
- **Art.** `DinoBodySpec` gained `wings`, drawn before the tail so the body
  sits over the membrane, beating with the walk cycle. `dinoTextureSize` had to
  grow to account for the span, and for `neckRise`, or the sprite clipped.
- **The whelps walked on as black squares,** and nothing anywhere said so.
  The art layer bakes exactly the species a map fields, worked out from the
  wave table — and no wave group names a summoned species, so the whelp's
  sprite was never baked. Phaser does not throw for a texture that is missing;
  it quietly substitutes a placeholder, so the only symptom was on screen, in a
  frame nobody had looked at closely. `variantsInWaves` now follows `summon`
  transitively, cycle-guarded so a species that summons its own kind cannot
  spin it. Caught by screenshotting the round with an empty board, which is the
  only way the arrivals were unambiguous: with defenders down, three dark
  shapes on the path read as three of mine.

- **One thing the build turned up,** unrelated to the boss but exposed by it:
  the results screen rendered raw species ids, relying on `text-transform:
  capitalize` to pass them off as names. That worked while every id was a
  single lowercase word and broke on `bonewingDragon` — and it had been showing
  T.O.D.D. as "Mamenchisaurus" all along. It renders `getSpecies(s).name` now,
  as the map-select screen already did, and `dataIntegrity` grew a guard that
  every species name stands on its own — a capital to start and no camelCase
  hump — so an id pasted into a name field is caught rather than shipped. The
  guard was confirmed to fail against exactly that mistake.
- **`tests/bossChallenge.test.ts` grew to 45 cases**: the dragon is harder than
  T.O.D.D. on both axes, is ground-hittable with every non-piercing type at
  full rate, opens its first portal on the round it arrives, and its whelps are
  killable; plus a `damage resistance` block driving the real `applyDamage` to
  check armour and resistance compose in the right order, and four `planSummon`
  cases for where a portal may and may not open; plus the pre-bake rule above,
  confirmed to fail against the version that missed it.

---

**v1.12 — Basalt Coil, and the Crimson Armored One**

A fifth map, slotted in second to last, between Caldera Station and Fossil
Canyon. It exists to give the Skeleton tier a stage.

- **One route, and it is a loop.** The approach climbs from the tube mouth,
  curls through most of a full turn, and comes back down across its own track
  at the base of the circle — a pinch, with nothing running through the middle
  of the loop. The crossing is real, not decorative: the two stretches pass
  within 2px of each other and are 1,152px apart along a 2,444px route, so a
  position beside it covers the lane twice. That is the best real estate on the
  map and the first thing a player should find. A test asserts it from the
  resampled geometry the game actually walks, because if the crossing ever
  stopped being a crossing nothing else in the data would notice.
- **The ground inside the coil is an island.** Everything placed there is in
  range of the whole circle, and it is ringed by the route, so there is no
  retreat from it. A lava pool takes a bite out of the middle of it, which is
  what stops it being simply the right answer.
- **Rocky, as the brief asked.** Sixteen basalt stacks ring the outside of the
  circle and crowd both legs; they block line of sight as well as placement, so
  the long shots the open middle seems to offer mostly are not there. With the
  lava, terrain denies about half the off-route field and leaves 462 buildable
  cells — shaped, not starved. The island inside the loop keeps 109 of them.
- **Skeleton in 14 of its 16 waves,** and it is the tier the map leads with:
  wave 1 is nothing else. The quickest tier in the game against the longest
  route in the game is the pairing the map is built on.
- **The Crimson Armored One** closes it: a single Crimson Stegosaurus, 14,375
  health behind 30 armour, with an escort. `stegosaurus` is a new species —
  plated bulwark, armour first and bulk second — drawn with a new `fans` crown
  (a row of upright dorsal plates) and a new `spikes` tail tip (the
  thagomizer), both mirrored into the SVG silhouette so the codex agrees with
  the battlefield. It is fielded at Crimson and no other tier, which a test
  pins, and it is the heaviest animal on its own map and every map before it.
- **Load: 251k against Caldera's 196k and Fossil Canyon's 393k,** so it splits
  what used to be a single 2.0x step into 1.28x and 1.57x. Unlock 675 Amber at
  7 stars, between Caldera's 550/5 and Fossil Canyon's 800/8.
- **`tests/basaltCoil.test.ts` is new** (13 cases) covering the crossing, the
  route length, the island, the terrain balance, where the map sits in the
  ladder, the Skeleton share, and the boss. The crossing and length tests were
  confirmed to fail against a straightened route.

---

**v1.11 — the Skeleton tier**

A sixth durability tier, sitting between Cobalt and Amberhide.

- **Skeleton: 3.6x health, +2 armour, 1.9x bounty, rank 3.** Every durability
  axis interpolates between the two tiers it now separates, and Amberhide,
  Crimson and Obsidian shift up a rank to make room.
- **One place it breaks step: it is the quickest tier in the game**, at 1.12x
  speed against Crimson's 1.06. There is far less of it to carry. That is the
  only thing about it that is not interpolation, so a test pins it.
- **It reads without its colour,** like every other tier: a ribcage marking —
  a spine down the torso with ribs swept back off it — drawn by the new `bone`
  pattern. The sweep is deliberate: upright ribs read as Amberhide's bars once
  the colour is gone, which is exactly what the pattern system exists to
  prevent.
- **It is fielded where the ladder was steepest.** Every map used to step
  straight from Cobalt to Amberhide, 2.35x to 5.4x health, in a single wave.
  The first Amberhide group on each map is now a Skeleton group, and one later
  Cobalt group is too, so the new rung always arrives before the step it
  smooths. Measured: the wave that used to introduce Amberhide is 16-19%
  lighter, the later wave 16-25% heavier, and each map's total load moves by
  0.1-2.0% — the ladder is smoother, not longer.
- **Three new tests**: the tier sits between Cobalt and Amberhide on every
  axis and a tier boost steps through it; it is the quickest tier; and every
  map fields it before its first Amberhide. All three were confirmed to fail
  against data that breaks them.

---

**v1.10 — Skyhook Strike hits what it is aimed at**

Reported from play: Halcyon's ability did virtually no damage, and most of its
explosions landed off the route the animals walk.

Both halves were real, and the second caused the first. The code scattered its
rounds uniformly into a square of ±0.75 × radius around the marked point —
with no relation to the lane, and none to the track the visible aircraft flew,
despite a comment claiming the rounds were "walked along its track". Measured
over 200 runs against a wave on the lane: **18% of rounds came down outside the
corridor entirely**, and only 8.4 of 12 hit anything at all. A strafing run
that mostly hits grass does no damage however large the number printed on it.

- **The rounds now walk down the lane.** `planStrafingRun` is new and pure:
  given the marked point it finds the route under it and places each round
  along that route, from one end of the pass to the other, with a wobble of
  0.14 × radius — enough that the pass does not read as a ruled line, far too
  little to leave the corridor. It follows the path rather than a straight
  line, so the pass tracks a bend instead of walking off into scenery. Measured
  the same way: **0% off-corridor, 11.9 of 12 rounds hitting**.
- **The aircraft flies the line the rounds land on.** It used to cross on a
  random heading unrelated to where the damage fell, so the pass the player
  watched was not the pass that did the work.
- **The numbers went up too, because they were wrong on their own merits.**
  Even with the aiming fixed, this was the weakest of the four hero abilities
  on a strung-out wave (928 damage against Anvil's 1720) while carrying the
  longest cooldown in the game at 30 seconds and being the only one that does
  not stun. It is now 12 rounds of 150 over a pass 319px long. That puts it
  first on the medium and strung-out waves it exists for (3264 and 1848) and
  second on a single packed blast, behind Ironside's 4409 — which is his
  identity, not hers.
- **A targeted ability now shows what it will do.** There was no preview of any
  kind: the player committed a 30-second cooldown on a blind click, which is
  most of the rest of why this felt like it was missing. The preview draws the
  actual planned impact points, from the same function the strike itself uses,
  so the two cannot disagree.
- **`tests/heroAbilities.test.ts` is new** (14 cases): every round on the
  corridor — including when the mark is up to 106px off the lane, since nobody
  clicks the centre-line — the pass following the map's sharpest bend, rounds
  walked in order with no gap between craters, the aircraft's heading matching
  the rounds, the straight-line fallback when the strike is called away from
  any route, and measured damage well above the scatter it replaced. Eight of
  them were confirmed to fail against the old placement before the new one was
  kept.

---

**v1.9 — The Boss Challenges, and T.O.D.D.**

A second mode, reachable from a button at the top right of the title screen.
Arming a boss appends one extra round to whichever map is played next; that
round contains the boss and nothing else, and the mode stays armed until it is
stood down.

- **The round is appended, never substituted.** `withBossRound` puts the boss
  wave on the end of the map's own table, so the player meets it having cleared
  the map and built a finished board. That is what every number on the animal
  is set against — a boss tuned against a mid-match wave budget would be a
  formality here. Measured against three boards: five level-one Rangers take it
  to 13,679 of 14,000 health (it walks through), a mid-match board of level-two
  Sentries to 12,397, and a finished board of level-three Rails, Sentries,
  Demolitionists and a Sniper puts it down in about eighty seconds.
- **T.O.D.D., Tactical Ordinance Delivery Dinosaur.** A grey Mamenchisaurus
  with a field gun across its shoulders: 14,000 health, 24 armour, and a walk
  slow enough that the whole map is the engagement window.
- **Animals can now shoot back.** `BossWeaponSystem` is new. A species carrying
  a `BossWeaponSpec` ranges on the player's own units — defenders, turrets,
  fixtures and the hero alike — and drops an explosive round on them. **It
  never destroys anything.** A player who loses a turret to something they
  cannot shoot at has lost Supply to bad luck, which is not a fight; a round
  suppresses instead, and everything in the blast stops working for 2.6
  seconds. `PlacedUnit` and `FixtureUnit` grew `stunnedUntil`, which the combat
  loop honours for firing *and* for auras — a suppressed Supply Cache stops
  buffing in the same frame, via `markPlacementsChanged`.
- **It aims at the cluster.** Among everything in range it takes whichever unit
  has the most neighbours inside the blast, nearest as the tie-break. That is
  what makes spreading a line out a real answer rather than a stylistic
  preference, and it is pinned by a test.
- **The Boss Meter** replaces the bar over the animal's head. At boss health a
  78px bar cannot show movement, and the player needs to be watching their own
  line while it is being shelled. The meter carries the health, a pulsing
  warning while a round is in the air, and a count of units currently offline.
- **Art.** `DinoBodySpec` gained `backMount` for hardware strapped to a torso
  and `neckRise` for a neck that sweeps up — without the second, a sauropod
  renders as a flat plank. `SpeciesDef` gained `hide`, a colour override used
  only by an animal that arrives alone, since tier colour is normally how
  durability is read. The SVG silhouette mirrors all three, so the card on the
  selection screen is the same creature as the one on the battlefield.
- **Two things the build turned up.** The lure's recovery window was 6s against
  a field of 140px, which a 20px/s animal cannot walk clear of — T.O.D.D. would
  have been re-caught before escaping, the pinned-forever bug, so the window is
  now 7.6s. And `silhouetteHeight` extrapolated past its own range for a
  species longer than the previous longest, so it is clamped; the reference
  length is unchanged, leaving every existing silhouette the size it was.
- **Rewards and saves.** A boss pays its Amber the first time it is put down on
  each map, tracked in `bossResults`. Both new profile fields default in
  `normalizeProfile`, so a save written before this mode existed loads with it
  simply off — no migration, and `SAVE_VERSION` is untouched.
- **`tests/bossChallenge.test.ts` is new** (30 cases): the round is appended
  and the original waves survive untouched, the boss's sprite joins the set the
  match pre-bakes, the gun holds its opening delay, suppresses turrets,
  fixtures and heroes alike, never destroys, never spends a round on a unit
  already down, aims at the cluster, runs on simulation time, and leaves no
  round unaccounted for — plus what suppression costs the player, and the
  reward and save rules.

---

**v1.8 — Ted is worth what he costs**

Reported from play: Ted does a fraction of a Sentry Turret's damage even when
upgraded, which is indefensible for a unit that costs 360 Amber to unlock when
the turret is free.

Measured before touching anything, driving the shipping combat system and the
real projectile pool. Against a steady stream he returned 11.7/9.7/7.0 damage
per Supply at levels 1/2/3, against the Sentry's 18.3/15.1/13.1 — so **0.64,
0.66 and 0.54** of the efficiency of the turret every player already owns. In a
four-Sentry gauntlet on a real wave he averaged **0.67x** a single average
Sentry and finished with **zero kills** in nearly every run: he softened
targets and the turrets collected them, which is why he reads as absent. At top
level he sat eleventh of fourteen units on printed damage, 72 DPS for 635
Supply, strictly dominated by his own brother Fred — 90 DPS for 425 Supply, a
cheaper unlock, and static, so no duty cycle to pay for.

- **His charges are now heavy.** 27/41/70 damage in a 54/64/82 splash at
  1.9/2.1/2.5 per second, with 94/102/112 range. Everything else is untouched:
  same costs, same one-per-match cap, same `lob` pattern, same incendiary
  filler at level 3, and the same beat — 82 px/s with a 700ms turn. The reach
  rise is what lengthens each pass; the damage rise is what makes a pass matter.
- **v1.6 said the lever here was beat speed rather than damage. That was
  wrong.** A sweep of seven variants measured both: reach and splash alone
  moved him from 0.67x to 0.98x a Sentry and still got no kills, while beat
  speed inflated the gauntlet number mostly by stealing credit from turrets
  that then starved. Damage per charge was the lever that mattered.
- **The honest premium is about 1.3x, not the 4-10x a gauntlet suggests.**
  Measured solo on a real wave, with nothing else placed so no other unit can
  take a kill, Ted at level 3 deals 3976 damage for 635 Supply where two level-3
  Sentries deal 2958 for 820, and leaks 10 animals against their 17. The
  gauntlet figure is inflated because he covers the whole route and the back
  turrets never see a live animal; the solo figure is the one to trust.
- **He now prints more than any defender that can hold a position,** which is
  deliberate and documented at the data: he is in contact for only about half
  his circuit, so parity on paper is a deficit in play. The ceiling is the Rail
  Turret at 181.7 DPS — nothing mobile should out-print the heaviest static
  gun, and Ted tops out at 175.
- **Three tests in `tests/patrol.test.ts` hold the line:** he out-prints every
  static defender at every level, he stays under the Rail Turret, and — the
  measured one — he beats more Supply spent on the free starter turret over a
  real wave, per Supply and on leaks, under a seeded spawn so both sides face
  an identical wave. All three were confirmed to fail against the old numbers
  before the new ones were kept; the measured one failed at 1.70 against a
  required 3.93.
- **`ProjectileSystem` now imports Phaser as a type,** matching `CombatSystem`,
  `Dino` and `PlacedUnit`. It only ever used Phaser for types, and the value
  import pulled the whole engine into any headless test, which is what had kept
  the real projectile pool out of the suite. Every measurement above runs
  through the shipping pool because of it.

---

**v1.7 — fixtures are spent, not timed**

Reported from play: two Decoy Beacons deployed as a test were both dead before
the wave they had been bought for was even launched.

The cause was a fixture lifetime. `decoyBeacon` carried `durationMs: 16000`, and
`FixtureUnit` turned that into an `expiresAt` stamped at the moment of
deployment. The build phase between waves is longer than sixteen seconds, so a
beacon placed while setting up had spent its whole life before an animal was on
the map. The condition bar drained on a clock, which is what the report
described as losing health over time, and there was nothing the player could do
about it short of deploying mid-wave.

- **No fixture is on a countdown any more.** `durationMs` is gone from
  `FixtureDef`, `expiresAt` is gone from `FixtureUnit`, and the expiry branch is
  gone from `updateFixtures`. Integrity is a fixture's only life meter, so
  `condition()` no longer takes a time at all — an untouched fixture reads full
  for the whole match however long it waits.
- **The Decoy is now consumed the way the Barricade is.** It loses integrity
  only to the animals it is actually holding, which is the drain that was
  already there: roughly 4.7/s per compsognathus up to 19.5/s per carnotaurus.
  Measured across realistic groups, 420 integrity buys six to ten seconds of
  holding a group, against a nominal sixteen before — but sixteen *from
  deployment*, which in practice was often zero. Integrity was left at 420: this
  changes what spends a beacon, not how much beacon there is to spend. Steadfast
  animals still ignore it, and so still cannot wear it down.
- **The Armory's "Lifetime" stat is now "Integrity",** because lifetime was the
  field that no longer exists and integrity is the number that decides when a
  fixture goes.
- **`tests/fixtures.test.ts` is new** (11 cases): an idle decoy holds full
  integrity across 180 seconds of simulation — three minutes, far more than any
  build phase — the same for a barricade, no wear from animals that are on the
  map but out of range, wear that scales with how much is held, release of
  everything held when it finally goes, and no wear at all on the two fixtures
  with zero integrity. The idle case was confirmed to fail against the old
  timer before the fix was kept.
- **`simulationTiming` lost its fixture-expiry probe and gained a real one.**
  It asserted that lifetimes completed identically at 1x/2x/3x and not at all
  while paused; with lifetimes gone that would have guarded nothing, so the
  fixture in that harness is now a Supply Cache and the assertion follows its
  `nextSupplyAt`, which is a deadline the game still has.

---

**v1.6 — Ted, and the first defender that moves**

Fred's brother, and the first unit in the game that is not bolted to one
spot. He is deployed *over* a route rather than beside one, and flies that
route end to end for the rest of the match: out towards where the animals
come from, turn, back towards the objective, turn, repeat. He drops
fragmentation charges on whatever is beneath him.

Everything about him is new machinery, so it is worth saying where it lives:

- **`DefenderDef.patrol`** (speed, and how long the aircraft hangs at each
  turn) is what marks a unit airborne. `DefenderUnit.airborne` is derived
  from it, and the whole beat lives in `DefenderUnit.updatePatrol`, driven
  from `MatchScene.updatePatrols` off the simulation clock — so pause freezes
  him mid-air and 2x/3x fly him faster rather than differently, which the
  tests assert directly.
- **Placement is inverted.** `PlacementQuery.requiresPath` makes the route
  the only legal ground and skips every terrain test, because water, lava and
  rock are all things he flies over. The no-build wash would be exactly
  backwards for him, so he gets his own green `routeZone` overlay showing the
  corridors instead.
- **Placement layers are now separate.** An aircraft neither blocks ground
  works nor is blocked by them — otherwise the ghost would flicker for every
  other unit as he passed overhead — but two aircraft would stack into one
  another on the same beat, so they collide with each other. He is also
  capped at one per operation, like Fred.
- **The combat loop leaves his airframe alone.** His nose points along
  travel; swinging it onto a target would fight the flight path, so
  `updateUnit` skips the aim step for airborne units and does not gate firing
  on it. Recoil is suppressed at the source too: a tween back to where the
  unit fired from fights a sprite that repositions every frame.
- **Path sampling is now shared.** `samplePathAt` and `nearestOnPath` moved
  into `MapGeometry`, and `Dino.samplePath` was rewritten on top of the
  former — the interpolation was about to exist in three places, and now
  exists in one. Dinosaurs keep their lane offset on top of it.

Two things the first browser run caught, both fixed: the aircraft's shadow
overflowed its base texture and got squared off at the edge, and — the real
one — routes deliberately start and end *off* the map so animals can walk on
and off, so Ted flew off the left edge and hung at the spawn point out of
sight. His beat is now clamped to `MapGeometry.visibleSpan`, the stretch of
the route that is actually on screen, and a test flies him for 90 simulated
seconds asserting he never leaves the playfield.

Balance: 150 Supply, 360 Amber, 82 px/s along the route, and 17/25/36 damage
in a 44/52/60 splash at 1.6/1.8/2.0 per second, with incendiary filler at
level 3. He covers a whole route instead of one position, which is a lot of
reach, so the per-shot numbers are modest and he can never be pointed at a
threat — he bombs what he happens to be over. A dinosaur walking towards the
objective and Ted flying the other way pass each other quickly; on his return
leg he overtakes slowly and lingers. That rhythm is emergent, not scripted.

Worth knowing before tuning him further: traced headlessly against a *single*
animal he fired 12 shots in 60 seconds, against a nominal 1.6/s, because he
is only in contact for about a second per pass. Against a wave strung out
along the route he is in contact far more of the time. So his effective output
is well under his printed rate by design — if he feels weak in play, the lever
is the beat speed (linger longer) rather than the damage. There is a test
asserting exactly that gap, so if his output ever approaches the printed rate
it means the beat has stopped moving.

The whole firing chain — acquire, fire, detonate, credit — is covered by a
test that flies him against an animal walking the same route and lands every
shell at its aim point, because a browser run can only sample that by luck:
he is in contact for about a second per pass, so whether a 40-second polling
window catches a hit is chance. In the built game he cleared the first two
waves of Research Outpost as the only unit on the board.

**v1.5 — the armour floor was a cliff**

Reported again that Ankylosaurus was too tanky, with a screenshot: a Cobalt
one walked the Delta river through a gauntlet of six Sentry Turrets upgraded
one or two levels, a River Patrol and the Distract-o-matic, and reached the
objective. Measuring that exact board found the cause, and it was not the
species' health.

`ARMOR_FLOOR_RATIO` was 0.1 — armour could cut a hit to a tenth of its
printed damage. Against a Cobalt Ankylosaurus' 17 armour, a Sentry Turret's
13-damage round landed for **1.3**. Six of them came to 36 dps against 705
HP, so the gauntlet genuinely could not kill it. Worse, the level-3 upgrade
jumped **six-fold** (6 → 37 dps) because that is where per-hit damage finally
crossed the plating: an upgrade cliff no player could see coming.

The floor is now 0.3. The same round lands for 3.9 — still a 70% cut, still
plainly the wrong tool, but massed light fire grinds plating down instead of
bouncing off it. Six L2 sentries now kill that animal in 6.5s rather than
19.6s.

The change is surgical because the floor only binds when armour is at least
70% of a weapon's *per-hit* damage. Every level-3 weapon in the game is
untouched except the three whose damage was already being nullified — Fred's
flame tick, the Field Engineer's sidearm and the Coolant Projector, all of
which are control or support units rather than damage dealers (and Fred is
capped at one per operation). What changes is the low-level turret picture,
which is precisely where the problem was:

| vs Cobalt Ankylosaurus | before | after |
| --- | --- | --- |
| Sentry Turret L1 | 4.0 dps | 10.8 dps |
| Sentry Turret L2 | 6.0 dps | 17.9 dps |
| Sentry Turret L3 | 36.9 dps | 36.9 dps |
| Ranger L2 | 3.9 dps | 7.9 dps |

The Ankylosaurus keeps its identity: a single turret still needs over 30
seconds for one, a rail round still out-damages a dart by more than ten to
one per shot, and a dart still loses over 60% of its printed damage to the
plating. Its health is left alone at 300 — the v1.3 cut plus this is enough,
and cutting further would have made armour-piercing weapons trivialise it
while still leaving turret gauntlets doing 1 damage a shot.

**v1.4 — Signal Bloom buff, longer lure freeze**

- **Signal Bloom hits properly now.** Damage 130 → 240 and the pin 2s → 3.4s,
  on the same 24s cooldown. That makes it the longest pin any hero ability can
  put on a crowd, which is what the hero trades its damage for; Anvil keeps
  the ability damage crown at 290 and its card's claim to the shortest
  cooldown at 21s. There is a test asserting the pin ordering so the identity
  cannot drift.

- **The lure freeze was too brief to read as a distraction.** `holdMs`
  3.2s → 6s, and `steadfastFactor` 0.45 → 0.5 so heavies go from 1.4s to 3s —
  the difference between a stumble and a stop. `recoveryMs` stays at 6s, which
  still outlasts the slowest animal's walk clear of the field (Ankylosaurus,
  4.2s), so the anti-stuck property is intact. The measured freeze is now
  pinned by a test rather than only the configured budget, because the budget
  was never the thing that felt wrong.

- Verified in the built game: the bloom lands its full 240 in one hit (hero
  damage dealt 16 → 258) and the button goes on cooldown, and the held pack
  sits at the pylon rather than at the field's edge.

  One thing left alone, worth a play check: the pull is still backward-only,
  so an animal entering the field freezes where it first crosses the radius
  rather than being drawn the last stretch to the pylon. Pulling inward would
  read better, but with the shortest freeze (a steadfast heavy at 3s) the
  forward pull could gain slightly more ground than the freeze denies, so it
  is not free. Say the word if the stop-at-the-edge look is part of what still
  feels off.

**v1.3 — play feedback: lure rework, Fred cap, Ankylosaurus**

- **The lure was doing the opposite of its job.** Reported: swarms in Swarm
  Protocol walked past untouched, Ankylosaurus on Delta ignored it entirely,
  and a few animals got permanently stuck at the beacon. All three came from
  the same v1.2 model — a five-animal headcount cap plus a `steadfast`
  exemption plus an unbounded pull, which meant most of a wave was unaffected
  while the handful that *were* caught could never leave.

  The cap and the exemption are gone. Every animal inside the field is now
  held, heavies and bosses included. What bounds it is a per-animal budget:
  each animal accumulates held time until it spends `holdMs` (3.2s), then
  shakes the signal off and ignores the emitter for `recoveryMs` (6s) — set
  long enough for the slowest animal in the game to walk clear of the field,
  so nothing can be re-caught on the spot. `steadfast` animals get 45% of the
  budget, so an Ankylosaurus visibly stops and then shoves on through instead
  of strolling past. The pull only ever drags animals *backwards* toward the
  emitter; pulling an approaching animal forward would hand it ground it had
  not walked. The duty cycle is gone too — a distraction should read as one
  unbroken pause, not a stutter.

- **The beacon's pulse was too much gun.** Range 200 → 150, damage 34 → 16,
  lure radius 185 → 140. The ability's pin went the other way, 1.2s → 2s, and
  its damage 170 → 130. Its job is the lure with enough chip damage to help
  clear what it is holding, and its DPS is now deliberately *below* the best
  defender's — there is a test asserting exactly that, paired with the older
  one that every *other* hero stays above it.

- **One Fred per operation.** `DefenderDef.maxPerMatch` caps a unit's
  headcount for a match; Fred is the only unit that carries it. The card
  disables itself once the cap is spent and the placement rule reports it
  ahead of any terrain check, so the hint says why the card is dead rather
  than why the ground is wrong. Selling frees the slot.

- **The Amberhide Ankylosaurus was tanky twice over.** 16 armour *and* 460
  base HP meant the orange tier landed at 2484 HP behind 19 flat reduction —
  a Ranger needed 107 seconds of uninterrupted fire for one of the three that
  Delta's wave 12 sends. Armour is the species' whole identity, so the plating
  stays and the bulk comes down: base HP 460 → 300, which puts the orange tier
  at 1620. Low-calibre fire still bounces, exactly as the codex promises;
  armour-piercing now kills in a sensible time.

- **The hero ability label was unreadable.** "FULL-SPECTRUM BROADCAST" wrapped
  to three lines and ran out of the round button on both axes. The ability is
  renamed Signal Bloom, and the label now breaks inside words before clamping,
  so the next long name degrades instead of spilling.

- Tests: 222 written `it()` declarations, 252 executed cases (up from 214 /
  244). `tests/lureField.test.ts` was rewritten around the new model and now
  covers each reported symptom directly — a whole 14-animal swarm held rather
  than a handful, an Ankylosaurus distracted rather than exempt, and a hold
  that provably ends. Two balance guardrails were added: the Amberhide
  Ankylosaurus must fall to massed Rangers inside a sensible window while
  still punishing them individually, and a control hero's DPS must stay
  *below* the best defender's while every other hero stays above it.

**v1.2 — the Distract-o-matic, and River Patrol moved up**

- **New hero: The Distract-o-matic 3000.** A broadcast pylon built as the
  first hero a player buys — 210 Amber, the cheapest hero on sale (Ironside is
  issued free), and 140 Supply to field, the cheapest of any hero. It introduces two new mechanics:
  - A **lure field** (`AttackSpec.lure`), which holds the nearest animals at
    the pylon and drags anything that slipped past back down its path. This is
    the only effect in the game that can stop an animal indefinitely, so it is
    fenced in three ways: `steadfast` animals ignore it outright (which is
    every heavy and every boss), it holds at most five at a time so a big pack
    walks through the ones being held, and it is duty-cycled off the unit's
    *base* fire rate — not the buffed one — so the walking window cannot be
    buffed away. Holds are one frame long and re-applied each frame, which is
    what keeps the capacity honest rather than letting the held set grow over
    a broadcast window.
  - A **`pulse` attack pattern**: a fan of concentric laser arcs, shaped like
    a signal-strength icon, that damages everything in a 260-degree sweep at
    once. No projectiles are spawned; it resolves in place like a cone.
  - Its ability, Signal Bloom, is the same emitter at 360 degrees
    with a 1.2-second pin. The cooldown (24s) is deliberately longer than
    Anvil's, whose card claims the shortest one.
  - Its damage is low and unpierced, so armour shrugs it off. It is a control
    unit that needs something else to do the killing.
- **River Patrol moved to the first row of the armory and repriced.** It was
  the eighth and last defender card at 280 Amber, while being the only unit
  that can cover Delta Wetlands' water lanes. It is now the second card (so it
  lands in the first row at every column count the grid produces) and the
  cheapest defender unlock at 200. Array order in `src/game/data/defenders.ts`
  is what the armory renders, so the file now says so.
- Both the ghost preview and the selection ring draw the lure radius as a
  separate amber ring, because placement for this unit is entirely about where
  the field lands.
- Fixed while verifying the new hero in a browser: a long ability name wrapped
  to three lines and spilled out of the round hero-ability button. The label is
  now clamped to two lines; the full name and description were already on the
  button's tooltip.
- Tests: 214 written `it()` declarations across 14 files, 244 executed cases
  (up from 199 / 229 across 13). The new `tests/lureField.test.ts` drives the
  real `CombatSystem` and asserts the anti-stall limits; the capacity cap was
  caught by these tests before it ever ran in the game.
- Verified in the built game, not just in tests: the beacon deploys for 140
  Supply, draws both rings, fires the arc fan, and finished wave 1 of Research
  Outpost with 4 kills and 136 damage dealt on its own.

**v1.1.1 — reported-issue fixes**

- **Deployment tooltips were clipped at the screen edge.** The bubble is
  centred on its trigger, so the leftmost card's tooltip ran past the left
  edge of `.app`, which clips overflow — it rendered as a chopped-off panel
  with the unit's name cut in half. Tooltips now measure themselves after
  layout and shift back inside the viewport, on either edge. Covered by a
  browser test.
- **Sprint bursts were near-constant on Delta Wetlands.** Investigated with
  in-game telemetry: the observed rate matched the data exactly, so the sprint
  code was not at fault. Two things stacked up. Delta fields three waves
  (7, 10 and 13) composed almost entirely of sprinting species across two
  lanes, so nearly every visible animal was lurching; and the v1.1 timing fix
  restored the true sprint cadence at 2x and 3x, where it had previously
  fired at half or a third of its intended rate. Sprint *intervals* were
  lengthened by roughly a third — magnitudes and durations are untouched, so
  each burst still reads as a real lunge:

  | Species | Duty before | Duty after |
  | --- | --- | --- |
  | Velociraptor | 23.7% | 17.3% |
  | Dilophosaurus | 13.5% | 10.3% |
  | Pachycephalosaurus | 18.3% | 14.5% |
  | Carnotaurus | 30.4% | 21.9% |

  On Delta's worst waves that takes the expected number of simultaneously
  sprinting animals from about 2.8 to about 2.1. Wave composition was left
  alone; if those three waves still read as too twitchy, diversifying them is
  the next lever rather than cutting sprint further.

**v1.1 — integrity hardening**

No new content. This pass moved the game from feature-complete to
simulation-correct.

- **One simulation clock.** `SimulationClock` is now the authoritative source
  of gameplay time. Every deadline reads from it: attack cooldowns, the hero's
  secondary weapon, burn, slow, stun, sprint cadence, decoy holds, aura
  recomputation, fixture expiry and Supply ticks, hero ability and reposition
  cooldowns, and wave scheduling. Phaser's `time.timeScale` no longer decides
  any gameplay outcome; `tweens.timeScale` follows the simulation purely so
  effects look right.
- **2x and 3x now run the same simulation faster.** Previously they ran a
  *different* simulation: see "Balance after the timing fix".
- **Pause freezes the authoritative clock.** A thirty-second pause advances
  zero simulation milliseconds. Cooldowns, status effects, fixtures and wave
  countdowns are exactly where the player left them.
- **Gameplay scheduling left Phaser's timers.** The Skyhook Strike's shots
  were queued with `time.delayedCall`, so they ignored pause and speed and
  could land after the match had ended. They now run on the simulation clock,
  and every pending callback is dropped when a match finishes.
- **Abandoning an operation actually records the match.** The UI promised
  partial Amber but exited without running the engine's end-of-match path, so
  nothing was recorded at all. Abandoning now produces exactly one result,
  counts as a loss, pays for waves cleared and bosses defeated, records kills,
  codex progress and play time, awards no stars or first clear, and shows the
  results screen headed "Operation Abandoned".
- **`MatchResult` carries a typed `endReason`** (`victory | defeat |
  abandoned`) rather than overloading a boolean.
- **Tutorial completion is atomic.** It was written separately from the match
  result, and the result — computed from a profile snapshot taken before that
  write — could overwrite it. Completion is now folded into the same profile
  transition as the rewards, and `finishMatch` runs the reducer inside the
  state updater so it always folds into the profile React actually holds.
- **The Operation Menu freezes gameplay.** Opening it stops the clock without
  touching the player's own pause, so closing it resumes exactly the state
  they left: running stays running, an explicit pause stays paused.
- **Dead lifetime statistics are now real.** `supplySpent`, `unitsPlaced` and
  `upgrades` were declared in the save schema and never written. They are
  tracked per match and folded in by the progression layer. Selling a unit
  refunds the Supply but does not un-spend it; repositioning the hero is a
  move, not a new placement. A test asserts no counter is left unwritten.
- **A pending save is no longer lost.** The 300ms autosave debounce dropped
  its write if the page was closed or reloaded inside the window. It now
  flushes on `pagehide`, `beforeunload` and provider unmount.
- **Committed browser tests.** `npm run test:e2e` runs nine Playwright tests
  against the production build, including direct assertions that pause stops
  the simulation clock and that 3x advances it roughly three times as fast.
  They read a narrow, read-only telemetry bridge that only exists when the
  page is opened with `?e2e=1`; a test asserts it is absent in normal play.
- **Leaving a match never tore it down.** `MatchScene` listened only for
  Phaser's `SHUTDOWN` event, but destroying the game — which is what React
  unmounting does — emits `DESTROY`. `teardown()` therefore never ran on exit:
  every match leaked its command-bus subscription, and nothing stopped the
  music or released the entity pools. The scene now listens for both, and
  teardown is idempotent. A browser test plays two matches back to back
  without a reload to keep it that way.
- **Lifecycle fixes.** Speed and pause commands are ignored once a match has
  ended; the unused `restart` command was removed rather than left as a way to
  skip end-of-match accounting; the match screen is keyed so a replay can
  never reuse a component that already processed a result; and the match-end
  bus subscription no longer churns on every parent render.
- **Entities no longer import Phaser at runtime.** Texture *keys* moved to
  `src/game/art/keys.ts` and fixture art generation moved to
  `src/game/art/fixtureArt.ts`, so `Dino`, `DefenderUnit` and `FixtureUnit`
  can be driven headlessly. The timing tests exercise the real classes and the
  real `CombatSystem`, not a reimplementation of them.
- **Corrected the test claims.** The previous entry said "182 tests" without
  saying that 182 was the *executed* count from 152 written declarations. Both
  numbers are now stated, and every claim here was produced by a command that
  was actually run.

**v1.0 — initial release**
- Complete game: four maps, ten species, twenty placeables, three heroes,
  six challenges, full progression, 182 tests.
- Fixed during verification:
  - River Patrol could not deploy onto the water lane it exists to cover;
    water units are now exempt from the aquatic route restriction only.
  - The swarm challenge stretched a wave's spawn window instead of packing
    extra animals into it.
  - Hero deployment and repositioning showed no placement feedback, because
    the hint was tied to a deployment card the hero does not have.
  - The default loadout took the first six placeables in catalog order, which
    silently excluded every turret from a player who owned six defenders.
  - The Sentry Turret shipped in the starting kit while still priced at 200
    Amber.
  - Fossil Canyon had almost no value separation between sand, rock and
    shadow; palettes now carry an explicit stone colour per site.
  - Bridge decking fanned apart on curves; spans are now decked as continuous
    runs with plank seams and handrails.
  - The "show range on hover" setting was persisted but did nothing; hovering
    a placement now previews its reach.
  - Removed dead code found in the final pass: unused beam bookkeeping in the
    effects system, an uncalled combat hook, and three unreferenced helpers.
