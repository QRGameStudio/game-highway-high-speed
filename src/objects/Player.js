// Player vehicle entity for HighwayHighSpeed GEG

/**
 * @typedef {Object} TeleportEffect
 * @property {number} radius Current expansion radius in pixels
 * @property {number} alpha Current opacity value from 0 to 1
 */

class GEOPlayer extends GEO {
    /**
     * @param {GEG} game
     * @param {Object} [config]
     */
    constructor(game, config = {}) {
        super(game);
        this.t = 'player';
        this.w = 42;
        this.h = 76;
        this.x = config.x ?? CONSTANTS.PLAYER_START_X;
        this.y = config.y ?? ((this.game?.h || CONSTANTS.SCREEN_HEIGHT) + 60);

        this.carType = CONSTANTS.CAR_TYPES.SPEEDER;
        this.fuel = CONSTANTS.FUEL_MAX;
        this.lives = CONSTANTS.PLAYER_MAX_LIVES;
        this.bankAngle = 0;
        this.dead = false;
        this.spinning = false;
        this.spinDegrees = 0;
        this.spinAngle = 0;
        this.state = config.state ?? 'ENTERING'; // Start by driving up into place from below

        // Active Powers & Effects
        this.shieldActive = (this.state === 'ENTERING');
        this.shieldRadius = 65;
        this.shieldTimer = (this.state === 'ENTERING' ? 180 : 0);

        this.maskActive = false;
        this.maskTimer = 0;

        this.drunkActive = false;
        this.drunkTimer = 0;

        this.invulnerableTimer = (this.state === 'ENTERING' ? 180 : 0); // Invulnerable on entrance (4.5s)

        // Broadside Cannon (Pirate Car) state matching GameMaker obj_player Alarm 4
        this.pirateCannon = 0;
        this.pirateCannonSalve = 1;
        this.pirateCannonAlarm = 0;

        this.cwl.add('traffic');
        this.cwl.add('police');
        this.cwl.add('ambulance');
        this.cwl.add('moneycar');
        this.cwl.add('collectible');
        this.cwl.add('oil');
        this.cwl.add('top_score_line');
    }

