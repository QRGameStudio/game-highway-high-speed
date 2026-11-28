// Armored Money Car entity that drops cash coins

/**
 * @typedef {Object} MoneyCarConfig
 * @property {number} [x] Starting horizontal coordinate
 * @property {number} [y] Starting vertical coordinate
 * @property {boolean} [isDown] Whether vehicle travels downstream (oncoming)
 * @property {number} [laneIndex] Sub-lane index (0, 1, or 2)
 * @property {number} [baseSpeed] Base vehicle speed offset
 * @property {number} [sy] Movement speed along vertical axis
 */

class GEOMoneyCar extends GEOHighwayVehicle {
    /**
     * @param {GEG} game
     * @param {MoneyCarConfig} [config]
     */
    constructor(game, config = {}) {
        super(game, config);
        this.t = 'moneycar';
        this.w = 44;
        this.h = 80;
        this.spinStepRate = 12;

        this.hits = 0;
        this.crushedByPlayer = false;
    }

    /**
     * @returns {string}
     */
    getSpriteKey() {
        const isFuture = this.game && this.game.skinset === 'FUTURE';
        if (this.dead) {
            return isFuture ? 'spr_moneycar_future_dead_0' : 'spr_moneycar_dead_0';
        }
        return isFuture ? 'spr_moneycar_future_0' : 'spr_moneycar_0';
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    drawFallback(ctx) {
        const w = this.wh;
        const h = this.hh;

        // Heavy Armored Dark Green Plating
        ctx.fillStyle = '#1b4332';
        ctx.strokeStyle = '#2d6a4f';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(-w, -h, this.w, this.h, 4);
        ctx.fill();
        ctx.stroke();

        // Armored Slit Windows
        ctx.fillStyle = '#081c15';
        ctx.fillRect(-w * 0.7, -h * 0.7, this.w * 0.7, 8);
        ctx.fillRect(-w * 0.8, -h * 0.2, 5, 8);
        ctx.fillRect(w * 0.8 - 5, -h * 0.2, 5, 8);

        // Gold Bullion / Vault Emblem
        ctx.fillStyle = '#ffd166';
        ctx.strokeStyle = '#d4a373';
        ctx.lineWidth = 2;
        ctx.strokeRect(-10, -5, 20, 20);
        ctx.font = 'bold 14px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText("\x24", 0, 5);
    }

    /**
     * @param {GEO} other
     */
    oncollision(other) {
        if (this.dead || this.isDead || !other || other === this || other.dead || other.isDead) return;

        if (other.t === 'player') {
            this.crushedByPlayer = true;
            this.crash(other);
        } else if (other.t === 'projectile' || other.t === 'police' || other.t === 'traffic') {
            this.crash(other);
            other.crash?.(this);
        }
    }

    playCrashAudio() {
        playSfx('moneycar_crash');
    }

    onCrash() {
        this.dropCoins();
    }

    /**
     * Spawns multiple gold coins flying towards top HUD.
     */
    dropCoins() {
        // Drop 1 to 16 coins matching obj_moneycar
        const count = 1 + Math.floor(Math.random() * 15);
        for (let i = 0; i < count; i++) {
            const coin = new GEOCoin(this.game, {
                x: this.x + (Math.random() * 40 - 20),
                y: this.y + (Math.random() * 40 - 20),
                isFlyingCoin: true,
                flyDelay: 8 + Math.floor(Math.random() * 40)
            });
            this.game.addObject(coin);
        }
    }
}
