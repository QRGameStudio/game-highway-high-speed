// !G.import('assets/public/audio.js')
// !G.import('src/index.js')

const $ = document.querySelector.bind(document);

/**
 * Scene identifier string enumeration.
 * @typedef {'MENU' | 'GAME' | 'GARAGE' | 'TUTORIAL' | 'TROPHIES' | 'PAUSED' | 'ENDGAME'} SceneName
 */

/**
 * Power action trigger identifier.
 * @typedef {'shield' | 'oil' | 'callFuel' | 'slowmo' | 'special'} PowerTriggerName
 */

/**
 * Scaled coordinates on game canvas.
 * @typedef {Object} CanvasPointerCoords
 * @property {number} x - Scaled horizontal coordinate.
 * @property {number} y - Scaled vertical coordinate.
 */

/** @type {ActualAudioManager | GSongLib} */
let MUSIC;

/** @type {GameStorage} */
let STORAGE;

/** @type {GScore} */
let SCORE;

/** @type {GEG} */
let GAME;

// Scene States
/**
 * Scene identifier dictionary.
 * @type {Record<SceneName, SceneName>}
 */
const SCENE = {
    MENU: 'MENU',
    GAME: 'GAME',
    GARAGE: 'GARAGE',
    TUTORIAL: 'TUTORIAL',
    TROPHIES: 'TROPHIES',
    PAUSED: 'PAUSED',
    ENDGAME: 'ENDGAME'
};

if (typeof window !== 'undefined') {
    window.SCENE = SCENE;
}

/** @type {SceneName} */
let CURRENT_SCENE = SCENE.MENU;

// System Instances
/** @type {GEORoad} */
let ROAD;
/** @type {GEOPlayer} */
let PLAYER;
/** @type {HUD} */
let HUD_CONTROLLER;
/** @type {MainMenu} */
let MAIN_MENU;
/** @type {Garage} */
let GARAGE_VIEW;
/** @type {TutorialController} */
let TUTORIAL_VIEW;
/** @type {AchievementsView} */
let ACHIEVEMENTS_VIEW;
/** @type {PauseMenu} */
let PAUSE_VIEW;
/** @type {EndgameScroll} */
let ENDGAME_VIEW;

/** @type {PowerState} */
let POWER_STATE = createPowerState();
/** @type {SessionStats} */
let SESSION_STATS = createSessionStats(0);
/** @type {number} */
let POLICE_DISPATCH_TIMER = 0;
/** @type {number} */
let POLICE_DISPATCH_DELAY = 0;
/** @type {number} */
let GAS_SPAWN_TIMER = 0;
/** @type {number} */
let CAMERA_SHAKE_TIMER = 0;
/** @type {number} */
let CAMERA_SHAKE_MAGNITUDE = 0;

/**
 * Triggers camera shake displacement.
 *
 * @param {number} [duration=15] - Shake duration in engine frames.
 * @param {number} [magnitude=6] - Maximum shake displacement in pixels.
 * @returns {void}
 */
function shakeCamera(duration = 15, magnitude = 6) {
    CAMERA_SHAKE_TIMER = duration;
    CAMERA_SHAKE_MAGNITUDE = magnitude;
}

/**
 * Renders screen-space post-processing overlays (police strobe, slowmo pulse, amber beer distort, DeLorian vortex).
 *
 * @param {CanvasRenderingContext2D} ctx - Canvas rendering context.
 * @returns {void}
 */
function drawScreenEffects(ctx) {
    if (!ctx || !GAME) return;
    const h = GAME.h;

    // 1. Authentic Police Emergency Strobe Overlay (obj_effect_police / shader_police)
    const hasPolice = [...(GAME.objectsOfTypes('police') || []), ...(GAME.objectsOfTypes('police_heli') || [])].some(p => !p.dead);
    if (hasPolice) {
        ctx.save();
        const frame = Math.floor(Date.now() / 200) % 2;
        const shaderKey = `shader_police_${frame}`;
        if (typeof ASSETS !== 'undefined' && ASSETS.has && ASSETS.has(shaderKey)) {
            ASSETS.drawImage(ctx, shaderKey, 0, 0, GAME.w, h);
        } else {
            ctx.fillStyle = frame === 0 ? 'rgba(255, 0, 0, 0.15)' : 'rgba(0, 80, 255, 0.15)';
            ctx.fillRect(0, 0, GAME.w, h);
        }
        ctx.restore();
    }

    // 2. Slowmo Energy Pulse (slowmo_enable / obj_effect_shader)
    if (POWER_STATE && POWER_STATE.cooldown && POWER_STATE.cooldown.active) {
        ctx.save();
        const pulse = Math.sin(Date.now() / 100) * 0.08 + 0.15;
        ctx.fillStyle = `rgba(0, 229, 255, ${pulse})`;
        ctx.fillRect(0, 0, GAME.w, h);
        ctx.restore();
    }

    // 3. Beer Truck Drunk Amber Distortion (Beer special / obj_effect_shader)
    if (PLAYER && (PLAYER.carType === CONSTANTS.CAR_TYPES.TRUCK || PLAYER.carIndex === 2) && POWER_STATE && POWER_STATE.special && POWER_STATE.special.active) {
        ctx.save();
        const amberPulse = Math.sin(Date.now() / 180) * 0.06 + 0.14;
        ctx.fillStyle = `rgba(255, 180, 0, ${amberPulse})`;
        ctx.fillRect(0, 0, GAME.w, h);
        ctx.restore();
    }

    // 4. DeLorian Time Vortex Warp Flare (DeLorian special / bckg_time_vortexc)
    if (PLAYER && (PLAYER.carType === CONSTANTS.CAR_TYPES.DELORIAN || PLAYER.carIndex === 1) && POWER_STATE && POWER_STATE.special && POWER_STATE.special.active) {
        ctx.save();
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, 'rgba(0, 255, 255, 0.25)');
        grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.4)');
        grad.addColorStop(1, 'rgba(0, 255, 255, 0.25)');
        ctx.fillStyle = grad;
        ctx.fillRect(CONSTANTS.ROAD_LEFT_BORDER, 0, CONSTANTS.ROAD_RIGHT_BORDER - CONSTANTS.ROAD_LEFT_BORDER, h);
        ctx.restore();
    }
}

/**
 * Destroys and removes all dynamic gameplay entities from the engine.
 *
 * @param {GEG} game - Engine instance.
 * @returns {void}
 */
function clearDynamicEntities(game) {
    if (!game) return;
    const allObjects = (typeof game.objects === 'function')
        ? [...game.objects()]
        : (Array.isArray(game.objects) ? [...game.objects] : []);

    const dynamicObjects = [];
    for (const obj of allObjects) {
        if (obj !== ROAD && obj !== PLAYER && obj.t !== 'road' && obj.t !== 'player') {
            dynamicObjects.push(obj);
        }
    }
    for (const obj of dynamicObjects) {
        obj.die?.();
        game.removeObject?.(obj);
    }
}

/**
 * Switches the active scene state and initializes scene ambiance.
 *
 * @param {SceneName} newScene - Target scene state identifier.
 * @returns {void}
 */
function switchScene(newScene) {
    if (newScene !== SCENE.GAME && GAME && GAME.policeSirenActive) {
        GAME.policeSirenActive = false;
        if (typeof MUSIC !== 'undefined') {
            MUSIC.stop('siren');
        }
    }
    CURRENT_SCENE = newScene;

    if (newScene === SCENE.GAME) {
        startRace();
    } else if (newScene === SCENE.TUTORIAL) {
        startTutorial();
    } else if (newScene === SCENE.MENU) {
        setupMenuAmbience();
    } else if (newScene === SCENE.GARAGE) {
        if (GARAGE_VIEW) GARAGE_VIEW.open();
        if (typeof MUSIC !== 'undefined' && MUSIC.cache) {
            MUSIC.play('garage_theme', 0);
        }
    } else if (newScene === SCENE.TROPHIES) {
        if (typeof MUSIC !== 'undefined' && MUSIC.cache) {
            MUSIC.play('trophies_theme', 0);
        }
    }
}

/**
 * Resets entities, stats, and power states to launch an active highway race.
 *
 * @returns {void}
 */