    step() {
        // Handle timed effects
        if (this.invulnerableTimer > 0) {
            this.invulnerableTimer--;
        }

        // Broadside Cannon Salvos (Pirate Car) matching GameMaker obj_player Alarm 4
        if (this.pirateCannonAlarm > 0) {
            this.pirateCannonAlarm--;
            if (this.pirateCannonAlarm === 0) {
                this.stepPirateCannon();
            }
        }

        // Crash sequence: vehicle spins and flies down off screen
        if (this.state === 'CRASHING_OUT') {
            this.spinAngle = (this.spinAngle || 0) + 16;
            this.y += 18;
            this.bankAngle = (this.spinAngle % 360) - 180;
            this.ia = this.bankAngle;

            this.crashTimer = (this.crashTimer || 0) + 1;

            // When car leaves bottom of screen (matching GameMaker obj_player Outside Room event)
            if (this.y >= this.game.h + 40 && this.crashTimer >= 15) {
                this.crashTimer = 0;
                if (typeof CURRENT_SCENE !== 'undefined' && CURRENT_SCENE === 'MENU') {
                    this.state = 'ALIVE';
                    this.dead = false;
                    this.x = CONSTANTS.LANES_UP[1];
                    this.y = 420;
                    return;
                }
                // Authentic GameMaker obj_player outside room:
                // Send all cops away, reset wanted level, and stop sirens
                if (this.game) {
                    this.game.wantedLevel = 0;
                    this.game.firstCops = true;
                    this.game.firstCopsTimer = 0;
                    this.game.copSpawnTimer = 0;
                    for (const cop of (this.game.objectsOfTypes('police') || [])) {
                        cop.missionCompleted = true;
                        cop.die();
                    }
                    for (const heli of (this.game.objectsOfTypes('police_heli') || [])) {
                        heli.die();
                    }
                    if (this.game.policeSirenActive) {
                        this.game.policeSirenActive = false;
                        stopSfx('siren');
                    }
                }
                if (this.lives > 0) {
                    // Respawn sequence: start from below screen and drive up with shields on
                    this.startEntrance(false);
                } else {
                    this.state = 'DEAD';
                    this.game.onGameOver?.();
                }
            }
            return;
        }

        // Re-entrance sequence: driving up into place from below with shields on
        if (this.state === 'ENTERING') {
            this.y -= 5;
            this.bankAngle = 0;
            this.ia = 0;
            this.shieldActive = true;
            if (this.y <= CONSTANTS.PLAYER_START_Y) {
                this.y = CONSTANTS.PLAYER_START_Y;
                this.state = 'ALIVE';
            }
            return;
        }

        if (this.dead) {
            return;
        }

        if (this.shieldActive) {
            this.shieldTimer--;
            if (this.shieldTimer <= 0) {
                this.shieldActive = false;
                playSfx('shield_off');
            }
        }

        if (this.maskActive) {
            this.maskTimer--;
            if (this.maskTimer <= 0) {
                this.maskActive = false;
            }
        }

        if (this.drunkActive) {
            this.drunkTimer--;
            this.fuel = Math.min(CONSTANTS.FUEL_MAX, this.fuel + 1);
            // Drunk wobble physics matching GameMaker obj_player
            this.bankAngle = adjustAngleSmoothly(this.bankAngle, Math.sin(this.game.stepIndex * 0.2) * 12, 3);
            if (this.drunkTimer <= 0) {
                this.drunkActive = false;
            }
        }

        if (this.teleportEffect) {
            this.teleportEffect.radius += 5;
            this.teleportEffect.alpha -= 0.08;
            if (this.teleportEffect.alpha <= 0) {
                this.teleportEffect = null;
            }
        }

        // On the Main Menu, keep player car within visible bounds and skip fuel depletion / driving controls
        if (typeof CURRENT_SCENE !== 'undefined' && CURRENT_SCENE === 'MENU') {
            this.fuel = CONSTANTS.FUEL_MAX;
            const minX = CONSTANTS.ROAD_LEFT_BORDER + (this.wh || 20);
            const maxX = CONSTANTS.ROAD_RIGHT_BORDER - (this.wh || 20);
            const maxY = (this.game?.h || CONSTANTS.SCREEN_HEIGHT || 568) - 80;
            this.x = Math.max(minX, Math.min(maxX, this.x));
            this.y = Math.max(80, Math.min(maxY, this.y));
            this.ia = this.bankAngle;
            return;
        }

        // Consume fuel unless dead or in slowmo
        const slowmoActive = this.game.slowmoActive || false;
        this.fuel = consumeFuel(this.fuel, { isSlowMo: slowmoActive, isDead: this.dead });

        // Gather keyboard & touch input
        const isDownKey = (k) => this.game.kp ? this.game.kp(k) : Boolean(this.game.key?.[k]);
        const input = {
            left: isDownKey('ArrowLeft') || isDownKey('a') || isDownKey('A') || this.game.touchLeft || false,
            right: isDownKey('ArrowRight') || isDownKey('d') || isDownKey('D') || this.game.touchRight || false,
            up: isDownKey('ArrowUp') || isDownKey('w') || isDownKey('W') || this.game.touchUp || false,
            down: isDownKey('ArrowDown') || isDownKey('s') || isDownKey('S') || this.game.touchDown || false
        };

        // Add wobble if drunk
        if (this.drunkActive) {
            if (Math.sin(this.game.stepIndex * 0.2) > 0.5) {
                input.left = !input.left;
            }
        }

        const state = {
            x: this.x,
            y: this.y,
            angle: this.bankAngle,
            fuel: this.fuel,
            dead: this.dead,
            spinning: this.spinning
        };

        const visualHalfH = (this.carType === CONSTANTS.CAR_TYPES.TRUCK) ? 75 : 64;
        const screenBottom = this.game?.h || CONSTANTS.SCREEN_HEIGHT;
        const result = updateVehiclePhysics(state, input, {
            left: CONSTANTS.ROAD_LEFT_BORDER + this.wh,
            right: CONSTANTS.ROAD_RIGHT_BORDER - this.wh,
            top: 60,
            bottom: screenBottom + visualHalfH + 20
        });

        this.x = result.x;
        this.y = result.y;
        this.bankAngle = result.angle;
        this.ia = this.bankAngle; // GEG automatically rotates draw context using ia

        // Trigger death only when the entire visual vehicle is offscreen below the bottom edge
        if (this.state === 'ALIVE' && (this.y - visualHalfH >= screenBottom)) {
            this.crash(true);
            return;
        }

        if (this.spinning) {
            this.spinDegrees += 18;
            if (this.spinDegrees >= 360 * 2) {
                this.spinning = false;
                this.spinDegrees = 0;
            }
        }
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);

