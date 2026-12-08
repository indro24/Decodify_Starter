import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { CTEX } from '@/core/cyberTextures';
import { glitchSolidAt } from '@/utils/glitch';
import type { GameScene } from '@/scenes/GameScene';

export interface GlitchOptions {
  /** Full on+off cycle, ms. */
  period?: number;
  /** Phase offset, ms. Blocks with different offsets form "waves". */
  offset?: number;
  /** Fraction of the cycle the block is solid (0-1). */
  on?: number;
}

/**
 * A corrupted memory block that phases in and out of existence on a timer.
 * It flickers as a warning just before it vanishes. Timing is a pure function
 * (`glitchSolidAt`) so it is unit-tested.
 */
export class GlitchBlock extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.StaticBody;
  private readonly period: number;
  private readonly offset: number;
  private readonly onRatio: number;

  constructor(scene: GameScene, x: number, y: number, options: GlitchOptions = {}) {
    super(scene, x, y, CTEX.glitch);
    this.period = Math.max(600, options.period ?? 2400);
    this.offset = options.offset ?? 0;
    this.onRatio = Phaser.Math.Clamp(options.on ?? 0.6, 0.2, 0.9);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.tiles + 2);
    scene.groups.glitch.add(this);
  }

  override preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta);
    const state = glitchSolidAt(time, this.period, this.offset, this.onRatio);
    if (this.body.enable !== state.solid) {
      this.body.enable = state.solid;
    }
    if (!state.solid) {
      this.setAlpha(0.12);
      this.x = this.body.x + 16;
    } else if (state.warning) {
      // Jitter + flicker so players can read "about to vanish".
      this.setAlpha(Math.sin(time / 30) > 0 ? 1 : 0.35);
      this.x = this.body.x + 16 + (Math.random() * 2 - 1) * 1.5;
    } else {
      this.setAlpha(1);
      this.x = this.body.x + 16;
    }
  }
}
