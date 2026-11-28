// Collectible pickups and road hazards: Shared base class, Gas Cans, Gold Coins, and Oil Slicks

/**
 * @typedef {Object} CollectibleConfig
 * @property {number} [x] Starting horizontal coordinate
 * @property {number} [y] Starting vertical coordinate
 */

/**
 * @typedef {Object} CoinConfig
 * @property {number} [x] Starting horizontal coordinate
 * @property {number} [y] Starting vertical coordinate
 * @property {boolean} [isFlyingCoin] Whether coin flies towards HUD money counter
 * @property {number} [flyDelay] Delay before flying animation starts
 */

/**
 * @typedef {Object} OilPuddleConfig
 * @property {number} [x] Starting horizontal coordinate
 * @property {number} [y] Starting vertical coordinate
 */

class GEOCollectible extends GEO {
    /**
     * @param {GEG} game
     * @param {Object} [config]
     * @param {Object} [opts]
     */
    constructor(game, config = {}, opts = {}) {
        super(game);
        this.t = opts.type || 'collectible';
        if (opts.subType) this.subType = opts.subType;
        this.w = opts.w || 26;
        this.h = opts.h || 26;

        this.x = config.x;
        this.y = config.y;
        const roadSpeed = (this.game && this.game.roadSpeed) || CONSTANTS.ROAD_SPEED || 7;
        this.sy = -(opts.useLiveRoadSpeed ? roadSpeed : (CONSTANTS.ROAD_SPEED || 7));
        this.ia = 0; // Keep collectibles upright regardless of movement direction
        this.spriteSize = opts.spriteSize || 36;
        this.offscreenBottomMargin = opts.offscreenBottomMargin ?? 50;
        this.offscreenTopMargin = opts.offscreenTopMargin ?? null;

        for (const target of (opts.cwlTargets || ['player'])) {
            this.cwl.add(target);
        }
    }

    step() {
        const h = this.game?.h || CONSTANTS.SCREEN_HEIGHT || 568;
        if (this.y > h + this.offscreenBottomMargin || (this.offscreenTopMargin !== null && this.y < -this.offscreenTopMargin)) {
            this.die();
        }
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        this.applyDrawTransform?.(ctx);

        const spriteKey = this.getSpriteKey();
        if (!spriteKey || !ASSETS.draw(ctx, spriteKey, 0, 0, this.spriteSize, this.spriteSize)) {
            this.drawFallback?.(ctx);
        }

        ctx.restore();
    }

    getSpriteKey() { return ''; }
}

class GEOGasCan extends GEOCollectible {
    /**
     * @param {GEG} game
     * @param {CollectibleConfig} [config]
     */
    constructor(game, config = {}) {
        super(game, {
            x: config.x ?? (CONSTANTS.ROAD_LEFT_BORDER + Math.random() * (CONSTANTS.ROAD_RIGHT_BORDER - CONSTANTS.ROAD_LEFT_BORDER)),
            y: config.y ?? -40
        }, {
            type: 'collectible',
            subType: 'gas',
            w: 26,
            h: 32,
            spriteSize: 36,
            offscreenBottomMargin: 50
        });
    }

    getPlayerCarType() {
        const player = [...(this.game.objectsOfTypes('player') || [])][0];
        return (player && player.carType) || this.game.selectedCar;
    }

    getSpriteKey() {
        const carType = this.getPlayerCarType();
        switch (carType) {
            case CONSTANTS.CAR_TYPES && CONSTANTS.CAR_TYPES.DELORIAN:
                return 'spr_plutonium_' + (Math.floor(Date.now() / 120) % 7);
            case CONSTANTS.CAR_TYPES && CONSTANTS.CAR_TYPES.TRUCK:
                return 'spr_beer_0';
            case CONSTANTS.CAR_TYPES && CONSTANTS.CAR_TYPES.PIRATE:
                return 'spr_fruits_' + (Math.floor(Date.now() / 200) % 5);
            case CONSTANTS.CAR_TYPES && CONSTANTS.CAR_TYPES.SPEEDER:
                return 'spr_gas_future_0';
            default:
                return 'spr_gas_0';
        }
    }