        // Flash during invulnerability
        if (this.invulnerableTimer > 0 && Math.floor(this.game.stepIndex / 4) % 2 === 0) {
            ctx.globalAlpha = 0.5;
        }

        // Draw ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.ellipse(4, 6, this.wh + 2, this.hh + 2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Draw car model based on carType
        let spriteKey = '';
        if (this.maskActive) {
            // In GameMaker: car masked as civilian vehicle
            const candidate = 'spr_car_future_' + ((this.carIndex || 0) % 2);
            spriteKey = ASSETS.has(candidate) ? candidate : 'spr_car_0';
        } else {
            switch (this.carType) {
                case CONSTANTS.CAR_TYPES.DELORIAN:
                    spriteKey = this.dead ? 'spr_player_delorian_dead_0' : 'spr_player_delorian_0';
                    break;
                case CONSTANTS.CAR_TYPES.TRUCK:
                    spriteKey = this.dead ? 'spr_player_truck_dead_0' : 'spr_player_truck_0';
                    break;
                case CONSTANTS.CAR_TYPES.PIRATE:
                    spriteKey = this.dead ? 'spr_player_pirate_dead_0' : 'spr_player_pirate_0';
                    break;
                case CONSTANTS.CAR_TYPES.SPEEDER:
                default:
                    if (this.dead) {
                        spriteKey = 'spr_player_future_dead_0';
                    } else {
                        const frame = Math.floor(this.game.stepIndex / 4) % 2;
                        spriteKey = 'spr_player_future_' + frame;
                    }
                    break;
            }
        }
        // Original sprites are 64x128, truck is 68x150
        const drawW = (this.carType === CONSTANTS.CAR_TYPES.TRUCK) ? 68 : 64;
        const drawH = (this.carType === CONSTANTS.CAR_TYPES.TRUCK) ? 150 : 128;
        const drewSprite = spriteKey ? ASSETS.draw(ctx, spriteKey, 0, 0, drawW, drawH) : false;

        if (!drewSprite) {
            if (this.dead) {
                this.drawWreck(ctx);
                ctx.restore();
                return;
            }
            switch (this.carType) {
                case CONSTANTS.CAR_TYPES.DELORIAN:
                    this.drawDeLorian(ctx);
                    break;
                case CONSTANTS.CAR_TYPES.TRUCK:
                    this.drawBeerTruck(ctx);
                    break;
                case CONSTANTS.CAR_TYPES.PIRATE:
                    this.drawPirateShip(ctx);
                    break;
                case CONSTANTS.CAR_TYPES.SPEEDER:
                default:
                    this.drawSpeeder(ctx);
                    break;
            }
        }

        // Draw Disguise Mask Indicator
        if (this.maskActive) {
            ctx.strokeStyle = '#ffff00';
            ctx.lineWidth = 2;
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(-this.wh - 4, -this.hh - 4, this.w + 8, this.h + 8);
            ctx.setLineDash([]);
        }

        // Draw Force Field Shield
        if (this.shieldActive || (this.invulnerableTimer > 0)) {
            const rad = this.shieldRadius + Math.sin(this.game.stepIndex * 0.3) * 3;
            ctx.strokeStyle = `hsl(${(this.game.stepIndex * 8) % 360}, 100%, 65%)`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, rad, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = 'rgba(0, 229, 255, 0.15)';
            ctx.fill();
        }

