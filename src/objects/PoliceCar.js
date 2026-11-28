// Pursuit police cruiser entity for HighwayHighSpeed GEG

/**
 * @typedef {Object} PoliceCarConfig
 * @property {'LEFT' | 'RIGHT' | 'DIRECT' | 'RAMMER'} [command] Tactical pursuit command role
 * @property {number} [x] Starting horizontal coordinate
 * @property {number} [y] Starting vertical coordinate
 */

class GEOPoliceCar extends GEO {
    /**
     * @param {GEG} game
     * @param {PoliceCarConfig} [config]
     */
    constructor(game, config = {}) {
        super(game);
        this.t = 'police';
        this.w = 40;
        this.h = 72;

        this.command = config.command ?? 'DIRECT'; // LEFT, RIGHT, DIRECT, RAMMER
        this.isRammer = (this.command === 'RAMMER');

        const player = [...(this.game?.objectsOfTypes?.('player') || [])][0] || null;
        let defaultX = CONSTANTS.ROAD_LEFT_BORDER + 100;
        let defaultY = (game.h || 568) + 40;
        if (this.isRammer) {
            defaultX = player ? player.x : CONSTANTS.LANES_UP[1];
            defaultY = -90;
        } else if (this.command === 'LEFT') {
            defaultX = player ? Math.max(CONSTANTS.ROAD_LEFT_BORDER + 30, player.x - 80) : CONSTANTS.LANES_UP[0];
            defaultY = (game.h || 568) + 40;
        } else if (this.command === 'RIGHT') {
            defaultX = player ? Math.min(CONSTANTS.ROAD_RIGHT_BORDER - 30, player.x + 80) : CONSTANTS.LANES_UP[2];
            defaultY = (game.h || 568) + 40;
        } else if (this.command === 'DIRECT') {
            defaultX = player ? player.x : CONSTANTS.LANES_UP[1];
            defaultY = (game.h || 568) + 40;
        }

        this.x = config.x ?? defaultX;
        this.y = config.y ?? defaultY;
        // Do not use GEG automatic sy subtraction; manage y manually in step()
        this.sy = 0;
        this.d = this.isRammer ? 270 : 90;
        this.ia = 0;
        this.dead = false;
        this.spinning = false;
        this.missionCompleted = false;
        this.alreadyInRoom = false;

        this.sirenTimer = 0;
        this.sirenFlash = 0;

        this.cwl.add('player');
        this.cwl.add('traffic');
        this.cwl.add('police');
        this.cwl.add('ambulance');
        this.cwl.add('moneycar');
        this.cwl.add('oil');
        this.cwl.add('projectile');
    }

    /**
     * Notifies the game if no other active police cruisers remain.
     */
    notifySquadClearedIfEmpty() {
        const activeCops = [...(this.game?.objectsOfTypes?.('police') || [])].filter(c => c !== this && !c.dead);
        if (activeCops.length === 0) {
            this.game?.onPoliceSquadCleared?.();
        }
    }

