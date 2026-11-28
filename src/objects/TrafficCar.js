// Civilian traffic car entity for HighwayHighSpeed GEG

/**
 * @typedef {Object} TrafficCarColor
 * @property {string} body Hex color string of car chassis
 * @property {string} accent Hex color string of roof and accents
 */

/** @type {TrafficCarColor[]} */
const CAR_COLORS = [
    { body: '#d32f2f', accent: '#ff6659' }, // Crimson Red
    { body: '#1976d2', accent: '#63a4ff' }, // Electric Blue
    { body: '#388e3c', accent: '#6abf69' }, // Forest Green
    { body: '#fbc02d', accent: '#fff263' }, // Taxi Gold
    { body: '#7b1fa2', accent: '#ae52d4' }, // Royal Purple
    { body: '#f57c00', accent: '#ffad42' }  // Orange Flare
];

class GEOTrafficCar extends GEOHighwayVehicle {
    /**
     * @param {GEG} game
     * @param {CarSpawnConfig} config Spawn configuration
     */
    constructor(game, config) {
        super(game, config);
        this.t = 'traffic';
        this.w = 38;
        this.h = 68;
        this.crashOnRoadExit = true;

        this.targetLaneX = this.x;

        const colorIndex = Math.floor(Math.random() * CAR_COLORS.length);
        this.color = CAR_COLORS[colorIndex];
        this.carVariant = config.carVariant !== undefined ? config.carVariant : Math.floor(Math.random() * 4);
    }

    /**
     * @returns {string}
     */
    getSpriteKey() {
        const isFuture = this.game && this.game.skinset === 'FUTURE';
        if (isFuture) {
            const fVariant = this.carVariant % 2;
            return this.dead ? ('spr_car_future_dead_' + fVariant) : ('spr_car_future_' + fVariant);
        }
        const v = this.carVariant % 4;
        return this.dead ? ('spr_car_dead_' + v) : ('spr_car_' + v);
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    drawFallback(ctx) {
        if (this.dead) {
            this.drawWreck(ctx);
            return;
        }

        const w = this.wh ?? (this.w / 2);
        const h = this.hh ?? (this.h / 2);

        // Car Body
        ctx.fillStyle = this.color.body;
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-w, -h, this.w, this.h, 6);
        ctx.fill();
        ctx.stroke();

        // Roof / Cabin
        ctx.fillStyle = this.color.accent;
        ctx.beginPath();
        ctx.roundRect(-w * 0.75, -h * 0.4, this.w * 0.75, this.h * 0.5, 4);
        ctx.fill();

        // Front Windshield (upper on forward-facing body)
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-w * 0.7, -h * 0.65, this.w * 0.7, h * 0.25);

        // Rear Windshield (lower on forward-facing body)
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-w * 0.7, h * 0.4, this.w * 0.7, h * 0.2);

        // Headlights at top (pointing forward)
        ctx.fillStyle = '#fff4a3';
        ctx.fillRect(-w * 0.8, -h + 2, 6, 4);
        ctx.fillRect(w * 0.8 - 6, -h + 2, 6, 4);

        // Taillights at bottom
        ctx.fillStyle = '#ff1744';
        ctx.fillRect(-w * 0.8, h - 5, 6, 3);
        ctx.fillRect(w * 0.8 - 6, h - 5, 6, 3);
    }

    drawWreck(ctx) {
        if (ASSETS.draw(ctx, this.getSpriteKey(), 0, 0, 56, 112)) return;
        ctx.fillStyle = '#222222';
        ctx.fillRect(-(this.wh ?? (this.w / 2)), -(this.hh ?? (this.h / 2)), this.w, this.h);
        ctx.fillStyle = '#ff3d00';
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
    }

    /**
     * @param {GEO} other
     */
    oncollision(other) {
        if (this.dead || this.isDead || !other || other === this || other.dead || other.isDead) return;

        if (other.t === 'oil') {
            this.spinning = true;
            playSfx('oil_slip');
            return;
        }

        if (other.t === 'projectile') {
            this.crash();
            other.die();
            return;
        }

        if (other.t === 'police' || other.t === 'ambulance' || other.t === 'moneycar') {
            if (other.dead || this.dead) return;
            this.crash();
            other.crash?.(this);
            return;
        }

        if (other.t === 'player') {
            const player = other;
            if (player.shieldActive || player.invulnerableTimer > 0) {
                // Shield pushes car away with outward velocity
                const pushDir = (this.x < player.x ? -1 : 1);
                this.x += pushDir * 60;
                this.spinning = true;
                this.spinVx = pushDir * 4;
                playSfx('shield_hit' + (Math.floor(Math.random() * 3) + 1));
            } else {
                // Hard collision: both crash
                this.crash();
                player.crash();
            }
        }
    }
}
