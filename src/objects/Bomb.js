// Bomb entity: Timed explosive dropped by Police Helicopter

/**
 * @typedef {Object} BombConfig
 * @property {number} [x] Starting horizontal coordinate
 * @property {number} [y] Starting vertical coordinate
 * @property {number} [timer] Fuse countdown timer in steps
 */

class GEOBomb extends GEO {
    /**
     * @param {GEG} game
     * @param {BombConfig} [config]
     */
    constructor(game, config = {}) {
        super(game);
        this.t = 'bomb';
        this.w = 28;
        this.h = 28;

        this.x = config.x ?? (game.w / 2);
        this.y = config.y ?? 0;
        this.sy = -CONSTANTS.ROAD_SPEED; // Scrolls down with the road
        this.ia = 0;

        this.timer = config.timer ?? 24; // 0.6 seconds @ 40fps
        this.maxTimer = this.timer;
        this.exploded = false;
        this.dead = false;
        this.blastRadius = 80;
        this.explosionDuration = 20; // 0.5 seconds @ 40fps
        this.explosionStep = 0;
        this.explosionRadius = 12;
        this.explosionAlpha = 1.0;
        this.sparks = [];
    }

    /**
     * Deactivates and cleans up bomb entity.
     */
    die() {
        this.dead = true;
        super.die();
    }

    step() {
        // When DeLorean speeds through time, bomb/explosion falls behind rapidly
        if (this.game && this.game.delorianActive) {
            this.y += Math.max(16, (this.game.roadSpeed || CONSTANTS.ROAD_SPEED) + 8);
            if (this.y > (this.game?.h || 568) + 100) {
                this.die();
            }
            return;
        }

        if (this.exploded) {
            this.explosionStep++;
            const progress = Math.min(1, this.explosionStep / this.explosionDuration);
            const expandEase = Math.sin((progress * Math.PI) / 2);
            this.explosionRadius = 12 + (this.blastRadius - 12) * expandEase;
            this.explosionAlpha = Math.max(0, 1 - Math.pow(progress, 1.2));

            if (this.explosionStep >= this.explosionDuration || this.y > (this.game?.h || 568) + 100) {
                this.die();
            }
            return;
        }

        this.timer--;
        if (this.timer > 0 && this.timer % 6 === 0) {
            playSfx('bomb_beep');
        }
        if (this.timer <= 0 && !this.exploded) {
            this.explode();
        }

        if (this.y > (this.game?.h || 568) + 100) {
            this.die();
        }
    }

    /**
     * Detonates bomb and inflicts area-of-effect damage.
     */
    explode() {
        if (this.exploded) return;
        this.exploded = true;
        this.explosionStep = 0;
        this.explosionRadius = 12;
        this.explosionAlpha = 1.0;

        // Initialize 12 explosion spark particles radiating outward
        this.sparks = [];
        const sparkCount = 12;
        for (let i = 0; i < sparkCount; i++) {
            const baseAngle = (i / sparkCount) * Math.PI * 2;
            const jitter = Math.sin(i * 1337) * 0.35;
            const speed = 0.65 + Math.abs(Math.cos(i * 999)) * 0.55;
            this.sparks.push({
                angle: baseAngle + jitter,
                speed: speed,
                size: 2.5 + (i % 3)
            });
        }

        playSfx('explosion');
        this.game?.shakeCamera?.(16, 8);

        // Damage all nearby entities in blast radius
        const targets = [
            ...this.game.objectsOfTypes('player'),
            ...this.game.objectsOfTypes('traffic'),
            ...this.game.objectsOfTypes('police'),
            ...this.game.objectsOfTypes('ambulance'),
            ...this.game.objectsOfTypes('moneycar')
        ];

        for (const target of targets) {
            if (!target || target.dead) continue;
            const dist = Math.hypot(target.x - this.x, target.y - this.y);
            if (dist <= this.blastRadius) {
                if (target.crash) {
                    target.crash();
                } else {
                    target.die?.();
                }
            }
        }
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);