    step() {
        if (this.spinning) {
            this.spinAngle = (this.spinAngle || 0) + 14;
            const spinFallSpeed = (this.game && this.game.delorianActive) ? Math.max(18, (this.game.roadSpeed || CONSTANTS.ROAD_SPEED)) : 6;
            this.y += spinFallSpeed;
            this.x += (this.spinVx || 3);
            if (this.y > this.game.h + 100 || this.x < -80 || this.x > this.game.w + 80) {
                this.die();
                this.notifySquadClearedIfEmpty();
            }
            return;
        }

        // When DeLorean speeds through time, police cars cannot keep up and fall behind
        if (this.game && this.game.delorianActive) {
            const fallSpeed = Math.max(18, (this.game.roadSpeed || CONSTANTS.ROAD_SPEED) + 8);
            this.y += fallSpeed;
            if (this.y > this.game.h + 100) {
                this.die();
                this.notifySquadClearedIfEmpty();
            }
            return;
        }

        this.sirenTimer++;
        if (this.sirenTimer % 6 === 0) {
            this.sirenFlash = 1 - this.sirenFlash;
        }

        // Find target: player or decoy
        const player = [...(this.game?.objectsOfTypes?.('player') || [])][0] || null;
        let target = player;

        if (player && player.maskActive) {
            // Player is disguised! Target nearest civilian car or abort
            const civilians = [...this.game.objectsOfTypes('traffic')].filter(c => !c.dead);
            if (civilians.length > 0) {
                target = civilians[0];
            } else {
                this.missionCompleted = true;
            }
        }

        if (this.missionCompleted || !target || target.dead) {
            // Abort pursuit and return to base (matching GameMaker obj_police line 512: rammer vspeed=3, others vspeed=-3)
            this.y += (this.isRammer ? 4 : -3);
            if (this.y > this.game.h + 100 || this.y < -120) {
                this.die();
                this.notifySquadClearedIfEmpty();
            }
            return;
        }

        if (this.isRammer) {
            // Rammer charges straight down at road speed + boost
            this.y += 4 + CONSTANTS.ROAD_SPEED;
        } else {
            // Approach target based on authentic GameMaker tactical roles
            let targetX = target.x;
            let targetY = target.y;

            if (this.command === 'LEFT') {
                targetX = target.x - 80;
                targetY = target.y;
            } else if (this.command === 'RIGHT') {
                targetX = target.x + 80;
                targetY = target.y;
            } else if (this.command === 'DIRECT') {
                targetX = target.x;
                targetY = target.y; // Authentic GameMaker obj_police: approaches player.y directly
            }

            const dx = targetX - this.x;
            const dy = targetY - this.y;

            let targetTilt = 0;
            if (Math.abs(dx) > 3) {
                const hspeed = Math.min(2.0, Math.abs(dx)) * Math.sign(dx);
                this.x += hspeed;
                // Positive clockwise tilt when steering right (hspeed > 0), negative when steering left (hspeed < 0)
                targetTilt = hspeed > 0 ? 15 : -15;
            }
            this.ia = adjustAngleSmoothly(this.ia || 0, targetTilt, 3);

            if (Math.abs(dy) > 5) {
                this.y += 1.5 * Math.sign(dy);
            }

            // Spacing between multiple police cruisers so they never overlap
            for (const otherCop of this.game.objectsOfTypes('police')) {
                if (otherCop !== this && !otherCop.dead && !otherCop.isRammer) {
                    const cdx = this.x - otherCop.x;
                    const cdy = this.y - otherCop.y;
                    const distSq = cdx * cdx + cdy * cdy;
                    if (distSq < 60 * 60 && distSq > 0) {
                        const dist = Math.sqrt(distSq);
                        const push = (60 - dist) * 0.5;
                        this.x += (cdx / dist) * push;
                        this.y += (cdy / dist) * push;
                    }
                }
            }
        }

        // Keep within road bounds
        this.x = Math.max(CONSTANTS.ROAD_LEFT_BORDER + this.wh, Math.min(CONSTANTS.ROAD_RIGHT_BORDER - this.wh, this.x));

        if (this.y <= this.game.h && this.y >= 0) {
            this.alreadyInRoom = true;
        }

        if (this.y < -120 || (this.alreadyInRoom && this.y > this.game.h + 100)) {
            this.die();
            this.notifySquadClearedIfEmpty();
        }
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        if (this.isRammer) {
            ctx.scale(1, -1);
        }
        if (this.spinning) {
            ctx.rotate((this.spinAngle * Math.PI) / 180);
        }

        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.ellipse(3, 4, this.wh, this.hh, 0, 0, Math.PI * 2);
        ctx.fill();

        // Authentic GameMaker police cruiser sprite
        const isFuture = this.game && this.game.skinset === 'FUTURE';
        if (this.dead) {
            if (ASSETS.draw(ctx, isFuture ? 'spr_police_future_dead_0' : 'sprite_police_dead_0', 0, 0, 56, 112)) {
                ctx.restore();
                return;
            }
            this.drawWreck(ctx);
            ctx.restore();
            return;
        }

        const step = this.game.stepIndex || this.sirenTimer;
        const frame = Math.floor(step / 3) % 6;
        const spriteKey = isFuture ? ('spr_police_future_' + (frame % 3)) : ('spr_police_' + frame);
        if (ASSETS.draw(ctx, spriteKey, 0, 0, 56, 112)) {
            ctx.restore();
            return;
        }

        const w = this.wh;
        const h = this.hh;

        // Police Body (Black and White Interceptor)
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-w, -h, this.w, this.h, 6);
        ctx.fill();
        ctx.stroke();

        // White roof & doors
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-w * 0.9, -h * 0.3, this.w * 0.9, h * 0.6);

        // Front Windshield
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-w * 0.75, -h * 0.65, this.w * 0.75, h * 0.25);

        // "POLICE" roof text
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('POLICE', 0, 0);

        // Flashing Lightbar on roof
        const redColor = this.sirenFlash === 0 ? '#ff0033' : '#550011';
        const blueColor = this.sirenFlash === 0 ? '#001155' : '#0066ff';

        ctx.fillStyle = redColor;
        ctx.fillRect(-w * 0.6, -h * 0.15, 8, 5);
        ctx.fillStyle = blueColor;
        ctx.fillRect(w * 0.6 - 8, -h * 0.15, 8, 5);

        // Siren glow halo
        ctx.fillStyle = this.sirenFlash === 0 ? 'rgba(255, 0, 51, 0.2)' : 'rgba(0, 102, 255, 0.2)';
        ctx.beginPath();
        ctx.arc(0, -h * 0.15, 25, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    drawWreck(ctx) {
        const isFuture = this.game && this.game.skinset === 'FUTURE';
        const spriteKey = isFuture ? 'spr_police_future_dead_0' : 'sprite_police_dead_0';
        if (ASSETS.draw(ctx, spriteKey, 0, 0, 56, 112)) return;
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(-this.wh, -this.hh, this.w, this.h);
        ctx.fillStyle = '#ff4500';
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
    }

    oncollision(other) {
        if (this.dead || this.isDead || !other || other === this || other.dead || other.isDead) return;

        if (other.t === 'oil') {
            if (!this.spinning) {
                this.spinning = true;
                this.dead = true;
                playSfx('oil_slip');
                this.crash();
            }
            return;
        }

        if (other.t === 'projectile') {
            this.crash();
            other.die();
            return;
        }

        if (other.t === 'police') {
            if (other.dead || this.dead) return;
            if (this.isRammer || other.isRammer) {
                this.crash();
                other.crash?.();
            }
            return;
        }

        if (other.t === 'traffic' || other.t === 'ambulance' || other.t === 'moneycar') {
            if (other.dead || this.dead) return;
            this.crash();
            other.crash?.(this);
            return;
        }

        if (other.t === 'player') {
            const player = other;
            if (player.shieldActive || player.invulnerableTimer > 0) {
                this.crash();
                playSfx('shield_hit' + (Math.floor(Math.random() * 3) + 1));
            } else {
                this.crash();
                player.crash();
            }
        }
    }

    /**
     * Handles police cruiser destruction.
     */
    crash() {
        if (this.dead) return;
        this.dead = true;
        this.spinning = true;
        this.spinAngle = 0;
        this.spinVx = (Math.random() < 0.5 ? -4 : 4);
        playSfx('explosion');
        playSfx('scream_' + (Math.floor(Math.random() * 5) + 1));
        this.game.onPoliceDestroyed?.(this);
    }
}
