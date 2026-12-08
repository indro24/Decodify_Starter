import Phaser from 'phaser';

/**
 * Procedural art for the "Kernel Panic" world: circuit tiles, glitch blocks,
 * decrypt keys, firewall gates, bug drones, commit flags and the Debug Duck.
 * Everything is drawn with the canvas API at boot, so there are no asset files.
 */
export const CTEX = {
  circuitTop: 'c-circuit-top',
  circuit: 'c-circuit',
  glitch: 'c-glitch',
  key: 'c-key',
  gate: 'c-gate',
  drone: 'c-drone',
  flagOff: 'c-flag-off',
  flagOn: 'c-flag-on',
  duck: 'c-duck',
  pixel: 'c-pixel',
} as const;

type Ctx = CanvasRenderingContext2D;

function make(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (c: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  tex.refresh();
}

function circuitBody(c: Ctx): void {
  c.fillStyle = '#121a33';
  c.fillRect(0, 0, 32, 32);
  c.strokeStyle = '#25345e';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(4, 32);
  c.lineTo(4, 18);
  c.lineTo(14, 18);
  c.moveTo(28, 0);
  c.lineTo(28, 10);
  c.lineTo(20, 10);
  c.stroke();
  c.fillStyle = '#3b5a9e';
  c.fillRect(13, 16, 4, 4);
  c.fillRect(18, 8, 4, 4);
  c.strokeStyle = '#0a0f20';
  c.strokeRect(0.5, 0.5, 31, 31);
}

export function createCyberTextures(scene: Phaser.Scene): void {
  make(scene, CTEX.circuit, 32, 32, circuitBody);
  make(scene, CTEX.circuitTop, 32, 32, (c) => {
    circuitBody(c);
    c.fillStyle = '#00e5ff';
    c.fillRect(0, 0, 32, 4);
    c.fillStyle = '#7df9ff';
    c.fillRect(0, 0, 32, 1);
    c.fillStyle = '#00e5ff55';
    c.fillRect(0, 4, 32, 2);
  });

  make(scene, CTEX.glitch, 32, 32, (c) => {
    c.fillStyle = '#ff2bd6';
    c.fillRect(0, 0, 32, 32);
    c.fillStyle = '#7a0f6a';
    c.fillRect(3, 3, 26, 26);
    c.fillStyle = '#ff7deb';
    for (let i = 0; i < 6; i++) c.fillRect(4 + ((i * 11) % 22), 5 + i * 4, 6 + (i % 3) * 3, 2);
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, 32, 2);
  });

  make(scene, CTEX.key, 24, 24, (c) => {
    c.fillStyle = '#ffe14d';
    c.beginPath();
    c.arc(8, 12, 6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#2b2200';
    c.beginPath();
    c.arc(8, 12, 2.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffe14d';
    c.fillRect(13, 10, 10, 4);
    c.fillRect(18, 14, 2, 4);
    c.fillRect(21, 14, 2, 3);
  });

  make(scene, CTEX.gate, 32, 32, (c) => {
    c.fillStyle = '#3a0a12';
    c.fillRect(0, 0, 32, 32);
    c.fillStyle = '#ff3355';
    for (let y = 0; y < 32; y += 8) c.fillRect(0, y, 32, 3);
    c.fillStyle = '#ff8899';
    c.fillRect(14, 0, 4, 32);
    c.strokeStyle = '#ffccd4';
    c.strokeRect(0.5, 0.5, 31, 31);
  });

  // Drone: 2 frames, 32x32 each (wings up / down).
  make(scene, CTEX.drone, 64, 32, (c) => {
    for (let f = 0; f < 2; f++) {
      const ox = f * 32;
      c.fillStyle = '#9dff57';
      c.fillRect(ox + 8, 10, 16, 14);
      c.fillStyle = '#4a9e1c';
      c.fillRect(ox + 8, 20, 16, 4);
      c.fillStyle = '#ffffff';
      c.fillRect(ox + 11, 13, 4, 4);
      c.fillRect(ox + 18, 13, 4, 4);
      c.fillStyle = '#ff2b2b';
      c.fillRect(ox + 12, 14, 2, 2);
      c.fillRect(ox + 19, 14, 2, 2);
      c.fillStyle = '#d8f7ff';
      const wy = f === 0 ? 4 : 8;
      c.fillRect(ox + 1, wy, 8, 4);
      c.fillRect(ox + 23, wy, 8, 4);
      c.fillStyle = '#9dff57';
      c.fillRect(ox + 10, 24, 2, 5);
      c.fillRect(ox + 20, 24, 2, 5);
    }
  });

  const flag = (on: boolean) => (c: Ctx) => {
    c.fillStyle = '#c7d2e8';
    c.fillRect(6, 4, 3, 60);
    c.fillStyle = on ? '#2bff88' : '#5b6785';
    c.beginPath();
    c.moveTo(9, 6);
    c.lineTo(28, 13);
    c.lineTo(9, 22);
    c.fill();
    c.fillStyle = on ? '#0b3d22' : '#2a3147';
    c.font = 'bold 7px monospace';
    c.fillText('git', 11, 16);
    c.fillStyle = '#3b4766';
    c.fillRect(1, 60, 14, 4);
  };
  make(scene, CTEX.flagOff, 32, 64, flag(false));
  make(scene, CTEX.flagOn, 32, 64, flag(true));

  make(scene, CTEX.duck, 32, 32, (c) => {
    c.fillStyle = '#ffd23f';
    c.beginPath();
    c.ellipse(15, 22, 11, 8, 0, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(20, 11, 7, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ff8c1a';
    c.fillRect(26, 11, 6, 3);
    c.fillStyle = '#111';
    c.fillRect(21, 8, 2, 2);
    // tiny headset
    c.strokeStyle = '#00e5ff';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(20, 11, 8, Math.PI * 1.1, Math.PI * 1.9);
    c.stroke();
    c.fillStyle = '#e0a800';
    c.beginPath();
    c.ellipse(11, 22, 5, 3, -0.4, 0, Math.PI * 2);
    c.fill();
  });

  make(scene, CTEX.pixel, 4, 4, (c) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, 4, 4);
  });

  const drone = scene.textures.get(CTEX.drone);
  if (drone.frameTotal <= 1) {
    drone.add(0, 0, 0, 0, 32, 32);
    drone.add(1, 0, 32, 0, 32, 32);
  }
}
