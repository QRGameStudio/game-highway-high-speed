# Agent Operating Guide: HighwayHighSpeed (QRGames GEG Rewrite)

This guide specifies development rules for agents working in this repository.

## Project Goal and Scope

Rewrite the GameMaker game `HighwayHighSpeed` into the QRGames GEG engine.
The final build must reach 100% functional parity with the original game.
All code must pass automated unit tests and live browser verification.

## Architecture Overview

The project separates pure deterministic game logic from the GEG engine bindings:
- `src/logic/`: Pure functions and data structures for vehicle physics, road math, fuel, police wanted logic, collision shapes, spawning curves, and achievements.
- `src/objects/`: GEG `GEO` subclasses that bind game entities to canvas rendering, audio cues, and engine events.
- `src/ui/`: HUD and overlay management (speedometer, fuel gauge, wanted stars, achievements popup, game over scroll, garage, menus).
- `assets/public/audio.js`: Synthesized Web Audio tone sequences matching the original sound effects and themes.
- `game.js`: Engine bootstrap, state machine, and scene controller.

## Directory Map

```
game-highway-highspeed/
├── game.html             # Main entry point with HUD and canvas
├── game.css              # Viewport and UI styling
├── loader.js             # Bootstrap script (sets window.qrgames.onload)
├── game.js               # Main game coordinator and scene manager
├── Makefile              # Build and dev commands
├── package.json          # Node test and lint scripts
├── QR_GAMES.md           # Universal QRGames engine reference
├── AGENTS.md             # This file (project agent guide)
├── MIGRATION.md          # Living progress tracker and inventory
├── src/
│   ├── index.js          # Main import aggregator
│   ├── logic/            # Decoupled deterministic modules
│   │   ├── constants.js  # Speeds, bounds, lanes, timings
│   │   ├── vehicle.js    # Movement, steering angle, acceleration
│   │   ├── fuel.js       # Fuel consumption and pickup logic
│   │   ├── lanes.js      # Lane layout and spawning curves
│   │   ├── scoring.js    # Distance, score line, money
│   │   ├── wanted.js     # Police dispatch thresholds and sirens
│   │   ├── powers.js     # Repel shield, oil slick, teleport, special powers
│   │   └── achievements.js # Achievement registry and conditions
│   ├── objects/          # Engine entities (GEO subclasses)
│   │   ├── Player.js     # Player vehicle entity
│   │   ├── TrafficCar.js # Civilian vehicles in lanes
│   │   ├── PoliceCar.js  # Pursuit vehicles
│   │   ├── Helicopter.js # Fuel helicopter and police helicopter
│   │   ├── Ambulance.js  # Emergency vehicle
│   │   ├── MoneyCar.js   # Coin-dropping transport
│   │   ├── Collectible.js# Gas cans, coins, oil slicks
│   │   ├── Projectile.js # Pirate cannon balls
│   │   └── Bomb.js       # Police helicopter timed explosive
│   └── ui/               # HUD, menus, and overlays
│       ├── hud.js        # In-game HUD bars and counters
│       ├── garage.js     # Car selection screen
│       ├── achievements_view.js # Trophies display
│       ├── tutorial.js   # Guided tutorial steps
│       └── endgame.js    # Unrolling scroll stats screen
├── assets/
│   └── public/
│       ├── audio.js      # GSongLib tone tables
│       └── sprites/      # Rendered vector or canvas sprite data
└── test/                 # Automated unit tests (Node.js test runner)
    ├── vehicle.test.js
    ├── fuel.test.js
    ├── lanes.test.js
    ├── scoring.test.js
    ├── wanted.test.js
    ├── powers.test.js
    ├── achievements.test.js
    ├── bomb.test.js
    ├── ambulance_moneycar.test.js
    └── cheats.test.js
```

## Essential Commands

Execute commands from the repository root:

1. **Install Dependencies:**
   ```bash
   npm install
   ```

2. **Run Automated Unit Tests:**
   ```bash
   npm test
   ```

3. **Compile Distribution Bundle:**
   ```bash
   make compile
   # or
   node ../util-games-builder/build-game.js game.html --too-large-ok
   ```

4. **Run Live Development Server:**
   ```bash
   make autobuild-local
   # or
   node ../util-games-builder/run-from-source.js --web-libs=../web-libs/ --web-path=../web-qrpr.eu/ game.html
   ```

5. **Lint and Format:**
   ```bash
   npm run lint
   ```

## Development and Verification Standards

### 1. ASD-STE100 Writing Standard
Follow Simplified Technical English across all documentation, commits, and comments:
- Use active voice. Use imperative mood for instructions.
- Keep procedural sentences to 20 words or fewer. Keep descriptive sentences to 25 words or fewer.
- Put only one instruction in each sentence.
- Use one consistent technical term for each concept.
- Avoid idioms, filler words, and vague qualifiers.
- Prefer concrete nouns and direct verbs.

### 2. Conventional Commits Standard
Format all commit messages with Conventional Commits:
- `feat(<scope>): <imperative summary>`
- `fix(<scope>): <imperative summary>`
- `test(<scope>): <imperative summary>`
- `docs(<scope>): <imperative summary>`
- `refactor(<scope>): <imperative summary>`
- `build(<scope>): <imperative summary>`

### 3. Testing and Verification Gates
- Write unit tests for all pure logic files before considering a task complete.
- Verify tests pass with `npm test`.
- Build the game using `util-games-builder`.
- Verify runtime behavior live in a browser. Ensure zero console errors occur.
- Update `MIGRATION.md` before making any commit.

## Cross-Reference Pointers

- Consult `QR_GAMES.md` for engine architecture, import syntax, and `web-libs` APIs.
- Consult `MIGRATION.md` for feature inventory and current progress.
