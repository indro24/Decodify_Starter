import { registerEntity } from '@/core/Registry';
import { Coin } from '@/entities/Coin';
import { Goal } from '@/entities/Goal';
import { MovingPlatform } from '@/entities/MovingPlatform';
import { Npc } from '@/entities/Npc';
import { Walker } from '@/entities/enemies/Walker';
import { BugDrone } from '@/entities/enemies/BugDrone';
import { Checkpoint } from '@/entities/Checkpoint';
import { DebugDuck } from '@/entities/DebugDuck';
import { FirewallGate } from '@/entities/FirewallGate';
import { GlitchBlock } from '@/entities/GlitchBlock';
import { KeyShard } from '@/entities/KeyShard';

/**
 * ┌──────────────────────────────────────────────────────────────────┐
 * │  YOUR GAME LIVES HERE                                            │
 * └──────────────────────────────────────────────────────────────────┘
 *
 * Every object in a level JSON is created by a factory registered below.
 * `"type": "coin"` in JSON -> the coin factory -> `new Coin(...)`.
 *
 * The built-ins are registered first. Add your own in the PARTICIPANT ZONE.
 *
 * The factory receives pixel coordinates (the level loader has already
 * converted the tile position for you).
 */

/* ------------------------------------------------------------ built-ins */

registerEntity('coin', (scene, spec) => new Coin(scene, spec.x, spec.y));

registerEntity('enemy.walker', (scene, spec) => new Walker(scene, spec.x, spec.y));

registerEntity('goal', (scene, spec) => new Goal(scene, spec.x, spec.y));

registerEntity('platform.moving', (scene, spec) => {
  return new MovingPlatform(scene, spec.x, spec.y, {
    dx: Number(spec.dx ?? 0),
    dy: Number(spec.dy ?? 0),
    speed: Number(spec.speed ?? 80),
  });
});

registerEntity('npc.keeper', (scene, spec) => {
  return new Npc(scene, spec.x, spec.y, {
    name: String(spec.name ?? 'Keeper'),
    lines: Array.isArray(spec.lines) ? spec.lines.map(String) : [],
    // Optional: `"texture": "npc-smith"` in level JSON after preloading
    // `assets/npc-smith.png`. See docs/CHARACTERS.md.
    texture: typeof spec.texture === 'string' ? spec.texture : undefined,
  });
});

/* ------------------------------------------------- PARTICIPANT ZONE ___ */

// TODO(workshop): register your NPC here (challenge 1).
// TODO(workshop): register your enemy here (challenge 2).
// TODO(workshop): register your collectible here (challenge 6).
//
// One line each. The walkthroughs are in docs/CHALLENGES.md.
//
// Pattern:
//   import { MyThing } from '@/entities/MyThing';
//   registerEntity('my.thing', (scene, spec) => new MyThing(scene, spec.x, spec.y));

/**
 * A second NPC type. Copy this pattern for your own characters.
 *
 *   import { Npc } from '@/entities/Npc';
 *
 *   registerEntity('npc.smith', (scene, spec) =>
 *     new Npc(scene, spec.x, spec.y, {
 *       name: 'Smith',
 *       lines: ['I fix things.', 'Mostly things I broke.'],
 *     }),
 *   );
 *
 * Then in any level JSON:
 *
 *   { "type": "npc.smith", "x": 12, "y": 13 }
 */

/**
 * Your first enemy. Copy `Walker` (src/entities/enemies/Walker.ts) to a new
 * file, change how it moves, then register it here.
 *
 *   import { MySlime } from '@/entities/enemies/MySlime';
 *   registerEntity('enemy.slime', (scene, spec) => new MySlime(scene, spec.x, spec.y));
 */

/* ---------------------------------------- KERNEL PANIC: our own cast ___ */

registerEntity('checkpoint', (scene, spec) => new Checkpoint(scene, spec.x, spec.y));

registerEntity('block.glitch', (scene, spec) => {
  return new GlitchBlock(scene, spec.x, spec.y, {
    period: num(spec.period, 2400),
    offset: num(spec.offset, 0),
    on: num(spec.on, 0.6),
  });
});

registerEntity(
  'key',
  (scene, spec) => new KeyShard(scene, spec.x, spec.y, String(spec.channel ?? 'a')),
);

registerEntity(
  'gate',
  (scene, spec) =>
    new FirewallGate(scene, spec.x, spec.y, num(spec.h, 3), String(spec.channel ?? 'a')),
);

registerEntity('enemy.drone', (scene, spec) => {
  return new BugDrone(scene, spec.x, spec.y, {
    range: num(spec.range, 3),
    bob: num(spec.bob, 18),
    speed: num(spec.speed, 1),
  });
});

registerEntity('npc.duck', (scene, spec) => {
  const lines = Array.isArray(spec.lines) ? spec.lines.map(String) : [];
  return new DebugDuck(scene, spec.x, spec.y, lines, scene.duckContext());
});

function num(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

// Nothing else needed: importing this file runs the registrations.
