import { askJson } from '@/ai/client';
import { validateLevel } from '@/utils/validateLevel';
import type { LevelDef, SpawnSpec } from '@/types';

/**
 * AI Demo B: "Fuzz Test" procedural levels.
 *
 * The model never writes raw tiles. It only picks a small, schema-checked
 * design brief (name, difficulty, which mechanics to use). A deterministic,
 * seeded generator turns that brief into a map, and `validateLevel` must pass
 * before the level is registered. Offline, the brief comes from the seed.
 */

export interface FuzzBrief {
  name: string;
  difficulty: 1 | 2 | 3;
  glitch: boolean;
  drones: boolean;
  firewall: boolean;
  tagline: string;
}

export const FUZZ_LEVEL_ID = 'fuzz';

export function isFuzzBrief(value: unknown): value is FuzzBrief {
  const v = value as Partial<FuzzBrief> | null;
  return (
    !!v &&
    typeof v.name === 'string' &&
    v.name.trim().length > 0 &&
    v.name.length <= 40 &&
    (v.difficulty === 1 || v.difficulty === 2 || v.difficulty === 3) &&
    typeof v.glitch === 'boolean' &&
    typeof v.drones === 'boolean' &&
    typeof v.firewall === 'boolean' &&
    typeof v.tagline === 'string' &&
    v.tagline.length <= 120
  );
}

