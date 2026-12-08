# Decodify: Kernel Panic

> **Decode December 2026 · Online Preliminary** · Team: **NecroPolis** · Members: Indronil Bhattacherjee, Topon Chandro Ray, Tuhin Kumar Datta, Md Anik Hasan

**Decodify: Kernel Panic** turns the 2-level Decodify starter into a short, complete platformer with its own world, story, mechanics, sound and two AI features.

You are **Bit**, a tiny program trapped inside a computer that is crashing. Run, jump and **overclock-dash** through three corrupted levels, past flickering memory blocks, firewalls and bug drones, to reach the kernel core and restart the machine. A rubber **Debug Duck** watches how you play and gives you hints, live from an AI model when one is available and from built-in rules when it isn't.

![Kernel Panic world](docs/images/kernel-panic.png)

## Quick start

```bash
npm install
npm run dev        # open the printed URL, press Enter twice
npm run check      # identity + secret scan + validate + typecheck + tests + build
```

On Windows PowerShell use `npm.cmd install`, `npm.cmd run dev`, `npm.cmd run check`.

**Judges:** on Level Select press **`U`** to unlock every level, then **`3`, `4`, `5`** jump straight to the new Kernel Panic levels. Press **`F`** for an AI fuzz level.

## What we added (change summary)

### New levels: World 2 "Kernel Panic" (R3)

| Level | Name | Theme | What it teaches |
| :--- | :--- | :--- | :--- |
| 2-1 | **Boot Sequence** | `kernel` (cyan circuit) | Dash over a 6-tile gap, first checkpoint, a wave of glitch blocks over a spike pit, a drone, a spring onto a server tower |
| 2-2 | **Firewall** | `firewall` (red alert) | Find decrypt keys to drop two full-height firewalls, drone corridor, glitch bridge, vertical lift to a hidden key |
| 2-3 | **Kernel Core** | `core` (magenta) | Dash-chain through a drone over a 10-tile void, a rising-and-falling glitch staircase, spring to a key ledge, final firewall and moving platform |
| FUZZ | *generated* | `kernel` | Endless procedural level (press `F` on Level Select). See AI features below |

All levels are data-only JSON in `src/levels/world2/`. They pass `npm run validate`, and a unit test checks that they really use the new mechanics.

### Custom mechanics and entities (R4), all original

| Type (level JSON) | File | What it does |
| :--- | :--- | :--- |
| Overclock Dash (player ability) | `src/content/player.ts` (`Bit`) | `SHIFT` / `X` / `K`: a gravity-free horizontal burst with a cyan afterimage trail. One dash per airtime, refilled on landing. **While dashing you are an attack**: dashing through an enemy destroys it (+50 bonus) and **refills the dash mid-air**, so you can chain dashes across gaps. |
| `checkpoint` | `src/entities/Checkpoint.ts` | "git commit" flag. Dying respawns you at the last commit. Coins and keys collected before the commit stay collected; pickups after it respawn (no farming). |
| `block.glitch` | `src/entities/GlitchBlock.ts` | Corrupted memory that phases in and out on a timer (`period`, `offset`, `on`). It jitters and flickers as a warning before it vanishes. Staggered offsets make "waves" you can surf. Timing is a pure, tested function (`src/utils/glitch.ts`). |
| `key` + `gate` | `src/entities/KeyShard.ts`, `src/entities/FirewallGate.ts` | Decrypt keys open every firewall on the same `channel`. Gates are solid for the player and enemies, then dissolve with a shake and a sound. The HUD shows `FIREWALLS n/m`. |
| `enemy.drone` | `src/entities/enemies/BugDrone.ts` | A flying bug that patrols a figure-of-eight (`range`, `bob`, `speed`), ignores walls and swoops toward you when you pass underneath. Stomp it or dash through it. |
| `npc.duck` | `src/entities/DebugDuck.ts` | The Debug Duck: an adaptive hint NPC (AI below). |

### Polish and feedback (R5)

- **Sound:** a WebAudio synthesizer (`src/core/sfx.ts`) with no audio files. It covers jump, dash, coin, stomp, hurt, death, spring, key, firewall, checkpoint, NPC chatter and win. `M` mutes.
- **Visual identity:** three neon themes, circuit-board tiles, parallax server towers with blinking LEDs, binary rain, a glowing title screen, a dash afterimage, death and impact particle bursts, and a short **hitstop** freeze-frame on stomps and dash kills.
- **HUD:** a speedrun timer, a per-level death counter, a dash-ready indicator, firewall progress, 5 hearts, and toasts moved to the top so they never cover the player.
- **Feel and flow:** springs always give a full launch, there are checkpoints, and runs have 5 lives because Kernel Panic levels are longer.

## Controls

| Action | Keys |
| :--- | :--- |
| Move | `A` / `D` or `←` / `→` |
| Jump | `Space`, `W`, `Z`, or `↑` |
| **Overclock Dash** (new) | `Shift`, `X`, or `K` |
| **Mute / unmute** (new) | `M` |
| Pause | `Esc` or `P` (then `Q` to quit) |
| Restart level | `R` (a full restart that clears checkpoints) |
| Unlock all levels (Level Select) | `U` (kept for judges) |
| **Fuzz level** (Level Select, new) | `F` |
| Tuning panel | `~` |