    drawFallback(ctx) {
        const carType = this.getPlayerCarType();
        switch (carType) {
            case CONSTANTS.CAR_TYPES && CONSTANTS.CAR_TYPES.DELORIAN: {
                // Plutonium Rod (spr_plutonium)
                ctx.fillStyle = '#1e293b';
                ctx.strokeStyle = '#475569';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.roundRect(-this.wh + 2, -this.hh, this.w - 4, this.h, 6);
                ctx.fill();
                ctx.stroke();

                const pulse = Math.sin(Date.now() / 120) * 0.2 + 0.8;
                ctx.fillStyle = `rgba(118, 255, 3, ${pulse})`;
                ctx.shadowColor = '#76ff03';
                ctx.shadowBlur = 8;
                ctx.fillRect(-this.wh + 5, -this.hh + 6, this.w - 10, this.h - 12);
                ctx.shadowBlur = 0;

                ctx.strokeStyle = '#334155';
                ctx.lineWidth = 1;
                for (let ry = -this.hh + 8; ry < this.hh - 6; ry += 6) {
                    ctx.beginPath();
                    ctx.moveTo(-this.wh + 3, ry);
                    ctx.lineTo(this.wh - 3, ry);
                    ctx.stroke();
                }

                ctx.fillStyle = '#0f172a';
                ctx.font = 'bold 9px monospace';
                ctx.textAlign = 'center';
                ctx.fillText('Pu', 0, 3);
                break;
            }

            case CONSTANTS.CAR_TYPES && CONSTANTS.CAR_TYPES.TRUCK: {
                // Frothing Beer Mug (spr_beer)
                ctx.fillStyle = '#f59e0b';
                ctx.strokeStyle = '#b45309';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.roundRect(-this.wh + 3, -this.hh + 5, this.w - 9, this.h - 7, 3);
                ctx.fill();
                ctx.stroke();

                ctx.strokeStyle = '#d97706';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(this.wh - 3, 2, 7, -Math.PI / 2, Math.PI / 2);
                ctx.stroke();

                ctx.fillStyle = '#ffffff';
                ctx.beginPath();
                ctx.arc(-this.wh + 6, -this.hh + 5, 4, 0, Math.PI * 2);
                ctx.arc(0, -this.hh + 3, 5, 0, Math.PI * 2);
                ctx.arc(this.wh - 7, -this.hh + 5, 4, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
                ctx.beginPath();
                ctx.arc(-2, 3, 1.5, 0, Math.PI * 2);
                ctx.arc(3, -2, 1.5, 0, Math.PI * 2);
                ctx.arc(-1, 8, 1.5, 0, Math.PI * 2);
                ctx.fill();
                break;
            }

            case CONSTANTS.CAR_TYPES && CONSTANTS.CAR_TYPES.PIRATE: {
                // Scurvy-preventing Citrus Fruit (spr_fruits)
                if (this.fruitVariant === undefined) {
                    this.fruitVariant = Math.abs(Math.floor(this.x * 13)) % 3;
                }

                if (this.fruitVariant === 0) {
                    ctx.fillStyle = '#ff9800';
                    ctx.strokeStyle = '#e65100';
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    ctx.arc(0, 0, 11, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();

                    ctx.fillStyle = '#4caf50';
                    ctx.beginPath();
                    ctx.ellipse(3, -11, 4, 2, Math.PI / 4, 0, Math.PI * 2);
                    ctx.fill();
                } else if (this.fruitVariant === 1) {
                    ctx.strokeStyle = '#fbc02d';
                    ctx.lineWidth = 6;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.arc(0, 0, 10, 0.3, Math.PI * 0.85);
                    ctx.stroke();
                    ctx.lineCap = 'butt';
                } else {
                    ctx.fillStyle = '#e53935';
                    ctx.strokeStyle = '#b71c1c';
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    ctx.arc(-4, 0, 8, 0, Math.PI * 2);
                    ctx.arc(4, 0, 8, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();

                    ctx.strokeStyle = '#5d4037';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(0, -7);
                    ctx.lineTo(2, -12);
                    ctx.stroke();
                }
                break;
            }

            case CONSTANTS.CAR_TYPES && CONSTANTS.CAR_TYPES.SPEEDER: {
                // Future Battery Capsule (spr_gas_future)
                ctx.fillStyle = '#0f172a';
                ctx.strokeStyle = '#00e5ff';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.roundRect(-this.wh, -this.hh, this.w, this.h, 6);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = '#00e5ff';
                ctx.shadowColor = '#00e5ff';
                ctx.shadowBlur = 6;
                ctx.fillRect(-this.wh + 4, -this.hh + 5, this.w - 8, this.h - 10);
                ctx.shadowBlur = 0;

                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 12px monospace';
                ctx.textAlign = 'center';
                ctx.fillText('⚡', 0, 4);
                break;
            }

            default: {
                // Classic Red fuel jerrycan (spr_gas)
                ctx.fillStyle = '#e63946';
                ctx.strokeStyle = '#a8202b';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.roundRect(-this.wh, -this.hh, this.w, this.h, 4);
                ctx.fill();
                ctx.stroke();

                ctx.fillStyle = '#2b2d42';
                ctx.fillRect(-this.wh * 0.5, -this.hh - 4, this.w * 0.5, 4);

                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 9px monospace';
                ctx.textAlign = 'center';
                ctx.fillText('GAS', 0, 3);
                break;
            }
        }
    }

    oncollision(other) {
        if (other.t === 'player') {
            other.fuel = addFuel(other.fuel, CONSTANTS.FUEL_PICKUP_AMOUNT);
            playSfx(other.carType === CONSTANTS.CAR_TYPES?.TRUCK ? 'hmm_beer' : 'gas');
            this.die();
        }
    }
}

class GEOCoin extends GEOCollectible {
    /**
     * @param {GEG} game
     * @param {CoinConfig} [config]
     */
    constructor(game, config = {}) {
        super(game, config, {
            type: 'collectible',
            subType: 'coin',
            w: 20,
            h: 20,
            spriteSize: 26,
            offscreenBottomMargin: 50,
            offscreenTopMargin: 50
        });
        this.spin = 0;
        this.isFlyingCoin = config.isFlyingCoin ?? false;
        this.flyDelay = config.flyDelay ?? 0;
    }

    step() {
        this.spin += 0.2;

        if (this.isFlyingCoin) {
            if (this.flyDelay > 0) {
                this.flyDelay--;
            } else {
                // Move towards HUD top corner (0.15 * room_width, -10)
                const targetX = 0.15 * this.game.w;
                const targetY = -20;
                const dx = targetX - this.x;
                const dy = targetY - this.y;
                const dist = Math.hypot(dx, dy);

                if (dist > 12) {
                    this.x += (dx / dist) * 12;
                    this.y += (dy / dist) * 12;
                } else {
                    this.game.onCoinCollected?.(1);
                    playSfx('cash');
                    this.die();
                    return;
                }
            }
        }

        super.step();
    }

    getSpriteKey() {
        return 'spr_coin_' + (Math.floor(Date.now() / 100) % 4);
    }

    drawFallback(ctx) {
        // 3D spinning coin effect
        const scaleX = Math.cos(this.spin);
        ctx.scale(scaleX, 1);

        ctx.fillStyle = '#ffd700';
        ctx.strokeStyle = '#d4af37';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#b8860b';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText("\x24", 0, 0);
    }

    oncollision(other) {
        if (other.t === 'player') {
            this.game.onCoinCollected?.(5);
            playSfx('coin');
            this.die();
        }
    }
}

class GEOOilPuddle extends GEOCollectible {
    /**
     * @param {GEG} game
     * @param {OilPuddleConfig} [config]
     */
    constructor(game, config = {}) {
        super(game, config, {
            type: 'oil',
            w: 40,
            h: 40,
            spriteSize: 48,
            useLiveRoadSpeed: true,
            offscreenBottomMargin: 60,
            cwlTargets: ['traffic', 'police']
        });
        this.scale = 0.1;
    }

    step() {
        const roadSpeed = (this.game && this.game.roadSpeed) || CONSTANTS.ROAD_SPEED || 7;
        this.sy = -roadSpeed;

        if (this.scale < 1.0) {
            this.scale = Math.min(1.0, this.scale + 0.05);
        }

        super.step();
    }

    applyDrawTransform(ctx) {
        ctx.scale(this.scale, this.scale);
    }

    getSpriteKey() {
        return 'spr_oil_pot_0';
    }

    drawFallback(ctx) {
        ctx.fillStyle = '#111111';
        ctx.beginPath();
        ctx.ellipse(0, 0, 20, 14, 0.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#7928ca';
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }
}
