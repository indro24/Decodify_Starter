import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { CTEX } from '@/core/cyberTextures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * A firewall: a solid red column `h` tiles tall, starting at the given tile and
 * going down. It blocks the player until a Decrypt Key on its channel is collected.
 */
export class FirewallGate extends Phaser.GameObjects.Rectangle {
  declare body: Phaser.Physics.Arcade.StaticBody;
  readonly channel: string;
  private tiles: Phaser.GameObjects.Image[] = [];
  opened = false;

  constructor(scene: GameScene, x: number, y: number, h = 3, channel = 'a') {
    const height = Math.max(1, h) * 32;
    super(scene, x, y - 16 + height / 2, 32, height, 0x000000, 0);
    this.channel = channel;
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    scene.groups.gates.add(this);
    for (let i = 0; i < Math.max(1, h); i++) {
      const tile = scene.add.image(x, y + i * 32, CTEX.gate).setDepth(DEPTH.tiles + 3);
      this.tiles.push(tile);
      scene.tweens.add({
        targets: tile,
        alpha: 0.75,
        duration: 400 + i * 60,
        yoyo: true,
        repeat: -1,
      });
    }
    this.once('destroy', () => this.tiles.forEach((t) => t.destroy()));
  }

  open(instant = false): void {
    if (this.opened) return;
    this.opened = true;
    this.body.enable = false;
    if (instant) {
      this.tiles.forEach((t) => t.setVisible(false));
      return;
    }
    this.tiles.forEach((tile, i) => {
      this.scene.tweens.killTweensOf(tile);
      this.scene.tweens.add({ targets: tile, alpha: 0, scaleX: 0.1, delay: i * 70, duration: 260 });
    });
  }
}