## AI features (Bonus Track E)

Both features use the starter's `src/ai/client.ts` (`askLines`, `askJson`) against FreeLLMAPI or any OpenAI-compatible `/v1` endpoint, configured in `.env.local` (never committed). **Nothing in the game loop waits on a model.**

### 1. Debug Duck: adaptive hints (Demo A + C), `src/ai/duck.ts`

- On every (re)spawn the duck builds a snapshot of your run: level, **deaths in this level, seconds spent, last cause of death (spikes / fall / enemy), firewalls still locked**.
- It asks the model for three short, funny hints specific to that snapshot, e.g. advice about the dash after you keep falling. The label under the duck shows `AI … thinking`, then `AI ● live`.
- Results are **cached** by (level, death bucket, cause, keys), so a death-restart loop never spams the gateway.
- Output is sanitized: quotes and markdown are stripped, lines are capped at 90 characters and 3 lines.

### 2. Fuzz Test levels (Demo B), `src/ai/fuzz.ts`

- Press `F` on Level Select. The model returns only a small **design brief** (`name`, `difficulty 1-3`, `glitch`, `drones`, `firewall`, `tagline`). It never writes tiles.
- The brief is **schema-checked** (`isFuzzBrief`). A deterministic, seeded generator turns it into a map, and `validateLevel()` must pass before `registerLevel()` is called.
- A unit test generates **300 seeds** and checks that every one validates.

### Offline behavior (judges run without keys)

| Situation | What happens |
| :--- | :--- |
| Production build with no `VITE_AI_BASE_URL` | AI is skipped entirely. The duck shows `offline hints` and uses deterministic, cause-specific hints. `F` builds a level from the seed. |
| Gateway down, timeout or 5xx | `ask*` returns `null`, the duck keeps its offline lines and the label switches to `offline hints`. |
| Fuzz brief slow | The generator waits at most **8 s**, then falls back to the offline seed. |
| Model returns junk JSON or a bad shape | `isFuzzBrief` rejects it and the offline brief is used. The level is always validated. |
| Model throws | The error is caught and the offline hints are kept (tested). |

To try the live AI: copy `.env.example` to `.env.local`, fill in your gateway, then run `npm run dev`. Set `VITE_AI_DISABLED=true` to force offline mode in dev.

## Architecture notes

- **Data-driven:** every new thing is registered in `src/content/index.ts` and placed from level JSON. The loader and the scenes have no level-specific code.
- **Respawn state** lives in `GameState` (`checkpoint`, `pickups`, `pendingPickups`, `levelDeaths`, `levelTimeMs`, `lastCause`), so a death-restart of `GameScene` (`respawn: true`) keeps it, while a fresh start or `R` clears it.
- **New themes** add two optional fields to `Theme` (`tiles: 'circuit'`, `backdrop: 'grid'`). Old levels look exactly the same.
- **Levels are generated by a script** (`tools/make_levels.py`) and committed as plain JSON.
- **Tests:** `tests/unit/kernelPanic.test.ts` adds 14 tests (glitch timing, duck fallback, caching and error handling, prompt contents, output sanitizing, fuzz validity over 300 seeds, gate/key pairing, brief schema, the new world). All **39 tests** pass.

## Asset and library credits

- **All art is procedural** (Canvas 2D, `src/core/textures.ts` and our `src/core/cyberTextures.ts`). **All sound is synthesized** at runtime with WebAudio (`src/core/sfx.ts`). There are no third-party asset files.
- [Phaser 3](https://phaser.io) (MIT), [Vite](https://vitejs.dev) (MIT), [Vitest](https://vitest.dev) (MIT), [TypeScript](https://www.typescriptlang.org) (Apache-2.0).
- AI gateway: [FreeLLMAPI](https://github.com/tashfeenahmed/freellmapi) (MIT) or any OpenAI-compatible endpoint. It is optional.
- Based on the **Decodify starter** by Forkship (Decode December 2026).
- AI coding assistants were used during development, as the rules allow.

## Original starter documentation

The rules, scoring and guides from the starter are still in `docs/`: [CHALLENGES.md](docs/CHALLENGES.md), [LEVEL_FORMAT.md](docs/LEVEL_FORMAT.md), [AI.md](docs/AI.md), [EXTENDING.md](docs/EXTENDING.md), [TUNING.md](docs/TUNING.md), [ASSETS.md](docs/ASSETS.md), [CHARACTERS.md](docs/CHARACTERS.md), and the [problem statement](docs/Decodify_Problem_Statement.pdf).

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Start the Vite dev server and the `/llm` AI proxy |
| `npm run check` | Run the full pre-submission gate |
| `npm run build` | Typecheck and build into `dist/` (`base: './'`, works on GitHub Pages, Netlify or Vercel) |
| `npm test` | Run the Vitest unit tests |
| `npm run validate` | Validate every level JSON |
