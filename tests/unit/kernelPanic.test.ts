import { afterEach, describe, expect, it } from 'vitest';
import {
  clearDuckCache,
  duckPrompt,
  fallbackHints,
  requestDuckHints,
  sanitizeLines,
  type DuckContext,
} from '@/ai/duck';
import { buildFuzzLevel, generateFuzzLevel, isFuzzBrief, offlineBrief, rng } from '@/ai/fuzz';
import { glitchSolidAt } from '@/utils/glitch';
import { validateLevel } from '@/utils/validateLevel';
import { WORLDS } from '@/levels/worlds';

const ctx = (over: Partial<DuckContext> = {}): DuckContext => ({
  levelId: '2-1',
  levelName: 'Boot Sequence',
  deaths: 0,
  seconds: 12,
  keysLeft: 0,
  lastCause: 'none',
  ...over,
});

describe('glitch block timing', () => {
  it('is solid for the on-portion of the cycle and warns before vanishing', () => {
    expect(glitchSolidAt(0, 1000, 0, 0.6)).toEqual({ solid: true, warning: false });
    expect(glitchSolidAt(500, 1000, 0, 0.6)).toEqual({ solid: true, warning: true });
    expect(glitchSolidAt(700, 1000, 0, 0.6).solid).toBe(false);
  });

  it('handles negative offsets (waves) without NaN', () => {
    const s = glitchSolidAt(100, 1000, -2200, 0.6);
    expect(typeof s.solid).toBe('boolean');
    expect(glitchSolidAt(0, 1000, -200, 0.6).solid).toBe(false);
  });
});

describe('Debug Duck hints', () => {
  afterEach(() => clearDuckCache());

  it('gives cause-specific offline hints', () => {
    expect(fallbackHints(ctx({ deaths: 2, lastCause: 'fall' })).join(' ')).toMatch(/dash/i);
    expect(fallbackHints(ctx({ deaths: 1, lastCause: 'spikes' })).join(' ')).toMatch(/spike/i);
    expect(fallbackHints(ctx({ keysLeft: 1 })).join(' ')).toMatch(/key/i);
  });

  it('sanitizes model output', () => {
    const lines = sanitizeLines(['**Duck: "Jump!"**', '', 'x'.repeat(200), 'a', 'four', 'five']);
    expect(lines[0]).toBe('Jump!');
    expect(lines[1].length).toBeLessThanOrEqual(90);
    expect(lines.length).toBe(3);
  });

  it('includes player stats in the prompt', () => {
    const p = duckPrompt(ctx({ deaths: 4, lastCause: 'enemy' }));
    expect(p).toContain('4 deaths');
    expect(p).toContain('enemy');
  });

  it('falls back cleanly when the AI is offline', async () => {
    const updates: string[] = [];
    const res = requestDuckHints(
      ctx(),
      [],
      (_l, src) => updates.push(src),
      async () => null,
    );
    expect(res.source).toBe('pending');
    expect(res.lines.length).toBeGreaterThan(0);
    await new Promise((r) => setTimeout(r, 0));
    expect(updates).toEqual(['offline']);
  });

  it('uses and caches AI lines when available', async () => {
    let calls = 0;
    const ask = async () => {
      calls += 1;
      return ['Dash earlier, friend.', 'Bugs fear the dash.'];
    };
    const got: string[][] = [];
    requestDuckHints(ctx(), [], (l) => got.push(l), ask);
    await new Promise((r) => setTimeout(r, 0));
    expect(got[0]).toEqual(['Dash earlier, friend.', 'Bugs fear the dash.']);
    const second = requestDuckHints(ctx(), [], () => undefined, ask);
    expect(second.source).toBe('ai');
    expect(calls).toBe(1);
  });

  it('survives a throwing AI call', async () => {
    const updates: string[] = [];
    requestDuckHints(
      ctx({ deaths: 9 }),
      [],
      (_l, s) => updates.push(s),
      () => Promise.reject(new Error('boom')),
    );
    await new Promise((r) => setTimeout(r, 0));
    expect(updates).toEqual(['offline']);
  });
});

describe('Fuzz level generator', () => {
  it('rng is deterministic', () => {
    const a = rng(42);
    const b = rng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('produces a valid level for 300 random seeds and briefs', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const level = generateFuzzLevel(offlineBrief(seed), seed);
      const { errors } = validateLevel(level, `fuzz-${seed}`);
      expect(errors, `seed ${seed}`).toEqual([]);
      expect(level.map.every((row) => row.length === level.map[0].length)).toBe(true);
    }
  });

  it('every gate has a matching key', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const level = generateFuzzLevel({ ...offlineBrief(seed), firewall: true }, seed);
      const gates = (level.objects ?? []).filter((o) => o.type === 'gate');
      const keys = (level.objects ?? []).filter((o) => o.type === 'key');
      if (gates.length > 0) expect(keys.length).toBeGreaterThan(0);
    }
  });

  it('rejects malformed AI briefs', () => {
    expect(
      isFuzzBrief({
        name: 'x',
        difficulty: 2,
        glitch: true,
        drones: false,
        firewall: false,
        tagline: 'hi',
      }),
    ).toBe(true);
    expect(
      isFuzzBrief({
        name: 'x',
        difficulty: 7,
        glitch: true,
        drones: false,
        firewall: false,
        tagline: 'hi',
      }),
    ).toBe(false);
    expect(isFuzzBrief({ name: '', difficulty: 1 })).toBe(false);
    expect(isFuzzBrief(null)).toBe(false);
  });

  it('builds offline without touching the network', async () => {
    const { level, source } = await buildFuzzLevel(7, false);
    expect(source).toBe('offline');
    expect(validateLevel(level).errors).toEqual([]);
  });
});

describe('Kernel Panic world', () => {
  it('ships three new validated levels with the new mechanics', () => {
    const world = WORLDS.find((w) => w.name === 'Kernel Panic');
    expect(world?.levels.map((l) => l.id)).toEqual(['2-1', '2-2', '2-3']);
    const types = new Set(world?.levels.flatMap((l) => (l.objects ?? []).map((o) => o.type)));
    for (const t of ['checkpoint', 'block.glitch', 'key', 'gate', 'enemy.drone', 'npc.duck']) {
      expect(types.has(t), t).toBe(true);
    }
  });
});