function startRace() {
    clearDynamicEntities(GAME);

    if (GAME && GAME.policeSirenActive) {
        GAME.policeSirenActive = false;
        if (typeof MUSIC !== 'undefined') {
            MUSIC.stop('siren');
        }
    }

    SESSION_STATS = createSessionStats(GAME.topScore || 0);
    POWER_STATE = createPowerState();
    GAME.wantedLevel = 0;
    GAME.firstCops = true;
    GAME.slowmoActive = false;
    GAME.topScoreLineSpawned = false;
    GAME.delorianActive = false;
    GAME.teleportEnabled = false;
    GAME.roadSpeed = CONSTANTS.ROAD_SPEED;
    POLICE_DISPATCH_TIMER = 0;
    POLICE_DISPATCH_DELAY = 0;
    GAS_SPAWN_TIMER = 0;
    CAMERA_SHAKE_TIMER = 0;
    CAMERA_SHAKE_MAGNITUDE = 0;

    TUTORIAL_VIEW = null;
    ENDGAME_VIEW = null;

    const currentCar = GAME.selectedCar || CONSTANTS.CAR_TYPES.SPEEDER;
    GAME.skinset = (currentCar === CONSTANTS.CAR_TYPES.TRUCK) ? 'CLASSIC' : 'FUTURE';

    if (!PLAYER) {
        PLAYER = new GEOPlayer(GAME);
        GAME.addObject(PLAYER);
    }
    PLAYER.carType = currentCar;
    PLAYER.startEntrance(true);

    if (typeof MUSIC !== 'undefined' && MUSIC.cache) {
        const track = (GAME && GAME.selectedCar === CONSTANTS.CAR_TYPES.TRUCK) ? 'clunky_piano' : 'gameplay_theme';
        MUSIC.play(track, 0);
    }
}

/**
 * Initializes and starts the interactive tutorial session.
 *
 * @returns {void}
 */
function startTutorial() {
    clearDynamicEntities(GAME);

    if (GAME && GAME.policeSirenActive) {
        GAME.policeSirenActive = false;
        if (typeof MUSIC !== 'undefined') {
            MUSIC.stop('siren');
        }
    }

    SESSION_STATS = createSessionStats(GAME.topScore || 0);
    POWER_STATE = createPowerState();
    GAME.wantedLevel = 0;
    GAME.firstCops = true;
    GAME.slowmoActive = false;
    GAME.topScoreLineSpawned = false;
    GAME.delorianActive = false;
    GAME.teleportEnabled = false;
    GAME.roadSpeed = CONSTANTS.ROAD_SPEED;
    POLICE_DISPATCH_TIMER = 0;
    POLICE_DISPATCH_DELAY = 0;
    GAS_SPAWN_TIMER = 0;
    CAMERA_SHAKE_TIMER = 0;
    CAMERA_SHAKE_MAGNITUDE = 0;

    ENDGAME_VIEW = null;

    GAME.skinset = 'FUTURE';

    if (!PLAYER) {
        PLAYER = new GEOPlayer(GAME);
        GAME.addObject(PLAYER);
    }
    PLAYER.carType = CONSTANTS.CAR_TYPES.SPEEDER;
    PLAYER.startEntrance(true);

    TUTORIAL_VIEW = new TutorialController(GAME, {
        onComplete: () => {
            if (typeof MUSIC !== 'undefined' && MUSIC.cache) {
                MUSIC.play('tutorial_victory');
            }
            switchScene(SCENE.GAME);
        }
    });

    if (typeof MUSIC !== 'undefined' && MUSIC.cache) {
        MUSIC.play('gameplay_theme', 0);
    }
}

/**
 * Sets up background traffic and player ambient cruising for the main menu screen.
 *
 * @returns {void}
 */
function setupMenuAmbience() {
    clearDynamicEntities(GAME);

    if (GAME && GAME.policeSirenActive) {
        GAME.policeSirenActive = false;
        if (typeof MUSIC !== 'undefined') {
            MUSIC.stop('siren');
        }
    }

    GAME.paused = false;
    GAME.wantedLevel = 0;
    GAME.firstCops = true;
    GAME.slowmoActive = false;
    GAME.topScoreLineSpawned = false;
    GAME.delorianActive = false;
    GAME.teleportEnabled = false;
    GAME.roadSpeed = CONSTANTS.ROAD_SPEED;
    POLICE_DISPATCH_TIMER = 0;
    POLICE_DISPATCH_DELAY = 0;
    GAS_SPAWN_TIMER = 0;
    CAMERA_SHAKE_TIMER = 0;
    CAMERA_SHAKE_MAGNITUDE = 0;
    POWER_STATE = createPowerState();
    SESSION_STATS = createSessionStats(GAME.topScore || 0);

    TUTORIAL_VIEW = null;
    ENDGAME_VIEW = null;

    if (!PLAYER) {
        PLAYER = new GEOPlayer(GAME);
        GAME.addObject(PLAYER);
    }
    PLAYER.reset?.(true);
    PLAYER.carType = GAME.selectedCar || CONSTANTS.CAR_TYPES.SPEEDER;
    PLAYER.state = 'ALIVE';
    PLAYER.dead = false;
    PLAYER.fuel = CONSTANTS.FUEL_MAX;
    PLAYER.lives = CONSTANTS.PLAYER_MAX_LIVES;
    PLAYER.x = CONSTANTS.LANES_UP[1];
    PLAYER.y = 420;
    PLAYER.bankAngle = 0;
    PLAYER.ia = 0;
    PLAYER.menuTargetX = null;
    PLAYER.menuTargetY = null;

    if (typeof MUSIC !== 'undefined' && MUSIC.cache) {
        MUSIC.play('menu_theme', 0);
    }
}

/**
 * Handles activation of player special abilities and cooldown triggers.
 *
 * @param {PowerTriggerName} powerName - Power identifier key.
 * @returns {void}
 */
function handlePowerTrigger(powerName) {
    if (CURRENT_SCENE !== SCENE.GAME && CURRENT_SCENE !== SCENE.TUTORIAL) return;
    if (!PLAYER || PLAYER.dead) return;

    if (powerName === 'shield') {
        const res = activatePower(POWER_STATE, 'shield');
        if (res.success) {
            POWER_STATE = res.state;
            PLAYER.shieldActive = true;
            PLAYER.shieldTimer = CONSTANTS.SHIELD_DURATION;
            if (typeof MUSIC !== 'undefined' && MUSIC.cache) MUSIC.play('shield_on');
        }
    } else if (powerName === 'oil') {
        const res = activatePower(POWER_STATE, 'oil');
        if (res.success) {
            POWER_STATE = res.state;
            const rearOffsetY = (PLAYER.hh || 38) + 8;
            const angleRad = ((PLAYER.ia || 0) * Math.PI) / 180;
            const dropX = PLAYER.x - Math.sin(angleRad) * rearOffsetY;
            const dropY = PLAYER.y + Math.cos(angleRad) * rearOffsetY;
            const oil = new GEOOilPuddle(GAME, {
                x: dropX,
                y: dropY
            });
            GAME.addObject(oil);
            if (typeof MUSIC !== 'undefined' && MUSIC.cache) {
                MUSIC.play('sound_oil_pot_pour');
            }
        }
    } else if (powerName === 'callFuel') {
        const res = activatePower(POWER_STATE, 'callFuel');
        if (res.success) {
            POWER_STATE = res.state;
            const chopper = new GEOHelicopterFuel(GAME);
            GAME.addObject(chopper);
            if (typeof MUSIC !== 'undefined' && MUSIC.cache) MUSIC.play('engine_start');
        }
    } else if (powerName === 'slowmo') {
        const res = activatePower(POWER_STATE, 'slowmo');
        if (res.success) {
            POWER_STATE = res.state;
            GAME.slowmoActive = true;
            setTimeout(() => { GAME.slowmoActive = false; }, 4000);
            if (typeof MUSIC !== 'undefined' && MUSIC.cache) MUSIC.play('sound_ice');
        }
    } else if (powerName === 'special') {
        handleCarSpecialPower();
    }
}

/**
 * Handles activation of car-specific unique special power.
 *
 * @returns {void}
 */
