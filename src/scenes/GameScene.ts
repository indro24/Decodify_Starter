import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { resolveTheme } from '@/config/theme';
import { createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { TEX } from '@/core/textures';
import { createPlayer } from '@/content/player';
import type { Coin } from '@/entities/Coin';
import type { Enemy } from '@/entities/Enemy';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { Player } from '@/entities/Player';
import type { Spring } from '@/entities/Spring';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { save } from '@/systems/SaveManager';
import { TuningPanel } from '@/ui/TuningPanel';
import type { LevelDef, RunResult } from '@/types';
import { sfx } from '@/core/sfx';
import { Bit } from '@/content/player';
import type { Checkpoint } from '@/entities/Checkpoint';
import type { FirewallGate } from '@/entities/FirewallGate';
import type { KeyShard } from '@/entities/KeyShard';
import type { DeathCause, DuckContext } from '@/ai/duck';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
  checkpoints: Phaser.Physics.Arcade.StaticGroup;
  glitch: Phaser.Physics.Arcade.StaticGroup;
  keys: Phaser.Physics.Arcade.Group;
  gates: Phaser.Physics.Arcade.StaticGroup;
}

interface GameSceneData {
  levelId?: string;
  /** True when restarting after a death: keep checkpoint and level stats. */
  respawn?: boolean;
}

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, hurt, bounce, finish).
 *
 * Deliberately flat — you can read it top to bottom. Systems live in
 * `src/systems` so this file stays about *rules*, not plumbing.
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;

  private finished = false;
  private dying = false;
  private tuning?: TuningPanel;
  /** Last-seen platform positions, so we can compute their per-frame motion. */
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.platformPrev.clear();
    if (!data.respawn || gameState.currentLevelId !== def.id) gameState.startLevel(def.id);
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;

    const theme = resolveTheme(def.theme);
    createBackground(this, theme, (def.map[0]?.length ?? 0) * GAME.TILE_SIZE);

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
      checkpoints: this.physics.add.staticGroup(),
      glitch: this.physics.add.staticGroup(),
      keys: this.physics.add.group({ allowGravity: false }),
      gates: this.physics.add.staticGroup(),
    };

    this.level = new LevelManager(this, def);
    this.level.build();

    this.restorePickups();

    let spawn = this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    const cp = gameState.checkpoint;
    if (cp) {
      spawn = { x: cp.x, y: cp.y - 8 };
      for (const child of this.groups.checkpoints.getChildren()) {
        const flag = child as Checkpoint;
        if (Math.abs(flag.x - cp.x) < 2) flag.setCommitted(false);
      }
    }
    this.player = createPlayer(this, spawn.x, spawn.y);

    this.setupCamera();
    this.setupCollisions();

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id });
    this.scene.bringToTop(SCENES.HUD);

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });

    this.bindKeys();

    this.events.once('shutdown', () => {
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    // Live-tunable gravity.
    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying) return;

    gameState.levelTimeMs += delta;
    this.player.update(time, delta);
    this.carryRiders();

    if (this.player.y > this.level.heightPx + 120) this.killPlayer('fall');
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT));
    cam.startFollow(this.player, true, 0.14, 0.14);
    cam.setDeadzone(150, 90);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(this.player, this.level.oneways);
    this.physics.add.collider(this.player, this.groups.platforms);

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.killPlayer('spikes');
    });

    this.physics.add.collider(this.player, this.groups.glitch);
    this.physics.add.collider(this.player, this.groups.gates);
    this.physics.add.collider(this.groups.enemies, this.groups.glitch);
    this.physics.add.collider(this.groups.enemies, this.groups.gates);

    this.physics.add.overlap(this.player, this.groups.keys, (_p, object) => {
      this.handleKey(object as KeyShard);
    });

    this.physics.add.overlap(this.player, this.groups.checkpoints, (_p, object) => {
      this.handleCheckpoint(object as Checkpoint);
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      (object as Npc).talk(this.time.now);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.finished) this.scene.restart({ levelId: this.levelDef.id });
    });
    this.input.keyboard?.on('keydown-M', () => {
      bus.emit('toast', { text: sfx.toggleMute() ? 'Sound off (M)' : 'Sound on (M)' });
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this);
      this.tuning.toggle();
    });
  }

  /* ------------------------------------------------------- interaction */

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    gameState.addCoin();
    gameState.takePickup(String(coin.getData('pid')));
    sfx.coin();
    this.burst(coin.x, coin.y, 0xffd166, 6);
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive) return;

    const player = this.player;
    const stomping = player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 18;

    if (player.isDashing) {
      // Overclock Dash: plough straight through bugs and get the dash back.
      enemy.kill();
      if (player instanceof Bit) player.refillDash();
      gameState.addScore(enemy.points + 50);
      this.burst(enemy.x, enemy.y, 0x00e5ff, 12);
      this.hitstop(60);
      this.cameras.main.shake(90, 0.005);
      sfx.stomp();
      return;
    }

    if (stomping) {
      sfx.stomp();
      this.hitstop(40);
      enemy.kill();
      player.bounce();
      gameState.addScore(enemy.points);
      this.burst(enemy.x, enemy.y, 0x9a6cff, 8);
      this.cameras.main.shake(70, 0.0035);
      return;
    }

    if (!player.hurt(enemy.x, this.time.now)) return;
    sfx.hurt();
    gameState.lastCause = 'enemy';
    this.burst(player.x, player.y, 0xff6b6b, 5);
    if (!gameState.loseLife()) this.gameOver();
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    // Only launch when not already travelling upward: avoids re-triggering.
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    sfx.spring();
    this.burst(spring.x, spring.y - 8, 0xff8ba5, 6);
  }

  /* ------------------------------------------------------------- state */

  private killPlayer(cause: DeathCause = 'fall'): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    this.player.kill();
    gameState.recordDeath(cause);
    sfx.death();
    const alive = gameState.loseLife();
    this.cameras.main.shake(140, 0.009);
    this.burst(this.player.x, this.player.y, 0xff2bd6, 14);

    this.time.delayedCall(780, () => {
      if (alive) this.scene.restart({ levelId: this.levelDef.id, respawn: true });
      else this.gameOver();
    });
  }

  /* ------------------------------------------------- kernel panic rules */

  /** Snapshot for the Debug Duck's adaptive hints. */
  duckContext(): DuckContext {
    const gates = (this.levelDef?.objects ?? []).filter((o) => o.type === 'gate').length;
    const keysTaken = [...gameState.pickups].filter((id) => id.startsWith('key@')).length;
    return {
      levelId: this.levelDef?.id ?? '',
      levelName: this.levelDef?.name ?? '',
      levelHint: this.levelDef?.hint,
      deaths: gameState.levelDeaths,
      seconds: gameState.levelTimeMs / 1000,
      keysLeft: Math.max(0, gates - keysTaken),
      lastCause: gameState.lastCause,
    };
  }

  /** After a respawn, keep coins/keys collected before the last checkpoint. */
  private restorePickups(): void {
    for (const child of [...this.groups.coins.getChildren()]) {
      const coin = child as Coin;
      const id = `coin@${Math.round(coin.x)},${Math.round(coin.y)}`;
      coin.setData('pid', id);
      if (gameState.hasPickup(id)) coin.destroy();
    }
    for (const child of [...this.groups.keys.getChildren()]) {
      const key = child as KeyShard;
      if (gameState.hasPickup(key.id)) {
        this.openGates(key.channel, true);
        key.destroy();
      }
    }
    this.emitKeys();
  }

  private handleKey(key: KeyShard): void {
    if (!key.collect()) return;
    gameState.takePickup(key.id);
    sfx.key();
    this.burst(key.x, key.y, 0xffe14d, 12);
    this.openGates(key.channel, false);
    bus.emit('toast', { text: 'Decrypt key acquired: firewall disabled!' });
    this.emitKeys();
  }

  private openGates(channel: string, instant: boolean): void {
    let opened = false;
    for (const child of this.groups.gates.getChildren()) {
      const gate = child as FirewallGate;
      if (gate.channel === channel && !gate.opened) {
        gate.open(instant);
        opened = true;
      }
    }
    if (opened && !instant) {
      this.time.delayedCall(150, () => sfx.gate());
      this.cameras.main.shake(200, 0.004);
    }
  }

  private emitKeys(): void {
    const total = this.groups.gates.getChildren().length;
    const held = this.groups.gates.getChildren().filter((g) => (g as FirewallGate).opened).length;
    bus.emit('keys:changed', { held, total });
  }

  private handleCheckpoint(flag: Checkpoint): void {
    if (flag.active_) return;
    flag.setCommitted(true);
    gameState.commit(flag.x, flag.y - 32);
    sfx.checkpoint();
    this.burst(flag.x, flag.y - 48, 0x2bff88, 14);
    bus.emit('toast', { text: 'git commit -m "checkpoint"   ✔ progress saved' });
  }

  /** A tiny freeze-frame on impact. Sells hits. */
  private hitstop(ms: number): void {
    this.physics.world.pause();
    this.time.delayedCall(ms, () => this.physics.world.resume());
  }

  private gameOver(): void {
    if (this.finished) return;
    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;

    save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.score,
    });

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.score,
      lives: gameState.lives,
    });

    this.burst(this.player.x, this.player.y - 24, 0x7ef2d0, 18);
    sfx.win();
    this.cameras.main.flash(180, 255, 255, 255);

    this.time.delayedCall(550, () => this.finishRun('complete'));
  }

  private finishRun(outcome: RunResult['outcome']): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  private pauseGame(): void {
    if (this.finished || this.dying) return;
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  /**
   * Carry whoever stands on a moving platform by its per-frame motion.
   *
   * We cannot use `platform.body.deltaX()` here: Arcade resets its delta after
   * the physics step, so by the time the scene's `update` runs it is always 0.
   * Instead we remember where each platform was last frame and move the rider
   * by the difference.
   */
  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------------ effects */

  private burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