        // 1. Draw Expanding Explosion Circle Effect
        if (this.exploded) {
            const progress = Math.min(1, Math.max(0, this.explosionStep / this.explosionDuration));
            const currentRadius = this.explosionRadius;
            const alpha = this.explosionAlpha;

            if (alpha > 0 && currentRadius > 0) {
                // Ground scorch ellipse
                ctx.fillStyle = `rgba(15, 15, 15, ${alpha * 0.45})`;
                ctx.beginPath();
                ctx.ellipse(0, 4, currentRadius * 0.9, currentRadius * 0.55, 0, 0, Math.PI * 2);
                ctx.fill();

                // Inner fireball circle with radial gradient
                const fireRadius = currentRadius * 0.8;
                if (fireRadius > 0 && ctx.createRadialGradient) {
                    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, fireRadius);
                    grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
                    grad.addColorStop(0.2, `rgba(255, 240, 80, ${alpha * 0.95})`);
                    grad.addColorStop(0.5, `rgba(255, 110, 0, ${alpha * 0.85})`);
                    grad.addColorStop(0.8, `rgba(220, 20, 0, ${alpha * 0.6})`);
                    grad.addColorStop(1, 'rgba(60, 0, 0, 0)');
                    ctx.fillStyle = grad;
                    ctx.beginPath();
                    ctx.arc(0, 0, fireRadius, 0, Math.PI * 2);
                    ctx.fill();
                }

                // Core flash in initial frames
                if (progress < 0.3) {
                    const flashAlpha = (1 - (progress / 0.3)) * 0.9;
                    ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha})`;
                    ctx.beginPath();
                    ctx.arc(0, 0, currentRadius * 0.4, 0, Math.PI * 2);
                    ctx.fill();
                }

                // Primary explosion shockwave circle ring
                ctx.strokeStyle = `rgba(255, 235, 120, ${alpha})`;
                ctx.lineWidth = Math.max(1.5, 6 * (1 - progress));
                ctx.beginPath();
                ctx.arc(0, 0, currentRadius, 0, Math.PI * 2);
                ctx.stroke();

                // Secondary outer blast wave circle ring
                const outerRadius = currentRadius * 1.18;
                ctx.strokeStyle = `rgba(255, 90, 20, ${alpha * 0.65})`;
                ctx.lineWidth = Math.max(1, 3 * (1 - progress));
                ctx.beginPath();
                ctx.arc(0, 0, outerRadius, 0, Math.PI * 2);
                ctx.stroke();

                // Flying debris sparks along the explosion circle
                if (this.sparks && this.sparks.length > 0) {
                    for (const spark of this.sparks) {
                        const dist = currentRadius * spark.speed;
                        const sx = Math.cos(spark.angle) * dist;
                        const sy = Math.sin(spark.angle) * dist;
                        ctx.fillStyle = (progress < 0.5)
                            ? `rgba(255, 255, 200, ${alpha})`
                            : `rgba(255, 120, 0, ${alpha})`;
                        ctx.beginPath();
                        ctx.arc(sx, sy, Math.max(1, spark.size * (1 - progress * 0.7)), 0, Math.PI * 2);
                        ctx.fill();
                    }
                }
            }

            ctx.restore();
            return;
        }

        // Blast shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.beginPath();
        ctx.ellipse(0, 8, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Authentic GameMaker bomb sprite with ticking fuse
        const frame = Math.min(6, Math.max(0, Math.floor(((this.maxTimer - this.timer) / this.maxTimer) * 7)));
        if (ASSETS.draw(ctx, 'spr_bomb_' + frame, 0, 0, 32, 32)) {
            ctx.restore();
            return;
        }

        const blink = Math.floor(this.timer / 4) % 2 === 0;

        // Blast shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.beginPath();
        ctx.ellipse(0, 8, 12, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        // Bomb spherical body
        ctx.fillStyle = blink ? '#ff2200' : '#1a1a1a';
        ctx.strokeStyle = '#444444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Fuse nozzle and blinking spark
        ctx.fillStyle = '#666666';
        ctx.fillRect(-2, -14, 4, 4);

        ctx.fillStyle = blink ? '#ffff00' : '#ff8800';
        ctx.beginPath();
        ctx.arc(0, -15, blink ? 4 : 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}