/** Small deterministic PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NAMES = [
  'Segfault Sprint',
  'Null Pointer Plains',
  'Heap Overflow',
  'Race Condition',
  'Stack Smash',
  'Memory Leak Lane',
];
const TAGS = [
  'Random bytes, real danger.',
  'Generated fresh. Tested never.',
  'Every run is a new bug.',
];

export function offlineBrief(seed: number): FuzzBrief {
  const r = rng(seed);
  return {
    name: NAMES[Math.floor(r() * NAMES.length)] ?? NAMES[0],
    difficulty: (1 + Math.floor(r() * 3)) as 1 | 2 | 3,
    glitch: r() > 0.3,
    drones: r() > 0.3,
    firewall: r() > 0.5,
    tagline: TAGS[Math.floor(r() * TAGS.length)] ?? TAGS[0],
  };
}

const W = 84;
const H = 17;
const FLOOR = 15;

/** Build a playable level from a brief + seed. Pure and deterministic. */
export function generateFuzzLevel(brief: FuzzBrief, seed: number): LevelDef {
  const r = rng(seed * 7919 + brief.difficulty);
  const grid: string[][] = Array.from({ length: H }, () => Array.from({ length: W }, () => '.'));
  const objects: SpawnSpec[] = [];
  const set = (x: number, y: number, c: string) => {
    if (x >= 0 && x < W && y >= 0 && y < H) grid[y][x] = c;
  };

  // Floor with gaps.
  for (let x = 0; x < W; x++) {
    set(x, FLOOR, '#');
    set(x, FLOOR + 1, '#');
  }
  const maxGap = 2 + brief.difficulty; // 3..5 tiles; dash covers the widest
  let x = 9;
  let gateAt = -1;
  let keyPlaced = false;
  let checkpointPlaced = false;
  while (x < W - 12) {
    const kind = r();
    if (kind < 0.45) {
      // Gap, optionally bridged by glitch blocks.
      const gap = 2 + Math.floor(r() * (maxGap - 1));
      for (let i = 0; i < gap; i++) {
        set(x + i, FLOOR, '.');
        set(x + i, FLOOR + 1, '.');
      }
      if (brief.glitch && gap >= 4) {
        for (let i = 1; i < gap - 1; i++) {
          objects.push({
            type: 'block.glitch',
            x: x + i,
            y: FLOOR - 1,
            period: 2600,
            offset: i * 250,
            on: 0.65,
          });
        }
      }
      objects.push({ type: 'coin', x: x + Math.floor(gap / 2), y: FLOOR - 3 });
      x += gap + 3;
    } else if (kind < 0.65) {
      // Spike strip with a platform above.
      const len = 1 + Math.floor(r() * brief.difficulty);
      for (let i = 0; i < len; i++) set(x + i, FLOOR - 1, '^');
      for (let i = -1; i <= len; i++) set(x + i, FLOOR - 5, '=');
      objects.push({ type: 'coin', x: x, y: FLOOR - 6 });
      x += len + 4;
    } else if (kind < 0.85) {
      // Raised step.
      const h = 1 + Math.floor(r() * 2);
      const len = 4 + Math.floor(r() * 4);
      for (let i = 0; i < len; i++) for (let k = 1; k <= h; k++) set(x + i, FLOOR - k, '#');
      if (brief.drones)
        objects.push({
          type: 'enemy.drone',
          x: x + Math.floor(len / 2),
          y: FLOOR - h - 4,
          range: 2,
        });
      else objects.push({ type: 'enemy.walker', x: x + Math.floor(len / 2), y: FLOOR - h - 1 });
      x += len + 2;
    } else {
      objects.push({ type: 'enemy.walker', x: x + 2, y: FLOOR - 1 });
      objects.push({ type: 'coin', x: x + 1, y: FLOOR - 2 });
      x += 6;
    }

    if (!checkpointPlaced && x > W / 2) {
      // Make sure the checkpoint stands on solid, clear floor.
      for (let i = 0; i < 3; i++) {
        set(x + i, FLOOR, '#');
        set(x + i, FLOOR + 1, '#');
        set(x + i, FLOOR - 1, '.');
      }
      objects.push({ type: 'checkpoint', x: x + 1, y: FLOOR - 1 });
      checkpointPlaced = true;
      x += 4;
    }
    if (brief.firewall && !keyPlaced && x > W * 0.3) {
      objects.push({ type: 'key', x: x - 1, y: FLOOR - 4, channel: 'f' });
      keyPlaced = true;
      gateAt = W - 9;
    }
  }

  // Safe start and finish pads.
  for (let i = 0; i < 9; i++) {
    for (let y = 0; y < FLOOR; y++) set(i, y, '.');
    set(i, FLOOR, '#');
    set(i, FLOOR + 1, '#');
  }
  for (let i = W - 12; i < W; i++) {
    for (let y = 0; y < FLOOR; y++) set(i, y, '.');
    set(i, FLOOR, '#');
    set(i, FLOOR + 1, '#');
  }
  if (gateAt > 0) objects.push({ type: 'gate', x: gateAt, y: FLOOR - 4, h: 4, channel: 'f' });
  objects.push({ type: 'goal', x: W - 4, y: FLOOR - 1 });
  objects.push({
    type: 'npc.duck',
    x: 4,
    y: FLOOR - 1,
    lines: [brief.tagline, 'This level was fuzz-generated. I have not tested it either.'],
  });

  return {
    id: FUZZ_LEVEL_ID,
    world: 99,
    name: `FUZZ: ${brief.name}`,
    theme: 'kernel',
    playerStart: { x: 2, y: FLOOR - 2 },
    legend: { '#': 'solid', '=': 'oneway', '^': 'spike', S: 'spring' },
    map: grid.map((row) => row.join('')),
    objects,
    hint: `${brief.tagline} (difficulty ${brief.difficulty})`,
  };
}

/** Always returns a valid level: AI brief if available, else seeded brief. */
export async function buildFuzzLevel(
  seed: number,
  useAi: boolean,
): Promise<{ level: LevelDef; source: 'ai' | 'offline' }> {
  let brief: FuzzBrief | null = null;
  if (useAi) {
    brief = await askJson(
      'Design a level brief for "Decodify", a platformer inside a crashing computer. ' +
        'Return JSON {"name": string (computer-bug pun, <= 24 chars), "difficulty": 1|2|3, ' +
        '"glitch": boolean, "drones": boolean, "firewall": boolean, "tagline": string (<= 60 chars)}.',
      isFuzzBrief,
    );
  }
  const source = brief ? 'ai' : 'offline';
  const level = generateFuzzLevel(brief ?? offlineBrief(seed), seed);
  if (validateLevel(level).errors.length === 0) return { level, source };
  // Should never happen (tested), but stay safe.
  return { level: generateFuzzLevel(offlineBrief(1), 1), source: 'offline' };
}