function handleCarSpecialPower() {
    if (!PLAYER || PLAYER.dead) return;

    const cd = (CONSTANTS.SPECIAL_COOLDOWNS && CONSTANTS.SPECIAL_COOLDOWNS[PLAYER.carType]) || 600;
    const duration = (CONSTANTS.SPECIAL_DURATIONS && CONSTANTS.SPECIAL_DURATIONS[PLAYER.carType]) || 120;
    const res = activatePower(POWER_STATE, 'special', duration, cd);
    if (!res.success) return;
    POWER_STATE = res.state;

    switch (PLAYER.carType) {
        case CONSTANTS.CAR_TYPES.SPEEDER: {
            // Disguise mask: assign foolPolice decoy from active civilian or police cars
            PLAYER.maskActive = true;
            PLAYER.maskTimer = duration; // 10 seconds
            const candidates = [...GAME.objectsOfTypes('police'), ...GAME.objectsOfTypes('traffic')].filter(c => !c.dead);
            if (candidates.length > 0) {
                PLAYER.foolPolice = candidates[Math.floor(Math.random() * candidates.length)];
            }
            if (typeof MUSIC !== 'undefined' && MUSIC.cache) MUSIC.play('mask');
            break;
        }

        case CONSTANTS.CAR_TYPES.DELORIAN: {
            // 88 MPH Time Warp acceleration & Spacetime Jump (matching GM obj_btn_special)
            GAME.delorianActive = true;
            GAME.delorianTick = 0;
            GAME.teleportEnabled = true;
            PLAYER.invulnerableTimer = 220; // Invulnerable during warp
            if (typeof MUSIC !== 'undefined' && MUSIC.cache) {
                MUSIC.play('engine_takeoff');
                MUSIC.play('music_battle');
            }
            break;
        }

        case CONSTANTS.CAR_TYPES.TRUCK: {
            // Drunk Rampage with fuel refill (matching GM obj_btn_special)
            PLAYER.drunkActive = true;
            PLAYER.drunkTimer = duration; // 10 seconds (400 steps)
            PLAYER.invulnerableTimer = duration;
            PLAYER.fuel = Math.min(CONSTANTS.FUEL_MAX, PLAYER.fuel + 400);
            if (typeof MUSIC !== 'undefined' && MUSIC.cache) MUSIC.play('sound_drink');
            break;
        }

        case CONSTANTS.CAR_TYPES.PIRATE: {
            if (typeof MUSIC !== 'undefined' && MUSIC.cache) {
                const pirId = 'pir' + (Math.floor(Math.random() * 8) + 1);
                MUSIC.play(pirId);
            }
            if (PLAYER && typeof PLAYER.fireBroadsideSalvo === 'function') {
                PLAYER.fireBroadsideSalvo();
            }
            break;
        }
    }
}

/**
 * Bootstraps game engine, input handlers, audio, entities, and UI scenes.
 *
 * @returns {Promise<void>}
 */
