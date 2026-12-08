import Phaser from 'phaser';
import { Player } from '@/entities/Player';
import { DEPTH } from '@/config/game';
import { sfx } from '@/core/sfx';
import type { GameScene } from '@/scenes/GameScene';

/**
 * ┌──────────────────────────────────────────────────────────────────┐
 * │  YOUR CHARACTER LIVES HERE                                       │
 * └──────────────────────────────────────────────────────────────────┘
 *
 * The hero sheet is 8 frames of 32×32 in this order:
 *
 *   0 idle | 1 2 3 4 run | 5 jump | 6 fall | 7 hurt
 *
 * To use your own art:
 *   1. draw/save a PNG with that exact layout (256×32)
 *   2. load it in PreloadScene:  this.load.spritesheet('my-hero', 'assets/hero.png', { frameWidth: 32, frameHeight: 32 })
 *   3. set `texture: 'my-hero'` below
 *
 * To change abilities, subclass Player and return it from `createPlayer`.
 * docs/EXTENDING.md walks through both.
 */
export interface PlayerSpec {
  texture: string;
  body: { width: number; height: number; offsetX: number; offsetY: number };
  anims: {
    idle: number[];
    run: number[];
    jump: number[];
    fall: number[];
    hurt: number[];
  };
  runFrameRate: number;
}

export const PLAYER_SPEC: PlayerSpec = {
  // TODO(workshop): change this to your own spritesheet key (challenge 4).
  texture: 'hero',
  body: { width: 16, height: 24, offsetX: 8, offsetY: 5 },
  anims: {
    idle: [0],
    run: [1, 2, 3, 4],
    jump: [5],
    fall: [6],
    hurt: [7],
  },
  runFrameRate: 12,
};

export const DASH = {
  speed: 640,
  durationMs: 170,
  cooldownMs: 320,
};

/**
 * Bit, the Kernel Panic hero. Adds the **Overclock Dash**:
 * SHIFT / X / K bursts sideways, ignoring gravity for a moment. One dash per
 * airtime (landing refills it). While dashing Bit is an attack: dashing
 * through a bug destroys it, and destroying one refills the dash in mid-air.
 */
export class Bit extends Player {
  private dashKeys: Phaser.Input.Keyboard.Key[] = [];
  private dashUntil = 0;
  private nextDashAt = 0;
  private dashCharge = true;
  private lastGhost = 0;

  constructor(scene: GameScene, x: number, y: number, spec: PlayerSpec) {
    super(scene, x, y, spec);
    const kb = scene.input.keyboard;
    if (kb) {
      this.dashKeys = [
        kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT),
        kb.addKey(Phaser.Input.Keyboard.KeyCodes.X),
        kb.addKey(Phaser.Input.Keyboard.KeyCodes.K),
      ];
    }
  }

  override get isDashing(): boolean {
    return this.scene.time.now < this.dashUntil;
  }

  /** Can dash right now (used by the HUD). */
  get dashReady(): boolean {
    return this.dashCharge && this.scene.time.now >= this.nextDashAt;
  }

  /** Killing something mid-dash gives the dash back: chain kills across gaps. */
  refillDash(): void {
    this.dashCharge = true;
    this.nextDashAt = 0;
  }

  override update(time: number, delta: number): void {
    if (this.dead) return;
    if (this.body.blocked.down) this.dashCharge = true;

    const pressed = this.dashKeys.some((k) => Phaser.Input.Keyboard.JustDown(k));
    if (pressed && this.dashReady) this.startDash(time);

    if (time < this.dashUntil) {
      const dir = this.direction;
      this.body.setVelocity(dir * DASH.speed, 0);
      if (time - this.lastGhost > 25) {
        this.lastGhost = time;
        this.ghost();
      }
      return;
    }
    if (!this.body.allowGravity) this.body.setAllowGravity(true);
    super.update(time, delta);
    if (!this.dashCharge) this.setTint(0x9fb4ff);
    else if (this.tintTopLeft === 0x9fb4ff) this.clearTint();
  }

  private startDash(time: number): void {
    this.dashUntil = time + DASH.durationMs;
    this.nextDashAt = time + DASH.durationMs + DASH.cooldownMs;
    this.dashCharge = this.body.blocked.down; // grounded dashes are free
    this.body.setAllowGravity(false);
    this.scene.cameras.main.shake(60, 0.002);
    sfx.dash();
  }

  private ghost(): void {
    const g = this.scene.add
      .image(this.x, this.y, this.texture.key, this.frame.name)
      .setFlipX(this.flipX)
      .setTint(0x00e5ff)
      .setAlpha(0.55)
      .setDepth(DEPTH.player - 1);
    this.scene.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
  }
}

/** Swap this for your own subclass to change how the hero moves. */
export function createPlayer(scene: GameScene, x: number, y: number): Player {
  return new Bit(scene, x, y, PLAYER_SPEC);
}
