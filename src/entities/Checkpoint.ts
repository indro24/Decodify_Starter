import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { CTEX } from '@/core/cyberTextures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * "Commit Flag" checkpoint. Touch it to commit your progress: dying sends you
 * back to the last commit instead of the start of the level.
 */
export class Checkpoint extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;
  active_ = false;
  readonly id: string;

  constructor(scene: GameScene, x: number, y: number) {
    // Anchor at the bottom so `y` is the tile the flag stands in.
    super(scene, x, y + 16, CTEX.flagOff);
    this.setOrigin(0.5, 1);
    this.id = `${Math.round(x)},${Math.round(y)}`;
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.items);
    this.body.setSize(24, 60);
    this.body.setOffset(0, 4);
    scene.groups.checkpoints.add(this);
  }

  setCommitted(animate: boolean): void {
    if (this.active_) return;
    this.active_ = true;
    this.setTexture(CTEX.flagOn);
    if (animate) {
      this.scene.tweens.add({ targets: this, scaleX: 1.3, scaleY: 1.3, duration: 120, yoyo: true });
    }
  }
}
