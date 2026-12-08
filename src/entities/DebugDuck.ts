import Phaser from 'phaser';
import { CTEX } from '@/core/cyberTextures';
import { sfx } from '@/core/sfx';
import { Npc } from '@/entities/Npc';
import { requestDuckHints } from '@/ai/duck';
import type { DuckContext } from '@/ai/duck';
import type { GameScene } from '@/scenes/GameScene';

/**
 * The Debug Duck: a rubber duck that watches how you play and gives adaptive
 * hints. With an AI gateway it writes fresh lines from your deaths, time and
 * cause of death. Offline it uses deterministic hints, so it never blocks play.
 */
export class DebugDuck extends Npc {
  constructor(scene: GameScene, x: number, y: number, fallback: string[], ctx: DuckContext) {
    super(scene, x, y, { name: 'Debug Duck', lines: fallback, texture: CTEX.duck });
    const result = requestDuckHints(ctx, fallback, (lines, source) => {
      if (!this.active) return;
      this.setLines(lines);
      this.setStatus(source);
    });
    this.setLines(result.lines);
    this.setStatus(result.source);
    scene.tweens.add({
      targets: this,
      angle: { from: -6, to: 6 },
      duration: 700,
      yoyo: true,
      repeat: -1,
    });
  }

  private statusText?: Phaser.GameObjects.Text;

  private setStatus(source: 'ai' | 'offline' | 'pending'): void {
    const label =
      source === 'ai' ? 'AI ● live' : source === 'pending' ? 'AI … thinking' : 'offline hints';
    const color = source === 'ai' ? '#7ef2d0' : source === 'pending' ? '#ffd166' : '#9fb4cc';
    if (!this.statusText) {
      this.statusText = this.scene.add
        .text(this.x, this.y + 32, label, { fontFamily: 'monospace', fontSize: '9px', color })
        .setOrigin(0.5, 0)
        .setDepth(this.depth);
      this.once('destroy', () => this.statusText?.destroy());
    } else {
      this.statusText.setText(label).setColor(color);
    }
  }

  override talk(time: number): void {
    const before = this.lastTalk;
    super.talk(time);
    if (time - before > 1200) {
      this.lastTalk = time;
      sfx.talk();
    }
  }

  private lastTalk = -10_000;
}
