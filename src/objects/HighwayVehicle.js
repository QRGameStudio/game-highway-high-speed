// Shared base vehicle entity for HighwayHighSpeed GEG
// Parent class for TrafficCar, Ambulance, and MoneyCar matching GameMaker obj_car

/**
 * @typedef {Object} HighwayVehicleConfig
 * @property {number} [x] Initial horizontal spawn coordinate
 * @property {number} [y] Initial vertical spawn coordinate
 * @property {boolean} [isDown] Whether vehicle travels downstream (oncoming)
 * @property {number} [laneIndex] Sub-lane index (0, 1, or 2)
 * @property {number} [baseSpeed] Base vehicle speed offset
 * @property {number} [speed] Absolute speed value
 * @property {number} [vspeed] Total screen velocity
 */

class GEOHighwayVehicle extends GEO {
    /**
     * @param {GEG} game
     * @param {HighwayVehicleConfig} [config]
     */
    constructor(game, config = {}) {
        super(game);
        this.t = 'highway_vehicle';
        this.w = 38;
        this.h = 68;

        const defaultLane = (CONSTANTS.LANES_UP && CONSTANTS.LANES_UP.length > 0)
            ? CONSTANTS.LANES_UP[0]
            : 440;

        this.x = config.x !== undefined ? config.x : defaultLane;
        this.y = config.y !== undefined ? config.y : -80;
        this.isDown = config.isDown !== undefined ? config.isDown : (this.x < 400);

        this.laneIndex = config.laneIndex !== undefined
            ? config.laneIndex
            : getLaneIndexFromX(this.x, this.isDown);

        const currentRoadSpeed = this.game?.roadSpeed || CONSTANTS.ROAD_SPEED || 7;
        const laneSpeeds = calculateLaneSpeed(this.laneIndex, this.isDown, currentRoadSpeed);

        this.baseSpeed = config.baseSpeed !== undefined ? config.baseSpeed : laneSpeeds.baseSpeed;
        this.speed = config.speed !== undefined ? config.speed : Math.abs(this.baseSpeed);

        const vspeed = config.vspeed !== undefined ? config.vspeed : (this.baseSpeed + currentRoadSpeed);
        this.sy = -Math.abs(vspeed);

        this.d = this.isDown ? 270 : 90;
        this.ia = 0; // Prevent GEngine double rotation; handled in draw()

        this.dead = false;
        this.spinning = false;
        this.spinAngle = 0;
        this.spinVx = 0;
        this.spinStepRate = 10;
        this.crashOnRoadExit = false;

        this.cwl.add('player');
        this.cwl.add('traffic');
        this.cwl.add('police');
        this.cwl.add('ambulance');
        this.cwl.add('moneycar');
        this.cwl.add('oil');
        this.cwl.add('projectile');
    }

    step() {
        const roadSpeed = this.game?.roadSpeed || CONSTANTS.ROAD_SPEED || 7;

        // Check if vehicle was pushed outside road boundaries
        if (this.x < CONSTANTS.ROAD_LEFT_BORDER || this.x > CONSTANTS.ROAD_RIGHT_BORDER) {
            if (!this.dead && this.crashOnRoadExit) {
                this.crash();
            } else if (!this.spinning) {
                this.spinning = true;
                this.spinVx = (this.x < CONSTANTS.ROAD_LEFT_BORDER ? -3.5 : 3.5);
            }
        }

        if (this.game && this.game.delorianActive) {
            // When DeLorean speeds through time, highway vehicles fall behind rapidly
            const fallSpeed = Math.max(18, roadSpeed + Math.max(8, this.isDown ? this.speed : 8));
            this.sy = -fallSpeed;
            if (this.spinning) {
                this.advanceSpin();
            }
        } else if (this.spinning) {
            this.advanceSpin();
            this.sy = -roadSpeed; // Drifts backwards with road
        } else {
            // Speed based on lane matching GameMaker: vspeed = base_speed + roadSpeed
            const vspeed = this.baseSpeed + roadSpeed;
            this.sy = -vspeed;
        }

        // Offscreen removal
        if (this.y > this.game.h + 150 || this.y < -150 || this.x < -100 || this.x > this.game.w + 100) {
            this.die();
        }
    }

    /**
     * Advances spin rotation, outward drift, and subclass spin effects.
     */
    advanceSpin() {
        const dir = (this.spinVx || (this.x < CONSTANTS.ROAD_LEFT_BORDER ? -3.5 : 3.5)) >= 0 ? 1 : -1;
        this.spinAngle = (this.spinAngle || 0) + this.spinStepRate * dir;
        this.ia = this.spinAngle;
        this.x += (this.spinVx || (this.x < CONSTANTS.ROAD_LEFT_BORDER ? -3.5 : 3.5));
        this.onSpinStep?.();
    }

    /**
     * Template draw method handling transform, oncoming orientation, shadow, sprite, and fallback.
     *
     * @param {CanvasRenderingContext2D} ctx
     */
    draw(ctx) {
        this.preDraw?.(ctx);

        ctx.save();
        ctx.translate(this.x, this.y);

        // When not spinning, ia is 0 and we rotate 180 for oncoming (isDown).
        // When spinning, if ia is set, GEG has already applied the rotation around (x, y).
        const angle = this.spinning ? (this.ia ? 0 : this.spinAngle) : (this.isDown ? 180 : 0);
        if (angle !== 0) {
            ctx.rotate?.((angle * Math.PI) / 180);
        }

        this.drawShadow(ctx);

        const spriteKey = this.getSpriteKey();
        if (!spriteKey || !ASSETS.draw(ctx, spriteKey, 0, 0, 56, 112)) {
            this.drawFallback?.(ctx);
        }

        ctx.restore();
    }

    /**
     * Returns sprite key for current timeline and vehicle state.
     * Subclasses override this method.
     * @returns {string}
     */
    getSpriteKey() {
        return '';
    }

    /**
     * Draws standard vehicle ground shadow.
     * @param {CanvasRenderingContext2D} ctx
     */
    drawShadow(ctx) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        ctx.beginPath();
        ctx.ellipse(3, 4, this.wh ?? (this.w / 2), this.hh ?? (this.h / 2), 0, 0, Math.PI * 2);
        ctx.fill();
    }

    /**
     * Plays default vehicle crash and passenger scream audio.
     */
    playCrashAudio() {
        playSfx('crash');
        playSfx('scream_' + (Math.floor(Math.random() * 5) + 1));
    }

    /**
     * Handles standard vehicle destruction, spin physics, audio, and game callback.
     *
     * @param {GEO} [other]
     */
    crash(other) {
        if (this.dead) return;
        this.dead = true;
        this.spinning = true;
        this.spinAngle = this.spinAngle || 0;
        if (other && typeof other.x === 'number') {
            this.spinVx = (other.x < this.x) ? 5 : -5;
        } else if (this.x < CONSTANTS.ROAD_LEFT_BORDER) {
            this.spinVx = -3.5;
        } else if (this.x > CONSTANTS.ROAD_RIGHT_BORDER) {
            this.spinVx = 3.5;
        } else {
            this.spinVx = Math.random() < 0.5 ? -3.5 : 3.5;
        }
        this.sy = -(this.game?.roadSpeed || CONSTANTS.ROAD_SPEED || 7);
        this.playCrashAudio();
        this.game?.onCarDestroyed?.(this);
        this.onCrash?.(other);
    }
}
