// Helicopter entities: Shared base class, Fuel Delivery Chopper, and Police Pursuit Chopper

/**
 * @typedef {Object} HelicopterConfig
 * @property {number} [x] Starting horizontal coordinate
 * @property {number} [y] Starting vertical coordinate
 */

class GEOBaseHelicopter extends GEO {
    /**
     * @param {GEG} game
     * @param {HelicopterConfig} [config]
     * @param {Object} [opts]
     */
    constructor(game, config = {}, opts = {}) {
        super(game);
        this.t = opts.type || 'helicopter';
        this.w = opts.w || 54;
        this.h = opts.h || 80;

        // Spawn off-screen horizontally matching GameMaker obj_heli Create Event
        const spawnLeft = Math.random() < 0.5;
        const defaultX = spawnLeft ? -this.w : ((game?.w || CONSTANTS.SCREEN_WIDTH || 1024) + this.w);
        const yFactor = opts.yRangeFactor ?? 0.4;
        const yOffset = opts.yOffset ?? 60;
        const defaultY = Math.random() * ((game?.h || CONSTANTS.SCREEN_HEIGHT || 568) * yFactor) + yOffset;

        this.x = config.x ?? defaultX;
        this.y = config.y ?? defaultY;

        this.movingSpeed = 12; // GameMaker moving_speed = 12
        this.stage = 'MOVING_2_PLAYER';
        this.rotorAngle = 0;
        this.rotorSpeed = opts.rotorSpeed ?? 45;
        this.tick = 0;
        this.leaveVx = 0;
        this.leaveVy = 0;
        this.ia = 0;

        if (opts.launchAudio) {
            playSfx(opts.launchAudio);
        }
    }

    step() {
        this.rotorAngle += this.rotorSpeed;

        // When DeLorean speeds through time, helicopter falls behind rapidly
        if (this.game && this.game.delorianActive) {
            this.stage = 'LEAVING';
            this.y += Math.max(16, (this.game.roadSpeed || CONSTANTS.ROAD_SPEED) + 8);
            if (this.y > (this.game?.h || 568) + 150) {
                this.die();
            }
            return;
        }

        this.preStep?.();

        if (this.stage === 'MOVING_2_PLAYER' || this.stage === 'entering') {
            const player = [...(this.game?.objectsOfTypes('player') || [])][0];
            let tx = CONSTANTS.ROAD_LEFT_BORDER + (CONSTANTS.ROAD_RIGHT_BORDER - CONSTANTS.ROAD_LEFT_BORDER) / 2;
            let ty = this.getDefaultTargetY();

            if (player && !player.dead && player.state !== 'CRASHING_OUT') {
                tx = Math.max(CONSTANTS.ROAD_LEFT_BORDER + 35, Math.min(CONSTANTS.ROAD_RIGHT_BORDER - 35, player.x));
                const playerY = player.state === 'ENTERING' ? (CONSTANTS.PLAYER_START_Y || 440) : player.y;
                ty = this.getPlayerTargetY(playerY);
            }

            const dx = tx - this.x;
            const dy = ty - this.y;
            const dist = Math.hypot(dx, dy);
            const ySnapTolerance = this.getSnapToleranceY();

            if (dist <= this.movingSpeed || (Math.abs(dx) < 8 && Math.abs(dy) < ySnapTolerance)) {
                this.x = tx;
                this.y = ty;
                this.stage = 'WAITING_4_DROP';
                this.tick = 0;
                this.ia = 0;
            } else {
                this.x += (dx / dist) * this.movingSpeed;
                this.y += (dy / dist) * this.movingSpeed;
                const angleDeg = (Math.atan2(dy, dx) * 180 / Math.PI) + 90;
                this.ia = Math.max(-25, Math.min(25, angleDeg));
            }
        } else if (this.stage === 'WAITING_4_DROP' || this.stage === 'dropping') {
            this.onDropWaitTick();
        } else if (this.stage === 'WAITING_4_LEAVE') {
            this.tick++;
            // Wait 1 * room_speed (40 steps) then choose random exit angle
            if (this.tick >= 40) {
                this.stage = 'LEAVING';
                const leaveAngle = Math.random() * Math.PI * 2;
                this.leaveVx = Math.cos(leaveAngle) * this.movingSpeed;
                this.leaveVy = Math.sin(leaveAngle) * this.movingSpeed;
                this.ia = (leaveAngle * 180 / Math.PI) + 90;
            }
        } else if (this.stage === 'LEAVING' || this.stage === 'exiting') {
            this.x += (this.leaveVx || 2);
            this.y += (this.leaveVy || -10);
            if (this.x < -150 || this.x > (this.game?.w || 1024) + 150 || this.y < -150 || this.y > (this.game?.h || 568) + 150) {
                this.die();
            }
        }
    }

