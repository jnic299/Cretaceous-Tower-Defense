import type Phaser from 'phaser';
import type { BossWeaponSpec } from '../types';
import type { Dino } from '../entities/Dino';
import type { EffectsSystem } from './EffectsSystem';
import type { SimulationClock } from './SimulationClock';
import { DEPTH } from '../depth';

/**
 * Anything a boss round can knock offline. Both `PlacedUnit` and
 * `FixtureUnit` satisfy this, which is the whole point — the gun does not
 * care whether it is shelling a turret, a hero or a barricade.
 */
export interface Suppressible {
  readonly x: number;
  readonly y: number;
  isStunned(now: number): boolean;
  stun(now: number, durationMs: number): void;
}

export interface BossWeaponDeps {
  scene: Phaser.Scene;
  clock: SimulationClock;
  effects: EffectsSystem;
  /**
   * Called the moment a round lands. Auras are recomputed on an interval, so
   * without this a suppressed Supply Cache would keep buffing for a fraction
   * of a second after it was silenced.
   */
  onSuppressed: () => void;
}

/**
 * Lets an animal shoot back.
 *
 * A boss carrying a `BossWeaponSpec` ranges on the player's own units and
 * drops an explosive round on them. The round never destroys anything: a
 * player who loses a turret to something they cannot shoot at has lost Supply
 * to bad luck, which is not a fight. It suppresses instead — everything in the
 * blast stops working for a few seconds — which is a problem the player can
 * answer by spreading their line out.
 *
 * Every deadline here is simulation time, so the gun obeys pause and game
 * speed like everything else, and rounds in the air are dropped if the match
 * ends before they land.
 */
export class BossWeaponSystem {
  /** Assigned by the scene each frame, same contract as `CombatSystem`. */
  dinos: Dino[] = [];
  targets: Suppressible[] = [];

  /** Impact points of rounds currently in the air, for the HUD and tests. */
  readonly incoming: { x: number; y: number; landsAt: number }[] = [];

  constructor(private readonly deps: BossWeaponDeps) {}

  update(now: number): void {
    for (const dino of this.dinos) {
      const weapon = dino.species.weapon;
      if (!dino.alive || !weapon) continue;
      if (now < dino.weaponReadyAt) continue;

      const target = this.pick(dino, weapon, now);
      // Nothing worth shooting: hold the round rather than spending it on a
      // unit that is already on the floor.
      if (!target) continue;

      dino.weaponReadyAt = now + 1000 / weapon.fireRate;
      this.fire(dino, weapon, target.x, target.y, now);
    }
  }

  /**
   * Picks the aim point. Among everything in range it takes whichever unit
   * has the most neighbours inside the blast, falling back to the nearest.
   * That is what makes spreading a line out the answer to this gun rather
   * than a stylistic preference.
   */
  private pick(dino: Dino, weapon: BossWeaponSpec, now: number): Suppressible | null {
    const rangeSq = weapon.range * weapon.range;
    const splashSq = weapon.splashRadius * weapon.splashRadius;
    let best: Suppressible | null = null;
    let bestScore = -Infinity;

    for (const candidate of this.targets) {
      if (candidate.isStunned(now)) continue;
      const dx = candidate.x - dino.x;
      const dy = candidate.y - dino.y;
      const distSq = dx * dx + dy * dy;
      if (distSq > rangeSq) continue;

      let caught = 0;
      for (const other of this.targets) {
        if (other.isStunned(now)) continue;
        const ox = other.x - candidate.x;
        const oy = other.y - candidate.y;
        if (ox * ox + oy * oy <= splashSq) caught++;
      }

      // Cluster first, then proximity as the tie-break.
      const score = caught * 10_000 - Math.sqrt(distSq);
      if (score > bestScore) {
        bestScore = score;
        best = candidate;
      }
    }
    return best;
  }

  private fire(dino: Dino, weapon: BossWeaponSpec, x: number, y: number, now: number): void {
    const { clock, effects } = this.deps;
    const landsAt = now + weapon.travelMs;
    const round = { x, y, landsAt };
    this.incoming.push(round);

    this.markImpactPoint(x, y, weapon);
    this.launchShell(dino, x, y, weapon);
    effects.muzzleFlash(dino.x, dino.y - dino.worldLength * 0.12, -0.9, 1.5);

    clock.schedule(weapon.travelMs, () => {
      const at = this.incoming.indexOf(round);
      if (at >= 0) this.incoming.splice(at, 1);
      this.land(x, y, weapon, clock.now);
    });

    // Keep the scene from being able to grow this list without bound if a
    // round is ever scheduled past the end of a match.
    if (this.incoming.length > 24) this.incoming.shift();
  }

  /** Lands the round: everything inside the blast goes offline. */
  private land(x: number, y: number, weapon: BossWeaponSpec, now: number): void {
    const { effects } = this.deps;
    effects.explosion(x, y, weapon.splashRadius, 0xffb347);
    effects.shake(0.012, 320);

    const splashSq = weapon.splashRadius * weapon.splashRadius;
    let hit = 0;
    for (const target of this.targets) {
      const dx = target.x - x;
      const dy = target.y - y;
      if (dx * dx + dy * dy > splashSq) continue;
      target.stun(now, weapon.stunMs);
      hit++;
    }
    if (hit > 0) this.deps.onSuppressed();
  }

  /** A growing ring on the ground, so an incoming round can be read and dodged. */
  private markImpactPoint(x: number, y: number, weapon: BossWeaponSpec): void {
    const { scene } = this.deps;
    const marker = scene.add
      .image(x, y, 'fx:ring')
      .setDepth(DEPTH.decor)
      .setTint(0xff7a4d)
      .setAlpha(0.75)
      .setScale((weapon.splashRadius / 64) * 1.4);
    scene.tweens.add({
      targets: marker,
      scale: (weapon.splashRadius / 64) * 0.55,
      alpha: 0.95,
      duration: weapon.travelMs,
      ease: 'Quad.easeIn',
      onComplete: () => marker.destroy(),
    });
  }

  /** The shell itself, arcing from the gun to the ground. */
  private launchShell(dino: Dino, x: number, y: number, weapon: BossWeaponSpec): void {
    const { scene } = this.deps;
    const fromX = dino.x;
    const fromY = dino.y - dino.worldLength * 0.14;
    const shell = scene.add
      .image(fromX, fromY, 'proj:shell')
      .setDepth(DEPTH.projectile)
      .setScale(1.5)
      .setRotation(Math.atan2(y - fromY, x - fromX));
    scene.tweens.add({
      targets: shell,
      x,
      y,
      duration: weapon.travelMs,
      ease: 'Linear',
      onComplete: () => shell.destroy(),
    });
    // Lobbed, so it rises and falls rather than flying flat.
    scene.tweens.add({
      targets: shell,
      scale: 2.4,
      duration: weapon.travelMs * 0.5,
      yoyo: true,
      ease: 'Sine.easeOut',
    });
  }

  reset(): void {
    this.incoming.length = 0;
    this.dinos = [];
    this.targets = [];
  }
}
