import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { CTEX } from '@/core/cyberTextures';
import type { GameScene } from '@/scenes/GameScene';

/** A decrypt key. Collecting it dissolves every Firewall Gate on the same channel. */
export class KeyShard extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body;
  collected = false;
  readonly channel: string;
  readonly id: string;

  constructor(scene: GameScene, x: number, y: number, channel = 'a') {
    super(scene, x, y, CTEX.key);
    this.channel = channel;
    this.id = `key@${Math.round(x)},${Math.round(y)}`;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    scene.groups.keys.add(this);
    this.setDepth(DEPTH.items);
    this.body.setAllowGravity(false);
    this.body.setSize(20, 16);
    scene.tweens.add({
      targets: this,
      angle: { from: -12, to: 12 },
      y: y - 5,
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  collect(): boolean {
    if (this.collected) return false;
    this.collected = true;
    this.body.enable = false;
    this.scene.tweens.killTweensOf(this);
    this.scene.tweens.add({
      targets: this,
      y: this.y - 30,
      alpha: 0,
      scale: 2.2,
      duration: 320,
      onComplete: () => this.destroy(),
    });
    return true;
  }
}
