import type Phaser from 'phaser';
import type { FixtureDef } from '../types';
import { fixtureTextureKey } from '../art/keys';
import { DEPTH } from '../depth';

export class FixtureUnit {
  readonly id: string;
  readonly def: FixtureDef;
  readonly sprite: Phaser.GameObjects.Image;
  readonly x: number;
  readonly y: number;
  integrity: number;
  readonly maxIntegrity: number;
  nextSupplyAt = 0;
  /** Simulation time this fixture comes back online. See `PlacedUnit`. */
  stunnedUntil = 0;
  alive = true;
  invested: number;

  constructor(scene: Phaser.Scene, id: string, def: FixtureDef, x: number, y: number, now: number) {
    this.id = id;
    this.def = def;
    this.x = x;
    this.y = y;
    this.maxIntegrity = def.integrity;
    this.integrity = def.integrity;
    this.nextSupplyAt = def.supplyTickMs ? now + def.supplyTickMs : Infinity;
    this.invested = def.cost;
    this.sprite = scene.add.image(x, y, fixtureTextureKey(def.id)).setDepth(DEPTH.fixture);
  }

  /**
   * 0..1 remaining life. Integrity is the whole story: a fixture only ever
   * loses condition to the animals working on it, never to the passage of
   * time, so an untouched one reads full for the entire match.
   */
  condition(): number {
    if (this.maxIntegrity <= 0) return 1;
    return Math.max(0, this.integrity / this.maxIntegrity);
  }

  isStunned(now: number): boolean {
    return now < this.stunnedUntil;
  }

  stun(now: number, durationMs: number): void {
    this.stunnedUntil = Math.max(this.stunnedUntil, now + durationMs);
  }

  damage(amount: number): void {
    if (this.maxIntegrity <= 0) return;
    this.integrity -= amount;
    if (this.integrity <= 0) this.alive = false;
  }

  get sellValue(): number {
    return Math.floor(this.invested * 0.6);
  }

  destroy(): void {
    this.sprite.destroy();
  }
}