        // DeLorian 88 MPH Time Warp fire tire trails (ef_flare)
        if (this.carType === CONSTANTS.CAR_TYPES.DELORIAN && (this.game.delorianActive) && !this.dead) {
            const dx = 18;
            const flareBaseY = this.hh;
            const trailLen = Math.min(18, Math.floor((this.game.delorianTick || 0) / 4) + 4);
            for (let i = 0; i < trailLen; i++) {
                const py = flareBaseY + i * 14;
                ctx.fillStyle = (i % 2 === 0) ? '#ffeb27' : '#ffdb00';
                ctx.beginPath();
                ctx.arc(-dx, py, 6 + Math.sin((this.game.stepIndex + i) * 0.4) * 2, 0, Math.PI * 2);
                ctx.arc(dx, py, 6 + Math.sin((this.game.stepIndex + i) * 0.4) * 2, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Pirate Ship twin exhaust flares (ef_flare)
        if (this.carType === CONSTANTS.CAR_TYPES.PIRATE && this.fuel > 0 && !this.dead) {
            const dx = 20;
            const flareBaseY = this.hh;
            for (let i = 0; i < 4; i++) {
                const flareY = flareBaseY + (i * 7) + ((this.game.stepIndex * 3) % 8);
                const flareSize = (4 - i) * 1.8;
                const alpha = 0.8 - (i * 0.18);
                ctx.fillStyle = `rgba(255, ${180 - i * 30}, 0, ${alpha})`;
                ctx.beginPath();
                ctx.arc(-dx, flareY, flareSize, 0, Math.PI * 2);
                ctx.arc(dx, flareY, flareSize, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Teleport Ring Flash Effect (obj_effect_teleport)
        if (this.teleportEffect) {
            ctx.save();
            ctx.strokeStyle = `rgba(0, 229, 255, ${this.teleportEffect.alpha})`;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(0, 0, this.teleportEffect.radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        ctx.restore();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    drawSpeeder(ctx) {
        // Futuristic Aero Speeder 5000
        const w = this.wh;
        const h = this.hh;

        // Thruster flame
        if (this.fuel > 0) {
            const flameLen = 12 + (Math.random() * 8);
            ctx.fillStyle = '#00e5ff';
            ctx.beginPath();
            ctx.moveTo(-w * 0.5, h);
            ctx.lineTo(-w * 0.2, h + flameLen);
            ctx.lineTo(0, h);
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(0, h);
            ctx.lineTo(w * 0.2, h + flameLen);
            ctx.lineTo(w * 0.5, h);
            ctx.fill();
        }

        // Main chassis
        ctx.fillStyle = '#1c2436';
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -h);
        ctx.lineTo(w * 0.85, -h * 0.4);
        ctx.lineTo(w, h * 0.7);
        ctx.lineTo(w * 0.6, h);
        ctx.lineTo(-w * 0.6, h);
        ctx.lineTo(-w, h * 0.7);
        ctx.lineTo(-w * 0.85, -h * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Cockpit canopy
        ctx.fillStyle = '#00e5ff';
        ctx.beginPath();
        ctx.ellipse(0, -h * 0.15, w * 0.45, h * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();

        // Rear spoiler / fins
        ctx.fillStyle = '#ff2a6d';
        ctx.fillRect(-w * 0.9, h * 0.6, w * 0.3, h * 0.3);
        ctx.fillRect(w * 0.6, h * 0.6, w * 0.3, h * 0.3);

        // Headlights
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-w * 0.6, -h * 0.85, 4, 6);
        ctx.fillRect(w * 0.6 - 4, -h * 0.85, 4, 6);
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    drawDeLorian(ctx) {
        const w = this.wh;
        const h = this.hh;

        // Stainless steel body
        ctx.fillStyle = '#c5c8cf';
        ctx.strokeStyle = '#555e6d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.rect(-w * 0.85, -h * 0.9, this.w * 0.85, this.h * 0.9);
        ctx.fill();
        ctx.stroke();

        // Front bumper & grille
        ctx.fillStyle = '#111111';
        ctx.fillRect(-w * 0.8, -h * 0.9, this.w * 0.8, 6);

        // Twin Headlights
        ctx.fillStyle = '#fff4a3';
        ctx.fillRect(-w * 0.75, -h * 0.9, 6, 4);
        ctx.fillRect(w * 0.75 - 6, -h * 0.9, 6, 4);

        // Windshield
        ctx.fillStyle = '#233142';
        ctx.fillRect(-w * 0.7, -h * 0.5, this.w * 0.7, h * 0.5);

        // Flux Capacitor rear deck
        ctx.fillStyle = '#05d9e8';
        ctx.fillRect(-w * 0.5, h * 0.2, this.w * 0.5, h * 0.4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-2, h * 0.3, 4, 6);

        // Tail lights
        ctx.fillStyle = '#ff0033';
        ctx.fillRect(-w * 0.8, h * 0.85, this.w * 0.8, 4);
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    drawBeerTruck(ctx) {
        const w = this.wh;
        const h = this.hh;

        // Flatbed chassis
        ctx.fillStyle = '#4a2f1c';
        ctx.fillRect(-w, -h * 0.8, this.w, this.h * 0.85);

        // Cab
        ctx.fillStyle = '#b83b28';
        ctx.strokeStyle = '#331111';
        ctx.lineWidth = 2;
        ctx.strokeRect(-w * 0.9, -h * 0.85, this.w * 0.9, h * 0.7);
        ctx.fillRect(-w * 0.9, -h * 0.85, this.w * 0.9, h * 0.7);

        // Cab Windshield
        ctx.fillStyle = '#a8d8ea';
        ctx.fillRect(-w * 0.75, -h * 0.75, this.w * 0.75, h * 0.25);

        // Beer Barrels / Kegs
        ctx.fillStyle = '#d4a373';
        ctx.strokeStyle = '#8a5a36';
        ctx.lineWidth = 2;
        for (let row = 0; row < 2; row++) {
            for (let col = 0; col < 2; col++) {
                const kx = -w * 0.6 + col * (w * 0.7);
                const ky = 0 + row * (h * 0.4);
                ctx.beginPath();
                ctx.arc(kx, ky, 8, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            }
        }
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    drawPirateShip(ctx) {
        const w = this.wh;
        const h = this.hh;

        // Galleon wooden hull
        ctx.fillStyle = '#2c1810';
        ctx.strokeStyle = '#e6af2e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -h); // Bowsprit
        ctx.lineTo(w, -h * 0.4);
        ctx.lineTo(w * 0.8, h * 0.9);
        ctx.lineTo(-w * 0.8, h * 0.9);
        ctx.lineTo(-w, -h * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Deck planks
        ctx.strokeStyle = '#5a3d28';
        ctx.lineWidth = 1;
        for (let y = -h * 0.3; y < h * 0.8; y += 10) {
            ctx.beginPath();
            ctx.moveTo(-w * 0.6, y);
            ctx.lineTo(w * 0.6, y);
            ctx.stroke();
        }

        // Side Cannons
        ctx.fillStyle = '#111111';
        ctx.fillRect(-w - 3, -h * 0.1, 4, 6);
        ctx.fillRect(-w - 3, h * 0.2, 4, 6);
        ctx.fillRect(w - 1, -h * 0.1, 4, 6);
        ctx.fillRect(w - 1, h * 0.2, 4, 6);

        // Jolly Roger Skull Symbol on center deck
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    drawWreck(ctx) {
        let deadSprite = 'spr_player_future_dead_0';
        switch (this.carType) {
            case CONSTANTS.CAR_TYPES.DELORIAN: deadSprite = 'spr_player_delorian_dead_0'; break;
            case CONSTANTS.CAR_TYPES.TRUCK: deadSprite = 'spr_player_truck_dead_0'; break;
            case CONSTANTS.CAR_TYPES.PIRATE: deadSprite = 'spr_player_pirate_dead_0'; break;
        }
        const drawW = (this.carType === CONSTANTS.CAR_TYPES.TRUCK) ? 68 : 64;
        const drawH = (this.carType === CONSTANTS.CAR_TYPES.TRUCK) ? 150 : 128;
        if (ASSETS.draw(ctx, deadSprite, 0, 0, drawW, drawH)) {
            return;
        }
        ctx.fillStyle = '#333333';
        ctx.strokeStyle = '#ff3300';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.rect(-this.wh, -this.hh, this.w, this.h);
        ctx.fill();
        ctx.stroke();

        // Smoke particles / fire
        ctx.fillStyle = '#ff6600';
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
    }

    /**
     * Handles fatal vehicle destruction.
     * @param {boolean} [force=false] Whether to bypass collision shields (e.g. falling off highway)
     */
    crash(force = false) {
        if (typeof CURRENT_SCENE !== 'undefined' && CURRENT_SCENE === 'MENU') {
            return;
        }
        if (this.dead || this.state === 'CRASHING_OUT') {
            return;
        }
        if (!force && (this.shieldActive || this.invulnerableTimer > 0)) {
            return;
        }

        this.dead = true;
        this.state = 'CRASHING_OUT';
        this.crashTimer = 0;
        this.lives--;
        this.spinAngle = 0;
        this.pirateCannon = 0;
        this.pirateCannonAlarm = 0;
        this.pirateCannonSalve = 1;
        if (this.game) {
            this.game.wantedLevel = 0;
            this.game.firstCops = true;
            this.game.firstCopsTimer = 0;
            this.game.copSpawnTimer = 0;
            for (const cop of (this.game.objectsOfTypes('police') || [])) {
                cop.missionCompleted = true;
            }
            if (this.game.policeSirenActive) {
                this.game.policeSirenActive = false;
                stopSfx('siren');
            }
            this.game.shakeCamera?.(20, 8);
        }
        playSfx('crash');
        playSfx('scream_' + (Math.floor(Math.random() * 5) + 1));
        if (this.lives <= 0) {
            playSfx('trombone');
        }
    }

    /**
     * Fully resets vehicle attributes to safe initial values.
     * @param {boolean} [resetLives=true] Whether to restore full lives.
     */
    reset(resetLives = true) {
        if (resetLives) {
            this.lives = CONSTANTS.PLAYER_MAX_LIVES;
        }
        this.dead = false;
        this.crashTimer = 0;
        this.fuel = CONSTANTS.FUEL_MAX;
        this.state = 'ALIVE';
        this.bankAngle = 0;
        this.ia = 0;
        this.spinning = false;
        this.spinDegrees = 0;
        this.spinAngle = 0;
        this.shieldActive = false;
        this.shieldTimer = 0;
        this.maskActive = false;
        this.maskTimer = 0;
        this.drunkActive = false;
        this.drunkTimer = 0;
        this.invulnerableTimer = 0;
        this.pirateCannon = 0;
        this.pirateCannonSalve = 1;
        this.pirateCannonAlarm = 0;
        this.teleportEffect = null;
        this.menuTargetX = null;
        this.menuTargetY = null;
    }

    /**
     * Drives into position from below screen with shields active.
     * Mirrors GameMaker path_player_entrance.
     * @param {boolean} [resetLives=false]
     */
    startEntrance(resetLives = false) {
        this.reset(resetLives);
        this.state = 'ENTERING';
        this.x = CONSTANTS.PLAYER_START_X;
        this.y = (this.game?.h || CONSTANTS.SCREEN_HEIGHT) + 60;
        this.shieldActive = true;
        this.shieldTimer = 180;
        this.invulnerableTimer = 180;
        playSfx('engine_start');
        playSfx('shield_on');
    }

    /**
     * Resets vehicle state on revival.
     */
    respawn() {
        this.startEntrance();
    }

    /**
     * Initiates broadside cannon salvo sequence matching GameMaker obj_btn_special.
     */
    fireBroadsideSalvo() {
        this.pirateCannon = 1;
        this.pirateCannonSalve = 1;
        this.pirateCannonAlarm = 40; // 1 * room_speed (40 steps = 1.0s voice line delay)
    }

    /**
     * Executes single cannon shot and advances salvo sequence matching GameMaker obj_player Alarm 4.
     */
    stepPirateCannon() {
        if (this.pirateCannon === 0 || this.dead || this.state === 'CRASHING_OUT') {
            this.pirateCannon = 0;
            this.pirateCannonAlarm = 0;
            this.pirateCannonSalve = 1;
            return;
        }

        const dys = [0, -6, 10, 24]; // GameMaker: dys[1] = 58-64, dys[2] = 74-64, dys[3] = 88-64
        const dx = 26; // GameMaker: 32 - 6 = 26
        const cannonBallSpeed = 20; // GameMaker: cannon_ball_speed = 20

        const tx = this.x + (Math.sign(this.pirateCannon) * dx);
        const ty = this.y + (dys[Math.abs(this.pirateCannon)] || 0);

        if (this.game) {
            const ball = new GEOCannonBall(this.game, {
                x: tx,
                y: ty,
                vx: Math.sign(this.pirateCannon) * cannonBallSpeed
            });
            this.game.addObject(ball);
        }

        this.game?.shakeCamera?.(10, 4);
        playSfx('cannon');

        if (this.pirateCannon > 0 || Math.abs(this.pirateCannon) < 3) {
            if (this.pirateCannon > 0) {
                this.pirateCannon = -this.pirateCannon;
            } else {
                this.pirateCannon = Math.abs(this.pirateCannon) + 1;
            }
            this.pirateCannonAlarm = 4;
        } else if (this.pirateCannonSalve < 3) {
            this.pirateCannonSalve++;
            this.pirateCannon = 1;
            this.pirateCannonAlarm = 20;
        } else {
            this.pirateCannon = 0;
            this.pirateCannonSalve = 1;
            this.pirateCannonAlarm = 0;
        }
    }

    /**
     * Initializes spacetime jump visual effect.
     */
    teleportFlash() {
        this.teleportEffect = {
            radius: 10,
            alpha: 1.0
        };
    }
}