    getDefaultTargetY() { return 220; }
    getPlayerTargetY(playerY) { return playerY - 48; }
    getSnapToleranceY() { return 14; }
    onDropWaitTick() {}

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    draw(ctx) {
        this.preDraw?.(ctx);

        ctx.save();
        ctx.translate(this.x, this.y);
        if (this.ia) {
            ctx.rotate((this.ia * Math.PI) / 180);
        }

        // Ground shadow (offset below)
        const shadowRx = this.getShadowRx();
        const shadowRy = this.getShadowRy();
        ctx.fillStyle = this.getShadowColor();
        ctx.beginPath();
        ctx.ellipse(20, 60, shadowRx, shadowRy, 0, 0, Math.PI * 2);
        ctx.fill();

        const spriteKey = this.getSpriteKey();
        if (!spriteKey || !ASSETS.draw(ctx, spriteKey, 0, 0, 80, 110)) {
            this.drawFallback(ctx);
        }

        ctx.restore();
    }

    getShadowRx() { return 24; }
    getShadowRy() { return 30; }
    getShadowColor() { return 'rgba(0, 0, 0, 0.25)'; }
    getSpriteKey() { return ''; }

    /**
     * Draws spinning main rotor blades centered at (0, 0).
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} radius
     * @param {string} strokeStyle
     */
    drawRotorBlades(ctx, radius, strokeStyle) {
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = 3;
        ctx.save();
        ctx.rotate(this.rotorAngle * Math.PI / 180);
        ctx.beginPath();
        ctx.moveTo(-radius, 0);
        ctx.lineTo(radius, 0);
        ctx.moveTo(0, -radius);
        ctx.lineTo(0, radius);
        ctx.stroke();
        ctx.restore();
    }
}

class GEOHelicopterFuel extends GEOBaseHelicopter {
    /**
     * @param {GEG} game
     * @param {HelicopterConfig} [config]
     */
    constructor(game, config = {}) {
        super(game, config, {
            type: 'helicopter',
            w: 54,
            h: 80,
            yRangeFactor: 0.4,
            yOffset: 60,
            rotorSpeed: 45,
            launchAudio: 'sound_choppa'
        });
        this.dropped = false;
    }

    getDefaultTargetY() { return 220; }
    getPlayerTargetY(playerY) { return Math.max(80, Math.min(360, playerY - 48 - 10 - this.h / 2)); }
    getSnapToleranceY() { return 14; }

    onDropWaitTick() {
        this.tick++;
        // Wait 0.25 * room_speed (10 steps) then drop single gas can in player lane
        if (this.tick >= 10 && !this.dropped) {
            this.dropFuel();
            this.dropped = true;
            this.stage = 'WAITING_4_LEAVE';
        }
    }

    /**
     * Drops fuel container directly ahead of player in active lane.
     */
    dropFuel() {
        if (this.game) {
            const gas = new GEOGasCan(this.game, {
                x: this.x,
                y: this.y
            });
            this.game.addObject(gas);
        }
        playSfx('gas');
    }

    getSpriteKey() {
        const isFuture = this.game && this.game.skinset === 'FUTURE';
        const frame = Math.floor(this.rotorAngle / 45) % 4;
        return isFuture ? ('spr_helicopter_future_' + (frame % 3)) : ('spr_helicopter_civil_' + frame);
    }

