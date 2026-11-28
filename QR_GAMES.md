# QRGames GEG Engine Knowledge Base

This document provides the standard reference for games built with the QRGames GEG engine.
This guide applies to all QRGames projects.

## Directory Structure and File Conventions

Every QRGames project follows a standardized directory structure:

```
<project-root>/
├── game.html             # Main HTML entry point
├── game.css              # Main game styles
├── loader.js             # Bootstrap script that sets window.qrgames.onload
├── game.js               # Main game logic entry file
├── Makefile              # Standard build and development targets
├── package.json          # Node dependencies and scripts
├── src/                  # Pure game logic and engine objects
│   ├── index.js          # Aggregator for module imports
│   ├── logic/            # Pure deterministic gameplay systems
│   └── objects/          # GEG game entity subclasses (GEO)
└── assets/               # Game assets
    └── public/
        ├── audio.js      # Synthesized tone definitions (GSound / GSongLib)
        └── images/       # Static sprites, textures, and UI icons
```

### Standard File Roles

1. `game.html`:
   - Contains canvas elements, UI overlays, and meta tags.
   - Requires `<meta name="gi" content="<game.id>">` to specify the unique game identifier.
   - Requires `<meta name="gv" content="<version>">` to specify the game version.
   - Links `game.css` with `<link rel="stylesheet" type="text/css" href="game.css">`.
   - Loads `loader.js` with `<script src="loader.js"></script>`.

2. `loader.js`:
   - Defines `gameEntryPoint()` which imports `game.js`.
   - Binds `window.qrgames.onload = gameEntryPoint;`.

3. `game.js`:
   - Imports dependencies with `// !G.import('<path>')`.
   - Instantiates engine classes (`GEG`, `GScore`, `GSound`, `GModal`, `GStorage`).
   - Starts the game loop.

4. `Makefile`:
   - Provides commands: `compile`, `run`, `debug`, and `autobuild`.

## Import Mechanics and Build Time Processing

The build tool `util-games-builder` transforms multi-file source trees into single distributable bundles.

### Script Imports

- Use the comment directive `// !G.import('<relative-path>')` inside JavaScript files.
- The build tool resolves paths relative to the current file.
- The build tool includes each imported file only once.
- The build tool replaces the comment directive with the file contents.

### HTML Imports

- Use the comment directive `<!-- !G.import('<relative-path>') -->` inside HTML files.
- The build tool resolves paths relative to the current HTML file.
- The build tool replaces the comment directive with the loaded HTML file.

### Stylesheet Inlining

- Link styles using `<link rel="stylesheet" type="text/css" href="game.css">`.
- The build tool reads the referenced CSS file.
- The build tool replaces the link tag with an inline `<style>` block.

### Script Inlining and Minification

- The build tool scans `<script src="..."></script>` tags in `game.html`.
- It loads all recursive imports via `loadJS()`.
- It minifies JavaScript using `uglify-js` unless `--no-minify` is passed.
- It preserves `$` as a reserved keyword during variable mangling.

## Runtime Environment and Library Injection

The QRGames player shell (`web-qrpr.eu` or development server) injects libraries into the page before executing the game:

1. Injected Runtime Scripts:
   - `ext/inj/jquery.min.js`: Provides DOM manipulation (`$`).
   - `ext/inj/bootstrap.min.js` and `bootstrap.min.css`: UI components and styling.
   - `GEngine/GEngine.js`: Defines `GEG` (Game Engine) and `GEO` (Game Engine Object).
   - `GStorage/GStorage.js`: Persistent storage via IndexedDB and local storage.
   - `GScore/GScore.js`: High score recording and display.
   - `GSound/GSound.js`: Web Audio oscillator synthesis (`GTone`, `GSong`, `GTonesSequence`, `GSongLib`).
   - `GModal/GModal.js`: Modal dialogs (`yesNo`, `prompt`).
   - `GPopup/GPopup.js`: Notification banners and popups.
   - `GRenderer/GRenderer.js`: Data-binding renderer for UI panels.
   - `GTheme/GTheme.js` and `GTheme.css`: Visual styling themes.
   - `GUtils/GUt.js`: Mathematical helpers and angle calculation.

2. Global Host Environment:
   - The shell sets `window.qrgames = { env: true };`.
   - The shell fires `window.qrgames.onload()` when libraries finish loading.

## Engine Initialization Lifecycle

Initialize games in strict order:

1. Define `loader.js`:
   ```javascript
   function gameEntryPoint() {
       console.debug('[LOADER] Starting game');
       // !G.import('game.js')
   }
   window.qrgames.onload = gameEntryPoint;
   ```
2. In `game.js`:
   - Import submodules and asset definitions.
   - Bind canvas reference: `const canvas = document.querySelector('#game-canvas');`.
   - Instantiate engine: `const game = new GEG(canvas);`.
   - Register keyboard input: `game.registerKeyboard(document.body);`.
   - Initialize audio and scores: `const music = new GSongLib(); const score = new GScore();`.
   - Assign engine hooks: `game.onStep`, `game.onDraw`, `game.onKeyDown`, `game.onKeyUp`.
   - Start the game loop: `game.run();`.

## Game Loop and Entity Model

### GEG (Game Engine)

`GEG` manages the main loop, input events, camera, and active entity collections.

