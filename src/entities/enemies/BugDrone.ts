import { Enemy } from '@/entities/Enemy';
import { CTEX } from '@/core/cyberTextures';
import type { GameScene } from '@/scenes/GameScene';

export interface DroneOptions {
  /** Horizontal patrol range in tiles (each side). */
  range?: number;
  /** Vertical bob in pixels. */
  bob?: number;
  /** Patrol speed multiplier. */
  speed?: number;
}

/**
 * A flying bug. Ignores gravity and walls, patrols in a figure-of-eight and
 * swoops toward the player when they get close. Stomp it or dash through it.
 */
export class BugDrone extends Enemy {
  private readonly homeX: number;
  private readonly homeY: number;
  private readonly range: number;
  private readonly bob: number;
  private readonly rate: number;
  private swoop = 0;

  constructor(scene: GameScene, x: number, y: number, options: DroneOptions = {}) {
    super(scene, x, y, CTEX.drone, 0);
    this.homeX = x;
    this.homeY = y;
    this.range = (options.range ?? 3) * 32;
    this.bob = options.bob ?? 18;
    this.rate = options.speed ?? 1;
    this.points = 200;
    scene.groups.enemies.add(this);
    // Configure after joining the group (groups reset body defaults).
    this.body.setAllowGravity(false);
    this.body.moves = false;
    this.body.customSeparateX = true;
    this.body.customSeparateY = true;
    this.body.setSize(22, 18);
    this.body.setOffset(5, 8);
  }

  protected tick(time: number): void {
    const t = (time / 1000) * this.rate;
    const scene = this.scene as GameScene;
    const player = scene.player;
    const near = player && !player.dead && Math.abs(player.x - this.x) < 130 && player.y > this.y;
    this.swoop += ((near ? 1 : 0) - this.swoop) * 0.05;

    const px = this.homeX + Math.sin(t) * this.range;
    const py = this.homeY + Math.sin(t * 2) * this.bob + this.swoop * 40;
    this.setFlipX(Math.cos(t) > 0);
    this.x = px;
    this.y = py;
    this.setFrame(Math.floor(time / 90) % 2);
  }
}