    drawFallback(ctx) {
        // Fuselage (Yellow Civil Fuel Transport)
        ctx.fillStyle = '#ffb703';
        ctx.strokeStyle = '#fb8500';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 32, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Tail Boom
        ctx.fillStyle = '#ffb703';
        ctx.fillRect(-4, 25, 8, 30);
        ctx.fillRect(-12, 50, 24, 4);

        // Cockpit Glass
        ctx.fillStyle = '#219ebc';
        ctx.beginPath();
        ctx.ellipse(0, -14, 12, 14, 0, 0, Math.PI * 2);
        ctx.fill();

        this.drawRotorBlades(ctx, 45, 'rgba(255, 255, 255, 0.7)');
    }
}

class GEOPoliceHeli extends GEOBaseHelicopter {
    /**
     * @param {GEG} game
     * @param {HelicopterConfig} [config]
     */
    constructor(game, config = {}) {
        super(game, config, {
            type: 'police_heli',
            w: 60,
            h: 80,
            yRangeFactor: 0.3,
            yOffset: 40,
            rotorSpeed: 50,
            launchAudio: 'sound_choppa'
        });
        this.bombs = Math.floor(Math.random() * 4) + 1; // 1 to 4 bombs matching GameMaker irandom(3) + 1
    }

    preStep() {
        // Leave if wanted level dropped below 4
        if (this.game && this.game.wantedLevel < 4 && this.stage !== 'LEAVING') {
            this.stage = 'LEAVING';
            this.leaveVx = (this.x < (this.game.w || 1024) / 2 ? -this.movingSpeed : this.movingSpeed);
            this.leaveVy = -8;
            this.ia = (Math.atan2(this.leaveVy, this.leaveVx) * 180 / Math.PI) + 90;
        }
    }

    getDefaultTargetY() { return 140; }
    getPlayerTargetY(playerY) { return Math.max(50, Math.min(260, playerY - 48 - (this.h * 1.5))); }
    getSnapToleranceY() { return 16; }

    onDropWaitTick() {
        this.tick++;
        // Wait 1 * room_speed (40 steps) before dropping timed explosive bomb
        if (this.tick >= 40) {
            if (this.game) {
                const bomb = new GEOBomb(this.game, { x: this.x, y: this.y + 20 });
                this.game.addObject(bomb);
            }
            this.bombs--;
            this.tick = 0;
            this.stage = this.bombs <= 0 ? 'WAITING_4_LEAVE' : 'MOVING_2_PLAYER';
        }
    }

    preDraw(ctx) {
        const player = [...(this.game?.objectsOfTypes('player') || [])][0];
        if (player && this.stage !== 'LEAVING') {
            ctx.save();
            ctx.fillStyle = 'rgba(255, 255, 200, 0.2)';
            ctx.beginPath();
            ctx.moveTo(this.x, this.y);
            ctx.lineTo(player.x - 45, player.y);
            ctx.lineTo(player.x + 45, player.y);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = 'rgba(255, 255, 200, 0.35)';
            ctx.beginPath();
            ctx.arc(player.x, player.y, 45, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    getShadowRx() { return 26; }
    getShadowRy() { return 34; }
    getShadowColor() { return 'rgba(0, 0, 0, 0.3)'; }

    getSpriteKey() {
        const isFuture = this.game && this.game.skinset === 'FUTURE';
        const frame = Math.floor(this.rotorAngle / 45) % 4;
        return isFuture ? ('spr_police_heli_future_' + frame) : ('spr_helicopter_police_' + frame);
    }

    drawFallback(ctx) {
        ctx.fillStyle = '#0a1128';
        ctx.strokeStyle = '#001f54';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 20, 36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Tail
        ctx.fillStyle = '#0a1128';
        ctx.fillRect(-4, 30, 8, 35);
        ctx.fillRect(-14, 60, 28, 4);

        // Flashing blue beacon
        if (Math.floor((this.game?.stepIndex || 0) / 5) % 2 === 0) {
            ctx.fillStyle = '#00f0ff';
            ctx.beginPath();
            ctx.arc(0, 5, 4, 0, Math.PI * 2);
            ctx.fill();
        }

        this.drawRotorBlades(ctx, 50, 'rgba(200, 230, 255, 0.8)');
    }
}
