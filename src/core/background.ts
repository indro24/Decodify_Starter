import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import type { Theme } from '@/types';

/**
 * Cheap parallax backdrop: three layers of shapes at different scroll factors.
 * No textures, no assets. Swap in tile sprites if you want a richer look.
 */
export function createBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  scene.cameras.main.setBackgroundColor(theme.sky);
  if (theme.backdrop === 'grid') {
    createGridBackground(scene, theme, widthPx);
    return;
  }

  // Sun / moon, pinned to the camera.
  const sun = scene.add
    .graphics()
    .setScrollFactor(0)
    .setDepth(DEPTH.hills - 1);
  sun.fillStyle(0xffffff, 0.18);
  sun.fillCircle(GAME.WIDTH - 150, 110, 80);
  sun.fillStyle(0xffffff, 0.3);
  sun.fillCircle(GAME.WIDTH - 150, 110, 52);

  const farWidth = widthPx * 0.25 + GAME.WIDTH;
  const far = scene.add.graphics().setScrollFactor(0.25).setDepth(DEPTH.hills);
  far.fillStyle(theme.hillFar, 1);
  for (let x = -80; x < farWidth + 200; x += 180) {
    far.fillEllipse(x, GAME.HEIGHT - 6, 340, 220);
  }

  const nearWidth = widthPx * 0.45 + GAME.WIDTH;
  const near = scene.add
    .graphics()
    .setScrollFactor(0.45)
    .setDepth(DEPTH.hills + 1);
  near.fillStyle(theme.hillNear, 1);
  for (let x = 40; x < nearWidth + 200; x += 240) {
    near.fillEllipse(x, GAME.HEIGHT + 18, 420, 210);
  }

  const cloudWidth = widthPx * 0.1 + GAME.WIDTH;
  const clouds = scene.add.graphics().setScrollFactor(0.1).setDepth(DEPTH.clouds);
  clouds.fillStyle(theme.cloud, 0.75);
  let seed = 3;
  for (let x = 0; x < cloudWidth + 300; x += 260) {
    const y = 70 + ((seed = (seed * 7 + 5) % 11) / 11) * 110;
    clouds.fillEllipse(x, y, 150, 34);
    clouds.fillEllipse(x + 50, y - 12, 100, 30);
  }
}

/**
 * "Inside the machine" backdrop: a perspective-free neon grid, server towers
 * at two parallax depths, and falling binary rain.
 */
function createGridBackground(scene: Phaser.Scene, theme: Theme, widthPx: number): void {
  const grid = scene.add
    .graphics()
    .setScrollFactor(0.05)
    .setDepth(DEPTH.hills - 2);
  grid.lineStyle(1, theme.accent, 0.08);
  for (let x = 0; x < GAME.WIDTH + widthPx * 0.05 + 64; x += 32)
    grid.lineBetween(x, 0, x, GAME.HEIGHT);
  for (let y = 0; y < GAME.HEIGHT; y += 32)
    grid.lineBetween(0, y, GAME.WIDTH + widthPx * 0.05 + 64, y);

  const layer = (factor: number, color: number, base: number, depth: number, seedStart: number) => {
    const g = scene.add.graphics().setScrollFactor(factor).setDepth(depth);
    const width = widthPx * factor + GAME.WIDTH + 200;
    let seed = seedStart;
    for (let x = -40; x < width; x += 70) {
      seed = (seed * 9301 + 49297) % 233280;
      const h = base + (seed / 233280) * 180;
      g.fillStyle(color, 1);
      g.fillRect(x, GAME.HEIGHT - h, 54, h);
      // blinking-LED rows
      g.fillStyle(theme.accent, 0.35);
      for (let y = GAME.HEIGHT - h + 12; y < GAME.HEIGHT - 10; y += 18) {
        if ((x + y + seed) % 3 === 0) g.fillRect(x + 8, y, 6, 3);
        g.fillRect(x + 20, y, 26, 2);
      }
    }
  };
  layer(0.2, theme.hillFar, 120, DEPTH.hills, 7);
  layer(0.4, theme.hillNear, 60, DEPTH.hills + 1, 13);

  // Binary rain, pinned to the camera.
  const cols = 22;
  for (let i = 0; i < cols; i++) {
    const text = scene.add
      .text(
        (i / cols) * GAME.WIDTH + 10,
        -200,
        Array.from({ length: 14 }, (_, k) => ((i * 7 + k * 3) % 2 ? '1' : '0')).join('\n'),
        {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          color: '#' + theme.accent.toString(16).padStart(6, '0'),
        },
      )
      .setScrollFactor(0)
      .setDepth(DEPTH.clouds)
      .setAlpha(0.12 + (i % 3) * 0.05);
    scene.tweens.add({
      targets: text,
      y: GAME.HEIGHT + 20,
      duration: 6000 + (i % 5) * 1700,
      delay: (i * 613) % 5000,
      repeat: -1,
    });
  }
}