Key Properties:
- `game.fps`: Target frame rate (default: 30).
- `game.w`: Canvas width.
- `game.h`: Canvas height.
- `game.wh`: Half canvas width (`w / 2`).
- `game.hh`: Half canvas height (`h / 2`).
- `game.cameraOffset`: Vector `{ x, y }` for viewport translation.
- `game.zoom`: Viewport zoom level.
- `game.paused`: Boolean flag to halt updates.

Key Methods:
- `game.createObject(x, y, direction, relativeTo)`: Instantiates a new `GEO`.
- `game.removeObject(geo)`: Schedules an entity for removal at step end.
- `game.objectsOfTypes(type)`: Yields all alive objects of specified type.
- `game.getInRange(point, type, maxDistance)`: Generator for entities within range.
- `game.getNearest(point, type, maxDistance, count)`: Asynchronous sorted distance query.
- `game.kp(key)`: Returns `true` if the specified key is currently down.
- `game.press(key)` / `game.release(key)`: Simulates key presses.

Key Event Hooks:
- `game.onStep = () => {}`: Runs game logic before physics updates.
- `game.onDraw = (ctx, canvas) => {}`: Renders custom background and HUD elements.
- `game.onClick = (x, y, clickedObjects) => {}`: Handles pointer click events.
- `game.onDrag = (start, move) => {}`: Handles pointer drag events.
- `game.onScroll = (start, move) => {}`: Handles wheel and pinch events.
- `game.onKeyDown = (key, event) => {}`: Handles key press triggers.
- `game.onKeyUp = (key, event) => {}`: Handles key release triggers.

### GEO (Game Engine Object)

`GEO` is the base class for all game entities.

Key Properties:
- `x`, `y`: World coordinates.
- `w`, `h`: Bounding box dimensions.
- `wh`, `hh`: Half dimensions.
- `sx`, `sy`: Velocity components along X and Y axes.
- `s`: Speed magnitude. Setting `s` updates `sx` and `sy` based on direction `d`.
- `d`: Direction angle in degrees (0 = right, 90 = top, 180 = left, 270 = bottom).
- `ia`: Image render angle in degrees.
- `r`: Bounding radius (`Math.max(wh, hh)`).
- `t`: Type identifier string.
- `cwl`: Collision whitelist `Set<string>`.
- `dead`: Boolean state flag.
- `game`: Reference to parent `GEG` engine instance.

Key Lifecycle Methods:
- `step()`: Override to execute per-step logic.
- `draw(ctx)`: Override to draw entity graphics.
- `oncollision(other)`: Executes when colliding with a whitelisted type.
- `onscreenleft()`: Executes when the entity moves out of the viewport.
- `onscreenborder()`: Executes when the entity touches the viewport border.
- `die()`: Removes the object from the active game engine.

## Audio and Music Patterns

The engine uses Web Audio API oscillators instead of large audio binary files:
- Use `GTone(frequency, duration, volume, type)` to play a single tone.
- Use `GTonesSequence(sequenceArray, type, volume)` to play melodic phrases.
- Use `GSongLib` to cache sequences and trigger sound effects by name.
- Frequencies map to note names (`C4`, `D#4`, `G5`) via `GToneMap`.
- Silence durations use `["silence"]` or empty tone arrays `[[], duration]`.

## Packaging and Build Configuration with util-games-builder

The builder tool provides two primary utilities:

### 1. Production Build (`build-game.js`)

Syntax:
```bash
node ../util-games-builder/build-game.js game.html [options]
```

Options:
- `--json`: Outputs metadata and paths as JSON.
- `--no-qr`: Skips generating QR code images.
- `--no-minify`: Keeps readable JavaScript and HTML for debugging.
- `--no-aux`: Skips writing auxiliary compressed binary files.
- `--too-large-ok`: Continues build if binary size exceeds QR limit.

Outputs:
- `dist/game.html`: Minified standalone game file.
- `dist/game.html.manifest.json`: Extracted game manifest.
- `dist/game.html.png`: Generated QR code for mobile scanning.

### 2. Live Development Server (`run-from-source.js`)

Syntax:
```bash
node ../util-games-builder/run-from-source.js --web-libs=../web-libs/ --web-path=../web-qrpr.eu/ game.html
```

Operation:
- Starts HTTP server on port 3000.
- Serves automatic builder at `http://127.0.0.1:3000/__autobuild/start`.
- Watches source files and auto-recompiles upon changes.
- Communicates updates to connected browsers via Socket.IO.

## Common Pitfalls and Verified Best Practices

1. Canvas Event Focus:
   - Call `canvas.focus()` during startup.
   - Register keyboard handlers on `document.body` or parent containers.

2. Pure Logic Decoupling:
   - Separate game math and rules from DOM elements and canvas rendering.
   - Keep calculation functions independent of the `window` object for unit test execution.

3. Angle Conventions:
   - `GEG` treats 0 degrees as pointing right and 90 degrees as pointing up.
   - Mathematical calculations must use `GUt.degToRad` and `GUt.radToDeg`.

4. Asset Sizes:
   - QR code games require strict size limits (recommended: under 3000 characters).
   - Prefer vector path rendering or compact sprites.
   - Prefer procedural tone synthesis over heavy audio files.
