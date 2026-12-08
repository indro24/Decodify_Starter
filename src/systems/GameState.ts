import { bus } from '@/core/EventBus';

/** Kernel Panic levels are longer, so a run gets 5 lives (checkpoints keep progress). */
export const MAX_LIVES = 5;
import type { DeathCause } from '@/ai/duck';

/**
 * Run state that must survive a scene restart: lives, coins, score.
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run.
 */
class GameState {
  lives = MAX_LIVES;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  currentLevelId = '';

  /* --- Kernel Panic additions: survive death-restarts within one level --- */
  /** Deaths in the current level (feeds the Debug Duck). */
  levelDeaths = 0;
  /** Time spent in the current level, ms (speedrun timer). */
  levelTimeMs = 0;
  lastCause: DeathCause = 'none';
  /** Last committed checkpoint in this level, in pixels. */
  checkpoint: { x: number; y: number } | null = null;
  /** Ids of pickups (coins, keys) already taken before the last checkpoint. */
  pickups = new Set<string>();
  /** Ids of pickups taken since the last checkpoint (lost on death). */
  pendingPickups = new Set<string>();

  startRun(levelId: string): void {
    this.lives = MAX_LIVES;
    this.coins = 0;
    this.score = 0;
    this.startLevel(levelId);
  }

  /** Entering a new level keeps lives/score, resets per-level counters. */
  startLevel(levelId: string): void {
    this.currentLevelId = levelId;
    this.levelCoins = 0;
    this.levelDeaths = 0;
    this.levelTimeMs = 0;
    this.lastCause = 'none';
    this.checkpoint = null;
    this.pickups.clear();
    this.pendingPickups.clear();
  }

  /** Record a death; pickups since the last checkpoint respawn. */
  recordDeath(cause: DeathCause): void {
    this.levelDeaths += 1;
    this.lastCause = cause;
    this.pendingPickups.clear();
    bus.emit('deaths:changed', { deaths: this.levelDeaths });
  }

  /** Reaching a checkpoint makes every pickup so far permanent. */
  commit(x: number, y: number): void {
    this.checkpoint = { x, y };
    for (const id of this.pendingPickups) this.pickups.add(id);
    this.pendingPickups.clear();
  }

  hasPickup(id: string): boolean {
    return this.pickups.has(id);
  }

  takePickup(id: string): void {
    this.pendingPickups.add(id);
  }

  addCoin(): void {
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(10);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addScore(points: number): void {
    this.score += points;
    bus.emit('score:changed', { score: this.score });
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  reset(): void {
    this.lives = MAX_LIVES;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.currentLevelId = '';
    this.levelDeaths = 0;
    this.levelTimeMs = 0;
    this.lastCause = 'none';
    this.checkpoint = null;
    this.pickups.clear();
    this.pendingPickups.clear();
  }
}

export const gameState = new GameState();
