// Emergency Ambulance vehicle for HighwayHighSpeed GEG

/**
 * @typedef {Object} AmbulanceConfig
 * @property {number} [x] Starting horizontal coordinate
 * @property {number} [y] Starting vertical coordinate
 * @property {boolean} [isDown] Whether vehicle travels downstream (oncoming)
 * @property {number} [laneIndex] Sub-lane index (0, 1, or 2)
 * @property {number} [baseSpeed] Base vehicle speed offset
 * @property {number} [sy] Movement speed along vertical axis
 */

class GEOAmbulance extends GEOHighwayVehicle {
    /**
     * @param {GEG} game
     * @param {AmbulanceConfig} [config]
     */
    constructor(game, config = {}) {
        super(game, config);
        this.t = 'ambulance';
        this.w = 42;
        this.h = 76;
        this.spinStepRate = 15;

        this.crushedByPlayer = false;
        this.sirenTimer = 0;
        this.sirenLight = 0;

        playSfx('sound_ambulance');
    }

    onSpinStep() {
        if (this.ringRadius) {
            this.ringRadius += 3;
            this.ringAlpha = Math.max(0, (this.ringAlpha || 1) - 0.05);
        }
    }

    step() {
        super.step();
        if (this.spinning || this.dead) return;

        this.sirenTimer++;
        if (this.sirenTimer % 10 === 0) {
            this.sirenLight = 1 - this.sirenLight;
        }

        // Push nearby civilian cars aside
        for (const car of this.game.objectsOfTypes('traffic')) {
            if (car !== this && !car.dead) {
                const dx = car.x - this.x;
                const dy = car.y - this.y;
                if (Math.abs(dx) < 40 && Math.abs(dy) < 80) {
                    car.x += (dx > 0 ? 30 : -30);
                }
            }
        }
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    preDraw(ctx) {
        if (this.ringRadius && this.ringAlpha > 0) {
            ctx.save();
            ctx.strokeStyle = `rgba(255, 255, 255, ${this.ringAlpha})`;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.ringRadius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }
    }

    /**
     * @returns {string}
     */
    getSpriteKey() {
        const isFuture = this.game && this.game.skinset === 'FUTURE';
        if (this.dead) {
            return isFuture ? 'spr_ambulance_future_dead_0' : 'spr_ambulance_dead_0';
        }
        if (isFuture) {
            return 'spr_ambulance_future_0';
        }
        const step = this.game.stepIndex || this.sirenTimer;
        const frame = Math.floor(step / 4) % 2;
        return 'spr_ambulance_' + frame;
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    drawFallback(ctx) {
        const w = this.wh;
        const h = this.hh;

        // White Van Chassis
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#222222';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-w, -h, this.w, this.h, 6);
        ctx.fill();
        ctx.stroke();

        // Red Cross Emblem
        ctx.fillStyle = '#d32f2f';
        ctx.fillRect(-4, -12, 8, 24);
        ctx.fillRect(-12, -4, 24, 8);

        // Red Stripes along sides
        ctx.fillStyle = '#d32f2f';
        ctx.fillRect(-w, -h * 0.4, 4, h * 0.8);
        ctx.fillRect(w - 4, -h * 0.4, 4, h * 0.8);

        // Windshield
        ctx.fillStyle = '#37474f';
        ctx.fillRect(-w * 0.75, -h * 0.7, this.w * 0.75, h * 0.25);

        // Dual Flashing Siren Lightbar
        ctx.fillStyle = this.sirenLight === 0 ? '#ff1744' : '#2979ff';
        ctx.fillRect(-w * 0.5, -h * 0.2, 10, 6);
        ctx.fillStyle = this.sirenLight === 0 ? '#2979ff' : '#ff1744';
        ctx.fillRect(w * 0.5 - 10, -h * 0.2, 10, 6);
    }

    /**
     * @param {GEO} other
     */
    oncollision(other) {
        if (this.dead || this.isDead || !other || other === this || other.dead || other.isDead) return;
        if (other.t === 'player') {
            const player = other;
            // Healing mechanic from obj_ambulance: grants extra life!
            this.dead = true;
            this.spinning = true;
            this.crushedByPlayer = true;
            player.lives++;

            playSfx('hallelujah');
            this.game?.onCarDestroyed?.(this);

            // Spawn ring visual effect
            this.ringRadius = 10;
            this.ringAlpha = 1.0;

            // Spin ambulance aside
            this.spinAngle = 0;
            this.spinVx = (this.x < player.x ? -6 : 6);
        } else if (other.t === 'projectile' || other.t === 'police' || other.t === 'traffic') {
            this.crash(other);
            other.crash?.(this);
        }
    }
}
