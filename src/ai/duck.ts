import { askLines } from '@/ai/client';

/**
 * AI Demo A + C: adaptive hints from the Debug Duck.
 *
 * The duck reads a small snapshot of how the player is doing (deaths, time,
 * last cause of death) and asks the model for short, specific hints. Every
 * path has a deterministic fallback, results are cached so a death-restart
 * loop never spams the gateway, and nothing here is awaited by the game loop.
 */

export type DeathCause = 'spikes' | 'fall' | 'enemy' | 'none';

export interface DuckContext {
  levelId: string;
  levelName: string;
  levelHint?: string;
  deaths: number;
  seconds: number;
  keysLeft: number;
  lastCause: DeathCause;
}

export type HintSource = 'ai' | 'offline' | 'pending';

const MAX_LINE = 90;

/** Clean model output: strip quotes/markdown, cap length and count. */
export function sanitizeLines(lines: string[], max = 3): string[] {
  return lines
    .map((l) =>
      l
        .replace(/[*_`"“”]/g, '')
        .replace(/^\s*(duck|debug duck)\s*:\s*/i, '')
        .trim(),
    )
    .filter((l) => l.length > 2)
    .map((l) => (l.length > MAX_LINE ? `${l.slice(0, MAX_LINE - 1).trimEnd()}…` : l))
    .slice(0, max);
}

/** Deterministic hints used offline and while the model is thinking. */
export function fallbackHints(ctx: DuckContext, authored: string[] = []): string[] {
  const lines: string[] = [];
  if (ctx.deaths === 0) {
    lines.push('Quack. I am the Debug Duck. Explain your problem to me.');
  } else if (ctx.deaths >= 5) {
    lines.push(`${ctx.deaths} crashes. Even good code needs a few runs.`);
  } else {
    lines.push(`Crash #${ctx.deaths} logged. Let's debug it.`);
  }
  switch (ctx.lastCause) {
    case 'spikes':
      lines.push('Those spikes are a hard-coded error. Jump earlier, hold longer.');
      break;
    case 'fall':
      lines.push('Fell out of bounds? Press SHIFT mid-air to dash across gaps.');
      break;
    case 'enemy':
      lines.push('Bugs die when you stomp them... or DASH straight through.');
      break;
    default:
      break;
  }
  if (ctx.keysLeft > 0) lines.push('Red walls are firewalls. Find the yellow decrypt key.');
  lines.push(...authored);
  if (ctx.deaths >= 3) lines.push('Green flags are git commits. Touch one to save progress.');
  return sanitizeLines(lines, 4);
}

export function duckPrompt(ctx: DuckContext): string {
  return [
    'You are the Debug Duck, a witty rubber duck helping a player in "Decodify",',
    'a 2D platformer set inside a crashing computer. The hero is a tiny program.',
    `Level: "${ctx.levelName}". Designer note: ${ctx.levelHint ?? 'none'}.`,
    `Player stats: ${ctx.deaths} deaths, ${Math.round(ctx.seconds)}s in level,`,
    `last death cause: ${ctx.lastCause}, locked firewalls remaining: ${ctx.keysLeft}.`,
    'Mechanics: SHIFT/X = dash (kills bugs), green flag = checkpoint,',
    'yellow key opens red firewall, pink glitch blocks blink in and out.',
    'Write exactly 3 short hint lines (max 12 words each), funny programmer jokes allowed,',
    'specific to the stats above. No numbering, no quotes.',
  ].join(' ');
}

const cache = new Map<string, string[]>();
const inflight = new Set<string>();

function cacheKey(ctx: DuckContext): string {
  const bucket = ctx.deaths === 0 ? 0 : ctx.deaths < 3 ? 1 : ctx.deaths < 6 ? 2 : 3;
  return `${ctx.levelId}|${bucket}|${ctx.lastCause}|${ctx.keysLeft > 0}`;
}

/** Is an AI gateway plausibly configured? (dev proxy or explicit env URL) */
function aiEnabled(): boolean {
  try {
    const env = import.meta.env as Record<string, unknown> | undefined;
    if (env?.VITE_AI_DISABLED === 'true') return false;
    return Boolean(env?.DEV || env?.VITE_AI_BASE_URL);
  } catch {
    return false;
  }
}

/**
 * Returns lines to use right now, and calls `onUpdate` later if the model
 * answers. Never throws, never blocks.
 */
export function requestDuckHints(
  ctx: DuckContext,
  authored: string[],
  onUpdate: (lines: string[], source: HintSource) => void,
  ask: (prompt: string) => Promise<string[] | null> = askLines,
): { lines: string[]; source: HintSource } {
  const offline = fallbackHints(ctx, authored);
  const key = cacheKey(ctx);
  const cached = cache.get(key);
  if (cached) return { lines: cached, source: 'ai' };
  if (!aiEnabled() && ask === askLines) return { lines: offline, source: 'offline' };

  if (!inflight.has(key)) {
    inflight.add(key);
    void ask(duckPrompt(ctx))
      .then((reply) => {
        const lines = reply ? sanitizeLines(reply) : [];
        if (lines.length > 0) {
          cache.set(key, lines);
          onUpdate(lines, 'ai');
        } else {
          onUpdate(offline, 'offline');
        }
      })
      .catch(() => onUpdate(offline, 'offline'))
      .finally(() => inflight.delete(key));
  }
  return { lines: offline, source: 'pending' };
}

/** Tests only. */
export function clearDuckCache(): void {
  cache.clear();
  inflight.clear();
}