async function initGame() {
    const canvas = $('#game-canvas');
    if (!canvas) {
        console.error('[GAME] Canvas not found');
        return;
    }

    GAME = new GEG(canvas);
    GAME.policeSirenActive = false;
    GAME.draggingEnabled = false;
    GAME.addObject = (obj) => {
        if (obj) obj.game = GAME;
        return obj;
    };
    GAME.res = { w: CONSTANTS.SCREEN_WIDTH, h: CONSTANTS.SCREEN_HEIGHT };
    canvas.style.width = '';
    canvas.style.height = '';
    GAME.registerKeyboard(document.body);

    // Window bindings for live debugging and automated E2E testing
    if (typeof window !== 'undefined') {
        Object.defineProperty(window, 'PLAYER', { get: () => PLAYER, set: (p) => { PLAYER = p; }, configurable: true });
        Object.defineProperty(window, 'CURRENT_SCENE', { get: () => CURRENT_SCENE, set: (s) => { CURRENT_SCENE = s; }, configurable: true });
        Object.defineProperty(window, 'TUTORIAL_VIEW', { get: () => TUTORIAL_VIEW, set: (v) => { TUTORIAL_VIEW = v; }, configurable: true });
        Object.defineProperty(window, 'TROPHIES_VIEW', { get: () => ACHIEVEMENTS_VIEW, configurable: true });
        Object.defineProperty(window, 'ENDGAME_VIEW', { get: () => ENDGAME_VIEW, configurable: true });
        Object.defineProperty(window, 'POWER_STATE', { get: () => POWER_STATE, configurable: true });
        Object.defineProperty(window, 'GARAGE_VIEW', { get: () => GARAGE_VIEW, configurable: true });
        Object.defineProperty(window, 'MAIN_MENU', { get: () => MAIN_MENU, configurable: true });
        Object.defineProperty(window, 'HUD_CONTROLLER', { get: () => HUD_CONTROLLER, configurable: true });
        Object.defineProperty(window, 'STORAGE', { get: () => STORAGE, configurable: true });
        Object.defineProperty(window, 'SESSION_STATS', { get: () => SESSION_STATS, configurable: true });
        window.GAME = GAME;
        window.SCENE = SCENE;
        window.switchScene = switchScene;
        window.startRace = startRace;
        window.clearDynamicEntities = clearDynamicEntities;
        window.CONSTANTS = CONSTANTS;
        window.applyCheatCode = applyCheatCode;
        window.handlePowerTrigger = handlePowerTrigger;
        window.GEOAmbulance = GEOAmbulance;
        window.GEOBomb = GEOBomb;
        window.GEOMoneyCar = GEOMoneyCar;
        window.GEOPoliceCar = GEOPoliceCar;
        window.GEOPoliceHeli = GEOPoliceHeli;
        window.GEOTopScoreLine = GEOTopScoreLine;
        window.GEOTrafficCar = GEOTrafficCar;
        window.getCarSpawnConfig = getCarSpawnConfig;
        window.ASSETS = ASSETS;
        window.AUDIO_ASSETS = AUDIO_ASSETS;
        window.SPRITE_DATA = SPRITE_DATA;
        Object.defineProperty(window, 'POLICE_DISPATCH_TIMER', {
            get: () => POLICE_DISPATCH_TIMER,
            set: (v) => { POLICE_DISPATCH_TIMER = v; },
            configurable: true
        });
        Object.defineProperty(window, 'POLICE_DISPATCH_DELAY', {
            get: () => POLICE_DISPATCH_DELAY,
            set: (v) => { POLICE_DISPATCH_DELAY = v; },
            configurable: true
        });
    }

    // Touchpad Steering Wheel and Road Touchscreen Direct Mover
    let touchpadDragging = false;
    let roadTouchActive = false;
    let steeringTouchId = null;

    /**
     * Computes the rendered content box of the canvas under CSS object-fit: contain.
     *
     * @returns {{left: number, top: number, width: number, height: number}}
     */
    function getRenderedCanvasRect() {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height || !GAME.w || !GAME.h) {
            return rect;
        }
        const targetAspect = GAME.w / GAME.h;
        const rectAspect = rect.width / rect.height;
        let renderW = rect.width;
        let renderH = rect.height;
        let offsetX = 0;
        let offsetY = 0;
        if (rectAspect > targetAspect) {
            renderW = rect.height * targetAspect;
            offsetX = (rect.width - renderW) / 2;
        } else if (rectAspect < targetAspect) {
            renderH = rect.width / targetAspect;
            offsetY = (rect.height - renderH) / 2;
        }
        return {
            left: rect.left + offsetX,
            top: rect.top + offsetY,
            width: renderW,
            height: renderH
        };
    }

    /**
     * Converts viewport client coordinates into scaled canvas game coordinates.
     *
     * @param {number} clientX
     * @param {number} clientY
     * @returns {CanvasPointerCoords}
     */
    function clientToGameCoords(clientX, clientY) {
        const rect = getRenderedCanvasRect();
        return {
            x: (clientX - rect.left) * (GAME.w / rect.width),
            y: (clientY - rect.top) * (GAME.h / rect.height)
        };
    }

    /**
     * Converts a mouse or touch event into scaled canvas coordinates.
     *
     * @param {MouseEvent | TouchEvent} e - Input pointer event.
     * @returns {CanvasPointerCoords} Scaled coordinates.
     */
    function getCoords(e) {
        const touch = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]);
        const clientX = touch ? touch.clientX : e.clientX;
        const clientY = touch ? touch.clientY : e.clientY;
        return clientToGameCoords(clientX, clientY);
    }

    // Override GEngine.__onClick so menu, fullscreen, and gameplay clicks respect object-fit: contain offsets
    GAME.__onClick = function(event, pos = null) {
        const raw = pos || this.__getEventPos(event);
        const scaled = clientToGameCoords(raw.x, raw.y);
        const x = scaled.x - this.__cameraOffset.x;
        const y = scaled.y - this.__cameraOffset.y;

        const clickedObjects = new Set();
        if (this.clickableObjects && this.clickableObjects.size) {
            const clickObject = this.createObject(x, y);
            clickObject.w = clickObject.h = 1;
            this.clickableObjects.forEach(o => {
                if (o.isVisible && o.distanceTo({ x, y }) < o.r) {
                    clickedObjects.add(o);
                }
            });
            clickObject.die();
        }

        let clickHandled = false;
        for (const obj of clickedObjects) {
            if (clickHandled) break;
            clickHandled = !!obj.onclick(x, y, clickedObjects);
        }

        if (!clickHandled) {
            this.onClick(Math.round(x), Math.round(y), clickedObjects);
        }
    };

    let skipNextClickPower = false;

    /**
     * Triggers power button corresponding to coordinates if within left power rail.
     * Aligns with GameMaker room_game_future.room.gmx button placements:
     * - Button 1 (Shield): y=64 (range 0..120)
     * - Button 2 (Oil): y=176 (range 120..232)
     * - Button 3 (Call Fuel): y=288 (range 232..344)
     * - Button 4 (Slowmo): y=400 (range 344..456)
     * - Button 5 (Special): y=512 (range 456..568)
     *
     * @param {number} x - Scaled canvas X coordinate.
     * @param {number} y - Scaled canvas Y coordinate.
     * @returns {boolean} True if power button was targeted.
     */
    function triggerPowerAt(x, y) {
        if (CURRENT_SCENE !== SCENE.GAME && CURRENT_SCENE !== SCENE.TUTORIAL) return false;
        if (x < 0 || x > 105 || y < 0 || y > (GAME.h || CONSTANTS.SCREEN_HEIGHT)) return false;

        if (y < 120 || Math.hypot(x - 50, y - 64) <= 48) {
            handlePowerTrigger('shield');
            return true;
        } else if (y < 232 || Math.hypot(x - 50, y - 176) <= 48) {
            handlePowerTrigger('oil');
            return true;
        } else if (y < 344 || Math.hypot(x - 50, y - 288) <= 48) {
            handlePowerTrigger('callFuel');
            return true;
        } else if (y < 456 || Math.hypot(x - 50, y - 400) <= 48) {
            handlePowerTrigger('slowmo');
            return true;
        } else {
            handlePowerTrigger('special');
            return true;
        }
    }

    /**
     * Checks if a pointer coordinate hits the dashboard steering wheel area.
     *
     * @param {number} x
     * @param {number} y
     * @returns {boolean}
     */
    function isInsideSteeringWheel(x, y) {
        return Math.hypot(x - 850, y - 416) <= 78 || Math.hypot(x - 842, y - 500) <= 55;
    }

    /**
     * Processes a single pointer press in scaled game coordinates.
     *
     * @param {CanvasPointerCoords} pos
     * @param {number|null} touchId
     * @returns {boolean} True if handled as an immediate action (powerup, cheat, or teleport)
     */
    function handleSinglePointerDown(pos, touchId = null) {
        // Power buttons click/touch check on left rail (x <= 105)
        if (triggerPowerAt(pos.x, pos.y)) {
            skipNextClickPower = true;
            return true;
        }

        // Explosive Touch cheat: immediately detonates touched vehicles (obj_crashable event 6)
        if (GAME.explosiveTouch) {
            const cars = getObjectsByTypes(GAME, VEHICLE_TYPES);
            for (const car of cars) {
                if (!car.dead && Math.abs(pos.x - car.x) <= Math.max(car.w, 40) && Math.abs(pos.y - car.y) <= Math.max(car.h, 60)) {
                    car.crash?.(0, 0);
                    if (typeof MUSIC !== 'undefined' && MUSIC.cache) MUSIC.play('explosion');
                    shakeCamera(15, 8);
                    return true;
                }
            }
        }

        // Teleport Road click check
        if (GAME.teleportEnabled && pos.x >= CONSTANTS.ROAD_LEFT_BORDER && pos.x <= CONSTANTS.ROAD_RIGHT_BORDER) {
            GAME.teleportEnabled = false;
            GAME.slowmoActive = false;
            if (PLAYER && !PLAYER.dead) {
                PLAYER.x = pos.x;
                PLAYER.y = pos.y;
                PLAYER.teleportFlash();
                if (typeof MUSIC !== 'undefined' && MUSIC.cache) MUSIC.play('teleport');
            }
            return true;
        }

        if (isInsideSteeringWheel(pos.x, pos.y)) {
            touchpadDragging = true;
            steeringTouchId = touchId;
            if (HUD_CONTROLLER) HUD_CONTROLLER.touchpadActive = true;
        } else if (pos.x >= CONSTANTS.ROAD_LEFT_BORDER && pos.x <= CONSTANTS.ROAD_RIGHT_BORDER) {
            roadTouchActive = true;
            steeringTouchId = touchId;
        }
        return false;
    }

    /**
     * Handles pointer down interaction on the game canvas.
     *
     * @param {MouseEvent | TouchEvent} e - Pointer down event.
     * @returns {void}
     */
    const onPointerDown = (e) => {
        if (CURRENT_SCENE !== SCENE.GAME && CURRENT_SCENE !== SCENE.TUTORIAL) return;

        if (e.changedTouches && e.changedTouches.length > 0) {
            let handledAction = false;
            for (const touch of Array.from(e.changedTouches)) {
                const pos = clientToGameCoords(touch.clientX, touch.clientY);
                if (handleSinglePointerDown(pos, touch.identifier)) {
                    handledAction = true;
                }
            }
            if (handledAction) {
                e.preventDefault?.();
            }
            return;
        }

        const pos = getCoords(e);
        if (handleSinglePointerDown(pos, null)) {
            e.preventDefault?.();
        }
    };

    /**
     * Handles pointer move interaction for touch wheel and vehicle steering.
     *
     * @param {MouseEvent | TouchEvent} e - Pointer move event.
     * @returns {void}
     */
    const onPointerMove = (e) => {
        if (CURRENT_SCENE !== SCENE.GAME && CURRENT_SCENE !== SCENE.TUTORIAL) return;
        if (!touchpadDragging && !roadTouchActive) return;

        let pos;
        if (e.touches && e.touches.length > 0) {
            const match = steeringTouchId !== null
                ? Array.from(e.touches).find(t => t.identifier === steeringTouchId)
                : e.touches[0];
            if (!match) return;
            pos = clientToGameCoords(match.clientX, match.clientY);
            e.preventDefault?.();
        } else {
            pos = getCoords(e);
        }

        if (touchpadDragging) {
            const wheelCenterX = 850;
            const wheelCenterY = 416;
            const dx = pos.x - wheelCenterX;
            const dy = pos.y - wheelCenterY;

            if (HUD_CONTROLLER) {
                HUD_CONTROLLER.touchAngle = (Math.atan2(dy, dx) * 180) / Math.PI - 90;
            }
            GAME.touchLeft = dx < -12;
            GAME.touchRight = dx > 12;
            GAME.touchUp = dy < -12;
            GAME.touchDown = dy > 12;
        } else if (roadTouchActive && PLAYER && !PLAYER.dead) {
            const tolerance = 8;
            GAME.touchLeft = pos.x < PLAYER.x - tolerance;
            GAME.touchRight = pos.x > PLAYER.x + tolerance;
            GAME.touchUp = pos.y < PLAYER.y - tolerance;
            GAME.touchDown = pos.y > PLAYER.y + tolerance;
        }
    };

    /**
     * Resets touchpad and direct touch states on pointer release.
     *
     * @param {MouseEvent | TouchEvent} [e]
     * @returns {void}
     */
    const onPointerUp = (e) => {
        if (e && e.changedTouches && steeringTouchId !== null) {
            const endedSteering = Array.from(e.changedTouches).some(t => t.identifier === steeringTouchId);
            if (!endedSteering && e.touches && e.touches.length > 0) {
                return;
            }
        }
        touchpadDragging = false;
        roadTouchActive = false;
        steeringTouchId = null;
        if (HUD_CONTROLLER) {
            HUD_CONTROLLER.touchpadActive = false;
            HUD_CONTROLLER.touchAngle = 0;
        }
        GAME.touchLeft = false;
        GAME.touchRight = false;
        GAME.touchUp = false;
        GAME.touchDown = false;
    };

    canvas.addEventListener('mousedown', onPointerDown);
    canvas.addEventListener('mousemove', onPointerMove);
    window.addEventListener('mouseup', onPointerUp);
    canvas.addEventListener('touchstart', onPointerDown, { passive: false });
    canvas.addEventListener('touchmove', onPointerMove, { passive: false });
    window.addEventListener('touchend', onPointerUp);
    window.addEventListener('touchcancel', onPointerUp);

    if (typeof ActualAudioManager !== 'undefined') {
        MUSIC = new ActualAudioManager();
        if (typeof window !== 'undefined') {
            window.MUSIC = MUSIC;
        }
        initMusic();
    } else if (typeof GSongLib !== 'undefined') {
        MUSIC = new GSongLib();
        if (typeof window !== 'undefined') {
            window.MUSIC = MUSIC;
        }
        initMusic();
    }

    GAME.topScore = 0;
    GAME.totalCash = 0;
    GAME.selectedCar = CONSTANTS.CAR_TYPES.SPEEDER;
    GAME.unlockedCars = { 'SPEEDER 5000': true, 'DELORIAN': true, 'BEER TRUCK': true };
    GAME.unlockedAchievements = {};
    GAME.tutorialCompleted = false;
    GAME.hasSeenFirstRun = false;
    GAME.totalDistance = 0;
    GAME.carsKilled = 0;
    GAME.copsKilled = 0;
    GAME.secondsPlayed = 0;
    GAME.cheatingWarning = false;
    GAME.cheatUsed = 0;
    GAME.cheat42 = false;
    GAME.wantedLevel = 0;
    GAME.slowmoActive = false;

    // Create World Entities synchronously
    ROAD = new GEORoad(GAME);
    GAME.addObject(ROAD);

    PLAYER = new GEOPlayer(GAME);
    PLAYER.carType = GAME.selectedCar;
    GAME.addObject(PLAYER);

    HUD_CONTROLLER = new HUD(GAME);

    // Create UI Scenes synchronously
    MAIN_MENU = new MainMenu(GAME, {
        onStart: () => switchScene(SCENE.GAME),
        onGarage: () => switchScene(SCENE.GARAGE),
        onTutorial: () => switchScene(SCENE.TUTORIAL),
        onTrophies: () => switchScene(SCENE.TROPHIES)
    });

    GARAGE_VIEW = new Garage(GAME, {
        onBack: () => switchScene(SCENE.MENU)
    });

    ACHIEVEMENTS_VIEW = new AchievementsView(GAME, {
        onBack: () => switchScene(SCENE.MENU),
        onCheatCode: () => {
            if (!GAME.cheatingWarning) {
                alert("Warning!\nYou are about to cheat.\nThis is not just immoral, but will never be forgiven!");
                GAME.cheatingWarning = true;
            }
            const code = prompt("Enter cheatcode:", "");
            if (code !== null) {
                const res = applyCheatCode(code, GAME);
                if (res.sound && typeof MUSIC !== 'undefined' && MUSIC.cache) {
                    MUSIC.play(res.sound);
                }
                if (res.coinsToSpawn) {
                    for (let i = 0; i < Math.min(res.coinsToSpawn, 30); i++) {
                        const coin = new GEOCoin(GAME, {
                            x: Math.random() * GAME.w,
                            y: Math.random() * GAME.h,
                            isFlyingCoin: true,
                            flyDelay: Math.floor(Math.random() * 30)
                        });
                        GAME.addObject(coin);
                    }
                }
                alert(res.message);
                GAME.saveGameState();
            }
        }
    });

    PAUSE_VIEW = new PauseMenu(GAME, {
        onResume: () => {
            CURRENT_SCENE = (TUTORIAL_VIEW ? SCENE.TUTORIAL : SCENE.GAME);
            GAME.paused = false;
        },
        onMenu: () => {
            GAME.paused = false;
            switchScene(SCENE.MENU);
        }
    });

    STORAGE = new GameStorage();
    if (typeof window !== 'undefined') {
        window.STORAGE = STORAGE;
    }

    // Save callback helper
    GAME.saveGameState = async () => {
        await STORAGE.save({
            topScore: GAME.topScore,
            cash: GAME.totalCash,
            selectedCar: GAME.selectedCar,
            unlockedCars: GAME.unlockedCars,
            achievements: GAME.unlockedAchievements,
            tutorialCompleted: Boolean(GAME.tutorialCompleted || (GAME.unlockedAchievements && GAME.unlockedAchievements['Learned'])),
            hasSeenFirstRun: GAME.hasSeenFirstRun,
            totalDistance: GAME.totalDistance,
            carsKilled: GAME.carsKilled,
            copsKilled: GAME.copsKilled,
            secondsPlayed: GAME.secondsPlayed,
            cheatingWarning: GAME.cheatingWarning,
            cheatUsed: GAME.cheatUsed,
            cheat42: GAME.cheat42
        });
    };

    // Unlock achievement helper
    GAME.unlockAchievement = (name, level = 1) => {
        if (canUnlockAchievement(GAME.unlockedAchievements, name, level)) {
            GAME.unlockedAchievements[name] = level;
            const item = ACHIEVEMENTS_CATALOG[name];
            HUD_CONTROLLER.showBanner(name, item?.description || 'Achievement Unlocked!', item?.icon || '🏆', 120, true);
            GAME.saveGameState();
        }
    };

    // Asynchronously load persistent state
    const saved = await STORAGE.load();
    if (saved) {
        if (saved.topScore !== undefined) GAME.topScore = saved.topScore;
        if (saved.cash !== undefined) GAME.totalCash = saved.cash;
        if (saved.selectedCar) {
            GAME.selectedCar = saved.selectedCar;
            if (PLAYER) PLAYER.carType = saved.selectedCar;
        }
        if (saved.unlockedCars) GAME.unlockedCars = { ...GAME.unlockedCars, ...saved.unlockedCars };
        if (saved.achievements) GAME.unlockedAchievements = { ...GAME.unlockedAchievements, ...saved.achievements };
        if (saved.tutorialCompleted) GAME.tutorialCompleted = true;
        if (saved.hasSeenFirstRun) {
            GAME.hasSeenFirstRun = true;
            if (MAIN_MENU) MAIN_MENU.showWelcomeModal = false;
        }
        if (saved.totalDistance !== undefined) GAME.totalDistance = saved.totalDistance;
        if (saved.carsKilled !== undefined) GAME.carsKilled = saved.carsKilled;
        if (saved.copsKilled !== undefined) GAME.copsKilled = saved.copsKilled;
        if (saved.secondsPlayed !== undefined) GAME.secondsPlayed = saved.secondsPlayed;
        if (saved.cheatingWarning !== undefined) GAME.cheatingWarning = Boolean(saved.cheatingWarning);
        if (saved.cheatUsed !== undefined) GAME.cheatUsed = saved.cheatUsed;
        if (saved.cheat42 !== undefined) GAME.cheat42 = Boolean(saved.cheat42);
    }

    if (!GAME.hasSeenFirstRun) {
        HUD_CONTROLLER.showBanner(
            "Welcome traveler",
            "We are really excited to see you playing this game. Do you want to start with tutorial?",
            "🏎️",
            240
        );
    }

    GAME.shakeCamera = shakeCamera;

    // Game Destruction Callbacks
    GAME.onCarDestroyed = (car) => {
        const carType = (car && car.t) || 'traffic';
        SESSION_STATS = recordKill(SESSION_STATS, carType === 'police' ? 'police' : 'traffic');
        GAME.carsKilled = (GAME.carsKilled || 0) + 1;
        if (!car || car.t === 'traffic' || car.t === 'ambulance' || car.t === 'moneycar') {
            GAME.wantedLevel = updateWantedLevel(GAME.wantedLevel, 'civilian');
            if (GAME.firstCops && GAME.wantedLevel >= 1) {
                GAME.firstCops = false;
                POLICE_DISPATCH_TIMER = 0;
                POLICE_DISPATCH_DELAY = typeof getFirstCopsDispatchDelay === 'function' ? getFirstCopsDispatchDelay(40) : 160;
            }
        }
        if (SESSION_STATS.carsKilled >= 10) {
            GAME.unlockAchievement('Speed Demon');
        }
    };

    GAME.onPoliceDestroyed = (cop) => {
        SESSION_STATS = recordKill(SESSION_STATS, 'police');
        GAME.wantedLevel = updateWantedLevel(GAME.wantedLevel, 'cop');
        GAME.copsKilled = (GAME.copsKilled || 0) + 1;
        if (SESSION_STATS.copsKilled >= 5) {
            GAME.unlockAchievement('Cop Buster');
        }
        const activeCops = [...(GAME.objectsOfTypes('police') || [])].filter(c => c !== cop && !c.dead);
        if (activeCops.length === 0) {
            POLICE_DISPATCH_TIMER = 0;
            POLICE_DISPATCH_DELAY = typeof getPoliceDispatchInterval === 'function' ? getPoliceDispatchInterval(GAME.wantedLevel, 40) : 200;
        }
    };

    GAME.onPoliceSquadCleared = () => {
        POLICE_DISPATCH_TIMER = 0;
        POLICE_DISPATCH_DELAY = typeof getPoliceDispatchInterval === 'function' ? getPoliceDispatchInterval(GAME.wantedLevel, 40) : 200;
    };

    GAME.onCoinCollected = (amount) => {
        SESSION_STATS = addCash(SESSION_STATS, amount);
        GAME.totalCash = (GAME.totalCash || 0) + amount;
        GAME.saveGameState();
        if (GAME.totalCash >= 100) {
            GAME.unlockAchievement('Pirate Plunder');
        }
    };

    GAME.onGameOver = () => {
        if (CURRENT_SCENE === SCENE.MENU) {
            return;
        }
        if (CURRENT_SCENE === SCENE.TUTORIAL) {
            GAME.unlockAchievement?.('Die young');
            startTutorial();
            return;
        }

        GAME.wantedLevel = 0;
        GAME.firstCops = true;
        POLICE_DISPATCH_TIMER = 0;
        if (SESSION_STATS.distance > (GAME.topScore || 0)) {
            GAME.topScore = SESSION_STATS.distance;
            SESSION_STATS.newTopScoreAchieved = true;
            GAME.unlockAchievement('New top score!');
        }
        GAME.totalDistance = (GAME.totalDistance || 0) + SESSION_STATS.distance;
        GAME.saveGameState();

        ENDGAME_VIEW = new EndgameScroll(GAME, SESSION_STATS, {
            onRestart: () => switchScene(SCENE.GAME),
            onMenu: () => switchScene(SCENE.MENU)
        });
        if (GAME && GAME.policeSirenActive) {
            GAME.policeSirenActive = false;
            if (typeof MUSIC !== 'undefined') {
                MUSIC.stop('siren');
            }
        }
        CURRENT_SCENE = SCENE.ENDGAME;
        if (typeof MUSIC !== 'undefined' && MUSIC.cache) {
            MUSIC.play('game_over_theme');
        }
    };

    // Engine Step Loop
    GAME.onStep = () => {
        if (GAME.stepIndex % 40 === 0) {
            GAME.secondsPlayed = (GAME.secondsPlayed || 0) + 1;
        }

        // Synchronize police emergency siren to active non-dead police presence visible in viewport
        const hasPolice = (CURRENT_SCENE === SCENE.GAME) && (!GAME.paused) &&
            [...(GAME.objectsOfTypes('police') || []), ...(GAME.objectsOfTypes('police_heli') || [])].some(p => !p.dead && p.y <= (GAME.h || 568) && p.y >= -100);
        if (hasPolice) {
            if (!GAME.policeSirenActive) {
                GAME.policeSirenActive = true;
                if (typeof MUSIC !== 'undefined' && MUSIC.cache) {
                    MUSIC.play('siren', -1);
                }
            }
        } else {
            if (GAME.policeSirenActive) {
                GAME.policeSirenActive = false;
                if (typeof MUSIC !== 'undefined') {
                    MUSIC.stop('siren');
                }
            }
        }

        // 1. Scene-specific updates
        if (CURRENT_SCENE === SCENE.MENU) {
            // Autonomous ambient cruising on highway matching obj_player_main_menu
            if (PLAYER) {
                PLAYER.fuel = CONSTANTS.FUEL_MAX;
                if (!PLAYER.menuTargetX || Math.abs(PLAYER.x - PLAYER.menuTargetX) < 4) {
                    PLAYER.bankAngle = adjustAngleSmoothly(PLAYER.bankAngle, 0, 4);
                    if (Math.random() < 0.02) {
                        PLAYER.menuTargetX = CONSTANTS.LANES_UP[Math.floor(Math.random() * CONSTANTS.LANES_UP.length)];
                    }
                } else {
                    const dx = PLAYER.menuTargetX - PLAYER.x;
                    PLAYER.x += Math.sign(dx) * 2;
                    PLAYER.bankAngle = adjustAngleSmoothly(PLAYER.bankAngle, dx > 0 ? 12 : -12, 4);
                }
                if (!PLAYER.menuTargetY || Math.abs(PLAYER.y - PLAYER.menuTargetY) < 4) {
                    if (Math.random() < 0.01) {
                        PLAYER.menuTargetY = 320 + Math.random() * 160;
                    }
                } else {
                    PLAYER.y += Math.sign(PLAYER.menuTargetY - PLAYER.y) * 1.5;
                }
                // Keep menu car strictly inside visible road bounds so it never leaves off screen
                const minX = CONSTANTS.ROAD_LEFT_BORDER + (PLAYER.wh || 20);
                const maxX = CONSTANTS.ROAD_RIGHT_BORDER - (PLAYER.wh || 20);
                const maxY = (GAME.h || CONSTANTS.SCREEN_HEIGHT || 568) - 80;
                PLAYER.x = Math.max(minX, Math.min(maxX, PLAYER.x));
                PLAYER.y = Math.max(80, Math.min(maxY, PLAYER.y));
                PLAYER.ia = PLAYER.bankAngle;
            }
            return;
        }

        if (CURRENT_SCENE === SCENE.GARAGE) {
            GARAGE_VIEW.step();
            return;
        }

        if (CURRENT_SCENE === SCENE.TUTORIAL && TUTORIAL_VIEW) {
            TUTORIAL_VIEW.step();
        }

        if (CURRENT_SCENE === SCENE.ENDGAME && ENDGAME_VIEW) {
            ENDGAME_VIEW.step();
            return;
        }

        if (CURRENT_SCENE === SCENE.GAME || CURRENT_SCENE === SCENE.TUTORIAL) {
            POWER_STATE = tickPowerTimers(POWER_STATE);

            // DeLorian 88 MPH Time Warp Step Update (matching GM obj_btn_special)
            if (GAME.delorianActive) {
                GAME.delorianTick = (GAME.delorianTick || 0) + 1;
                const tick = GAME.delorianTick;

                if (tick < 120) {
                    // Accelerate road speed up to 80 px/step
                    GAME.roadSpeed = Math.min(80, (GAME.roadSpeed || CONSTANTS.ROAD_SPEED) + 1);
                } else if (tick === 120) {
                    // 88 MPH reached: Time Jump!
                    GAME.roadSpeed = 80;
                    for (const cop of [...GAME.objectsOfTypes('police')]) {
                        if (cop && !cop.dead) cop.crash?.();
                    }
                    GAME.wantedLevel = 0;
                    GAME.skinset = (GAME.skinset === 'CLASSIC' ? 'FUTURE' : 'CLASSIC');
                    if (typeof MUSIC !== 'undefined' && MUSIC.cache) {
                        MUSIC.play('teleport');
                        if (GAME.skinset === 'CLASSIC') MUSIC.play('music_bonkers');
                        else MUSIC.play('music_insane');
                    }
                    const timelineName = (GAME.skinset === 'CLASSIC') ? '1987' : 'Hypergate';
                    HUD_CONTROLLER.showBanner('TIMELINE SHIFT!', `Shifted to ${timelineName} timeline!`, '🌀');
                } else if (tick > 120 && tick <= 200) {
                    // Decelerate back to 7 px/step
                    if (GAME.roadSpeed > CONSTANTS.ROAD_SPEED) {
                        GAME.roadSpeed--;
                    }
                } else if (tick > 200) {
                    GAME.roadSpeed = CONSTANTS.ROAD_SPEED;
                    GAME.delorianActive = false;
                    GAME.teleportEnabled = false;
                }
            } else {
                GAME.roadSpeed = CONSTANTS.ROAD_SPEED;
            }

            SESSION_STATS = updateDistance(SESSION_STATS, GAME.roadSpeed || CONSTANTS.ROAD_SPEED, !PLAYER.dead);
            HUD_CONTROLLER.step();

            // Top score line spawn check (matching obj_top_score_line)
            if (SESSION_STATS.topScore > 0 && !SESSION_STATS.newTopScoreAchieved && SESSION_STATS.distance >= SESSION_STATS.topScore) {
                if (!GAME.topScoreLineSpawned) {
                    GAME.topScoreLineSpawned = true;
                    if (typeof GEOTopScoreLine !== 'undefined') {
                        const line = new GEOTopScoreLine(GAME, {
                            topScore: SESSION_STATS.topScore,
                            onCross: () => {
                                SESSION_STATS.newTopScoreAchieved = true;
                                const randomMsg = typeof getRandomTopScoreMessage === 'function' ? getRandomTopScoreMessage() : "To infinity… and beyond!";
                                HUD_CONTROLLER.showBanner('NEW TOP SCORE!', randomMsg, '🏆');
                                GAME.unlockAchievement('New top score!');
                                if (typeof MUSIC !== 'undefined' && MUSIC.cache) MUSIC.play('yay');
                            }
                        });
                        GAME.addObject(line);
                    }
                }
            }

            // Proximity Autoshield Cheat Check (matching obj_player autoshield)
            if (GAME.autoshield && PLAYER && !PLAYER.dead && !PLAYER.shieldActive) {
                const shieldRadius = PLAYER.h * 1.7;
                const nearby = getObjectsByTypes(GAME, VEHICLE_TYPES);
                const threat = nearby.find(c => !c.dead && Math.hypot(c.x - PLAYER.x, c.y - PLAYER.y) <= shieldRadius);
                if (threat && (!POWER_STATE || POWER_STATE.shieldCooldown <= 0)) {
                    handlePowerTrigger('shield');
                }
            }

            // Periodic Gas Spawning (only in active race, not tutorial)
            if (CURRENT_SCENE === SCENE.GAME) {
                if (!GAME.delorianActive) GAS_SPAWN_TIMER++;
                if (GAS_SPAWN_TIMER >= 240) {
                    GAS_SPAWN_TIMER = 0;
                    const gas = new GEOGasCan(GAME);
                    GAME.addObject(gas);
                }
            }

            // Police Dispatch based on authentic GameMaker pursuit logic (only in active race, not tutorial)
            if (CURRENT_SCENE === SCENE.GAME && !GAME.delorianActive && GAME.wantedLevel >= 1 && (!PLAYER || !PLAYER.maskActive)) {
                if (GAME.firstCops) {
                    GAME.firstCops = false;
                    POLICE_DISPATCH_TIMER = 0;
                    POLICE_DISPATCH_DELAY = typeof getFirstCopsDispatchDelay === 'function' ? getFirstCopsDispatchDelay(40) : 160;
                }

                const activeCops = [...(GAME.objectsOfTypes('police') || [])].filter(c => !c.dead);
                if (activeCops.length === 0) {
                    if (!Number.isFinite(POLICE_DISPATCH_DELAY) || POLICE_DISPATCH_DELAY <= 0) {
                        POLICE_DISPATCH_DELAY = typeof getPoliceDispatchInterval === 'function' ? getPoliceDispatchInterval(GAME.wantedLevel, 40) : 200;
                    }
                    POLICE_DISPATCH_TIMER++;
                    if (POLICE_DISPATCH_TIMER >= POLICE_DISPATCH_DELAY) {
                        POLICE_DISPATCH_TIMER = 0;
                        POLICE_DISPATCH_DELAY = typeof getPoliceDispatchInterval === 'function' ? getPoliceDispatchInterval(GAME.wantedLevel, 40) : 200;
                        const level = Math.floor(GAME.wantedLevel);

                        if (level === 1) {
                            const cmd = Math.random() < 0.5 ? 'LEFT' : 'RIGHT';
                            spawnVehicleWithPriority(GAME, new GEOPoliceCar(GAME, { command: cmd }));
                        } else if (level === 2) {
                            spawnVehicleWithPriority(GAME, new GEOPoliceCar(GAME, { command: 'LEFT' }));
                            spawnVehicleWithPriority(GAME, new GEOPoliceCar(GAME, { command: 'RIGHT' }));
                        } else if (level === 3) {
                            spawnVehicleWithPriority(GAME, new GEOPoliceCar(GAME, { command: 'LEFT' }));
                            spawnVehicleWithPriority(GAME, new GEOPoliceCar(GAME, { command: 'RIGHT' }));
                            spawnVehicleWithPriority(GAME, new GEOPoliceCar(GAME, { command: 'DIRECT' }));
                        } else if (level === 4) {
                            spawnVehicleWithPriority(GAME, new GEOPoliceCar(GAME, { command: 'LEFT' }));
                            spawnVehicleWithPriority(GAME, new GEOPoliceCar(GAME, { command: 'RIGHT' }));
                            spawnVehicleWithPriority(GAME, new GEOPoliceCar(GAME, { command: 'DIRECT' }));
                            if ([...GAME.objectsOfTypes('police_heli')].length === 0) {
                                GAME.addObject(new GEOPoliceHeli(GAME));
                            }
                        } else if (level >= 5) {
                            spawnVehicleWithPriority(GAME, new GEOPoliceCar(GAME, { command: 'RAMMER' }));
                            spawnVehicleWithPriority(GAME, new GEOPoliceCar(GAME, { command: 'LEFT' }));
                            spawnVehicleWithPriority(GAME, new GEOPoliceCar(GAME, { command: 'RIGHT' }));
                            spawnVehicleWithPriority(GAME, new GEOPoliceCar(GAME, { command: 'DIRECT' }));
                            if ([...GAME.objectsOfTypes('police_heli')].length === 0) {
                                GAME.addObject(new GEOPoliceHeli(GAME));
                            }
                        }
                    }
                }
            }
        }

        // 2. Traffic Spawning (active ONLY in GAME mode)
        // Matching GameMaker obj_controller_game: for (var i = 0; i < 2; i++) if (shouldSpawnCar)
        if (CURRENT_SCENE === SCENE.GAME && !GAME.slowmoActive && !GAME.delorianActive) {
            const currentTrafficCount = getObjectsByTypes(GAME, ['traffic', 'ambulance', 'moneycar']).filter(c => !c.dead).length;
            if (currentTrafficCount < 7) {
                for (let i = 0; i < 2; i++) {
                    if (shouldSpawnCar(SESSION_STATS.distance)) {
                        const laneIndex = Math.floor(Math.random() * 6);
                        const cfg = getCarSpawnConfig(laneIndex);
                        spawnVehicleWithPriority(GAME, new GEOTrafficCar(GAME, cfg));
                    }
                }
            }

            // Rare chance for Ambulance or MoneyCar (matching GameMaker rates)
            if (Math.random() < (1 / 1500) && [...GAME.objectsOfTypes('ambulance')].length === 0) {
                const ambLane = CONSTANTS.LANES_UP[Math.floor(Math.random() * CONSTANTS.LANES_UP.length)];
                spawnVehicleWithPriority(GAME, new GEOAmbulance(GAME, { x: ambLane, y: -80 }));
            } else if (Math.random() < (1 / 1250) && [...GAME.objectsOfTypes('moneycar')].length === 0) {
                const mcLane = CONSTANTS.LANES_UP[Math.floor(Math.random() * CONSTANTS.LANES_UP.length)];
                spawnVehicleWithPriority(GAME, new GEOMoneyCar(GAME, { x: mcLane, y: -80 }));
            }
        }
    };

    // Engine Render Loop: Ensure UI and HUD overlays render on top of world entities
    /**
     * Renders HUD and scene overlays on top of the world canvas.
     *
     * @param {CanvasRenderingContext2D} ctx - Canvas rendering context.
     * @returns {void}
     */
    function renderOverlay(ctx) {
        const hasShake = CAMERA_SHAKE_TIMER > 0;
        if (hasShake) {
            CAMERA_SHAKE_TIMER--;
            const ox = (Math.random() - 0.5) * 2 * CAMERA_SHAKE_MAGNITUDE;
            const oy = (Math.random() - 0.5) * 2 * CAMERA_SHAKE_MAGNITUDE;
            ctx.save();
            ctx.translate(ox, oy);
        }

        // 1. Draw In-Game HUD if in race or tutorial
        if (CURRENT_SCENE === SCENE.GAME || CURRENT_SCENE === SCENE.TUTORIAL) {
            HUD_CONTROLLER.draw(ctx, PLAYER, SESSION_STATS, POWER_STATE);
            if (CURRENT_SCENE === SCENE.TUTORIAL && TUTORIAL_VIEW) {
                TUTORIAL_VIEW.draw(ctx);
            }
            drawScreenEffects(ctx);
        }

        // 2. Overlay Scenes
        if (CURRENT_SCENE === SCENE.MENU) {
            MAIN_MENU.draw(ctx);
            HUD_CONTROLLER.drawBanner(ctx);
        } else if (CURRENT_SCENE === SCENE.GARAGE) {
            GARAGE_VIEW.draw(ctx);
        } else if (CURRENT_SCENE === SCENE.TROPHIES) {
            ACHIEVEMENTS_VIEW.draw(ctx);
        } else if (CURRENT_SCENE === SCENE.PAUSED) {
            PAUSE_VIEW.draw(ctx);
        } else if (CURRENT_SCENE === SCENE.ENDGAME && ENDGAME_VIEW) {
            ENDGAME_VIEW.draw(ctx);
        }

        if (hasShake) {
            ctx.restore();
        }
    }

    if (GAME.__draw) {
        const originalDraw = GAME.__draw.bind(GAME);
        GAME.__draw = function() {
            originalDraw();
            renderOverlay(this.ctx);
        };
    } else {
        GAME.onDraw = renderOverlay;
    }

    // Pointer Click Handling
    GAME.onClick = (x, y) => {
        // 1. Tutorial click must take priority over banner dismiss
        if (CURRENT_SCENE === SCENE.TUTORIAL && TUTORIAL_VIEW) {
            if (TUTORIAL_VIEW.handleClick(x, y)) return;
        }

        // Dismiss active banner when clicked (matching obj_ingame_message click event)
        if (HUD_CONTROLLER && HUD_CONTROLLER.activeBanner && y <= 90 && x >= 150 && x <= 750) {
            HUD_CONTROLLER.dismissActiveBanner();
            return;
        }

        // Explosive Touch Cheat: touching any vehicle detonates it (obj_crashable event 6)
        if (GAME.explosiveTouch && (CURRENT_SCENE === SCENE.GAME || CURRENT_SCENE === SCENE.TUTORIAL)) {
            const cars = getObjectsByTypes(GAME, VEHICLE_TYPES);
            for (const car of cars) {
                if (!car.dead && Math.abs(x - car.x) <= Math.max(car.w, 40) && Math.abs(y - car.y) <= Math.max(car.h, 60)) {
                    car.crash?.(0, 0);
                    if (typeof MUSIC !== 'undefined' && MUSIC.cache) MUSIC.play('explosion');
                    shakeCamera(15, 8);
                    return;
                }
            }
        }

        if (CURRENT_SCENE === SCENE.MENU) {
            MAIN_MENU.handleClick(x, y);
        } else if (CURRENT_SCENE === SCENE.GARAGE) {
            GARAGE_VIEW.handleClick(x, y);
        } else if (CURRENT_SCENE === SCENE.TROPHIES) {
            ACHIEVEMENTS_VIEW.handleClick(x, y);
        } else if (CURRENT_SCENE === SCENE.PAUSED) {
            PAUSE_VIEW.handleClick(x, y);
        } else if (CURRENT_SCENE === SCENE.ENDGAME && ENDGAME_VIEW) {
            ENDGAME_VIEW.handleClick(x, y);
        } else if (CURRENT_SCENE === SCENE.GAME || CURRENT_SCENE === SCENE.TUTORIAL) {
            // Check teleport target click
            if (GAME.teleportEnabled && x >= CONSTANTS.ROAD_LEFT_BORDER && x <= CONSTANTS.ROAD_RIGHT_BORDER) {
                GAME.teleportEnabled = false;
                GAME.slowmoActive = false;
                if (PLAYER && !PLAYER.dead) {
                    PLAYER.x = x;
                    PLAYER.y = y;
                    PLAYER.teleportFlash();
                    if (typeof MUSIC !== 'undefined' && MUSIC.cache) MUSIC.play('teleport');
                }
                return;
            }

            // Check left power buttons clicks (skip if already triggered by mousedown/touchstart for this tap)
            if (skipNextClickPower) {
                skipNextClickPower = false;
                if (x >= 0 && x <= 105) return;
            }
            if (triggerPowerAt(x, y)) return;
        }
    };

    // Keyboard Hotkey Triggers (supporting key strings and keyEvent codes across layouts)
    GAME.onKeyDown = (key, event) => {
        if (key === 'Escape' || key === 'p' || key === 'P') {
            if (CURRENT_SCENE === SCENE.GAME || CURRENT_SCENE === SCENE.TUTORIAL) {
                CURRENT_SCENE = SCENE.PAUSED;
                GAME.paused = true;
                if (GAME && GAME.policeSirenActive) {
                    GAME.policeSirenActive = false;
                    if (typeof MUSIC !== 'undefined') {
                        MUSIC.stop('siren');
                    }
                }
                return;
            } else if (CURRENT_SCENE === SCENE.PAUSED) {
                CURRENT_SCENE = (TUTORIAL_VIEW ? SCENE.TUTORIAL : SCENE.GAME);
                GAME.paused = false;
                return;
            } else if (CURRENT_SCENE === SCENE.GARAGE || CURRENT_SCENE === SCENE.TROPHIES) {
                switchScene(SCENE.MENU);
                return;
            }
        }

        if (CURRENT_SCENE === SCENE.PAUSED) {
            if (key === 'Enter' || key === ' ') {
                CURRENT_SCENE = (TUTORIAL_VIEW ? SCENE.TUTORIAL : SCENE.GAME);
                GAME.paused = false;
                return;
            } else if (key === 'm' || key === 'M' || key === 'Backspace') {
                switchScene(SCENE.MENU);
                return;
            }
        }

        if (CURRENT_SCENE === SCENE.MENU) {
            const tutorialDone = Boolean(GAME.tutorialCompleted || (GAME.unlockedAchievements && GAME.unlockedAchievements['Learned']));
            if (key === '1' || event?.code === 'Digit1') switchScene(SCENE.GAME);
            else if (key === '2' || event?.code === 'Digit2') {
                if (tutorialDone) switchScene(SCENE.GARAGE);
            }
            else if (key === '3' || event?.code === 'Digit3') switchScene(SCENE.TROPHIES);
            else if (key === '4' || event?.code === 'Digit4' || key === 't' || key === 'T') switchScene(SCENE.TUTORIAL);
            return;
        }

        if (CURRENT_SCENE === SCENE.GARAGE) {
            if (key === 'ArrowLeft' || key === 'a' || key === 'A') {
                GARAGE_VIEW?.prevCar();
            } else if (key === 'ArrowRight' || key === 'd' || key === 'D') {
                GARAGE_VIEW?.nextCar();
            } else if (key === 'Enter' || key === ' ') {
                GARAGE_VIEW?.confirmSelection();
            } else if (key === 'Backspace') {
                switchScene(SCENE.MENU);
            }
            return;
        }

        if (CURRENT_SCENE === SCENE.TROPHIES) {
            if (key === 'Backspace') {
                switchScene(SCENE.MENU);
            }
            return;
        }

        if (CURRENT_SCENE === SCENE.GAME || CURRENT_SCENE === SCENE.TUTORIAL) {
            const isK = (k, code, numpad) => {
                return key === k || event?.key === k || event?.code === code || event?.code === numpad;
            };

            if (isK('1', 'Digit1', 'Numpad1')) handlePowerTrigger('shield');
            else if (isK('2', 'Digit2', 'Numpad2')) handlePowerTrigger('oil');
            else if (isK('3', 'Digit3', 'Numpad3')) handlePowerTrigger('callFuel');
            else if (isK('4', 'Digit4', 'Numpad4')) handlePowerTrigger('slowmo');
            else if (isK('5', 'Digit5', 'Numpad5') || key === ' ' || event?.code === 'Space') handlePowerTrigger('special');
        }
    };

    // Authentic fixed-timestep simulation loop (40 FPS / 25ms per step matching GM room_speed=40)
    GAME.run = function() {
        const _this = this;
        _this.stepIndex = 0;
        const TARGET_FPS = 40;
        const STEP_MS = 1000 / TARGET_FPS; // 25ms
        let lastTime = (typeof performance !== 'undefined' ? performance.now() : Date.now());
        let accumulator = 0;

        async function loop(now) {
            const currentTime = (typeof now === 'number' && now > 0) ? now : (typeof performance !== 'undefined' ? performance.now() : Date.now());
            if (!_this.paused) {
                const delta = Math.min(currentTime - lastTime, 250); // clamp spiral
                lastTime = currentTime;
                accumulator += delta;

                while (accumulator >= STEP_MS) {
                    await _this.__step();
                    _this.__checkCollisions();
                    _this.__removeDeadObjects();
                    _this.stepIndex++;
                    accumulator -= STEP_MS;
                }
            } else {
                lastTime = currentTime;
                accumulator = 0;
            }

            _this.__draw();

            if (_this.headless) {
                setTimeout(() => loop(Date.now()), STEP_MS);
            } else {
                window.requestAnimationFrame(loop);
            }
        }

        if (_this.headless) {
            loop(Date.now());
        } else {
            window.requestAnimationFrame(loop);
        }
    };

    // Start with Main Menu
    setupMenuAmbience();
    GAME.run();
    console.debug('[GAME] HighwayHighSpeed GEG initialized with all systems');
}

if (typeof window !== 'undefined') {
    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        initGame();
    } else {
        window.addEventListener('DOMContentLoaded', initGame);
    }
}
