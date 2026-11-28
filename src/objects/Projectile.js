// Projectile entity: Pirate Cannonballs fired from ship ports

/**
 * @typedef {Object} CannonBallConfig
 * @property {number} x Starting horizontal coordinate
 * @property {number} y Starting vertical coordinate
 * @property {number} [vx] Horizontal velocity component
 */

class GEOCannonBall extends GEO {
    /**
     * @param {GEG} game
     * @param {CannonBallConfig} [config]
     */
    constructor(game, config = {}) {
        super(game);
        this.t = 'projectile';
        this.w = 16;
        this.h = 16;

        this.x = config.x;
        this.y = config.y;
        this.vx = config.vx ?? 20; // positive for right, negative for left (GameMaker cannon_ball_speed = 20)
        this.sx = this.vx;
        this.sy = 0;

        this.cwl.add('traffic');
        this.cwl.add('police');
        this.cwl.add('ambulance');
        this.cwl.add('moneycar');
    }

    step() {
        this.x += this.vx;
        if (this.x < 0 || this.x > this.game.w) {
            this.die();
        }
    }

    /**
     * @param {GEO} other
     */
    onCollision(other) {
        if (!other || this.dead) return;
        if (other.t === 'traffic' || other.t === 'police' || other.t === 'moneycar' || other.t === 'ambulance') {
            if (other.crash) {
                other.crash();
            } else {
                other.die();
            }
            this.game?.shakeCamera?.(10, 5);
            playSfx('explosion');
            playSfx('scream_' + (Math.floor(Math.random() * 5) + 1));
            this.die();
        }
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);

        const frame = Math.floor(Date.now() / 80) % 4;
        // Point flame backwards based on vx
        const angle = (this.vx > 0) ? 0 : 180;
        if (ASSETS.draw(ctx, 'spr_cannonball_' + frame, 0, 0, 24, 24, angle)) {
            ctx.restore();
            return;
        }

        // Cast iron ball with shine
        ctx.fillStyle = '#111111';
        ctx.strokeStyle = '#555555';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-2, -2, 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}
