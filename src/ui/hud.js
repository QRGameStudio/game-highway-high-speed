// In-game HUD overlay and achievement banner popups for HighwayHighSpeed GEG

/**
 * @typedef {Object} BannerNotification
 * @property {string} title Banner headline
 * @property {string} description Explanatory text
 * @property {string} icon Emoji or icon representation
 * @property {number} timer Remaining duration steps
 * @property {number} maxTimer Total duration steps
 */

class HUD extends UIView {
    /**
     * @param {GEG} game
     */
    constructor(game) {
        super(game);
        /** @type {BannerNotification|null} */
        this.activeBanner = null;
        /** @type {BannerNotification[]} */
        this.bannerQueue = [];
    }

    /**
     * Shows an in-game achievement or status banner.
     *
     * @param {string} title
     * @param {string} description
     * @param {string} [icon='🏆']
     * @param {number} [durationSteps=120]
     * @param {boolean} [playSound=false]
     */
    showBanner(title, description, icon = '🏆', durationSteps = 120, playSound = false) {
        /** @type {BannerNotification} */
        const item = {
            title,
            description,
            icon,
            timer: durationSteps,
            maxTimer: durationSteps,
            playSound
        };
        if (!this.activeBanner) {
            this.activeBanner = item;
            if (playSound) playSfx('achievement');
        } else {
            this.bannerQueue.push(item);
        }
    }

    /**
     * Dismisses the active banner and advances queue.
     *
     * @returns {boolean} True if a banner was dismissed
     */
    dismissActiveBanner() {
        if (this.activeBanner) {
            this.activeBanner = null;
            if (this.bannerQueue.length > 0) {
                this.activeBanner = this.bannerQueue.shift();
                if (this.activeBanner?.playSound) playSfx('achievement');
            }
            return true;
        }
        return false;
    }

    step() {
        if (this.activeBanner) {
            this.activeBanner.timer--;
            if (this.activeBanner.timer <= 0) {
                this.activeBanner = null;
            }
        }
        if (!this.activeBanner && this.bannerQueue.length > 0) {
            this.activeBanner = this.bannerQueue.shift();
            if (this.activeBanner?.playSound) playSfx('achievement');
        }
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {GEOPlayer} player
     * @param {SessionStats} stats Session stats
     * @param {PowerState} powerState Powers cooldown table
     */
    draw(ctx, player, stats, powerState) {
        const w = this.game.w;
        const h = this.game.h;

        // 1. Right Dashboard Panel (x: 680 to 1024)
        this.drawDashboard(ctx, player, stats);

        // 2. Left Side Power Buttons (x: 10 to 80)
        this.drawPowerButtons(ctx, powerState, player);

        // 3. Top Banner Notification (if active)
        this.drawBanner(ctx);
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {GEOPlayer} player
     * @param {SessionStats} stats
     */
    drawDashboard(ctx, player, stats) {
        const x = 680;
        const h = this.game.h;
        const assets = this.getAssets();

        ctx.save();

        // 1. Authentic Dashboard Backing (spr_padd_0 at x=680, y=0 matching obj_padd)
        if (assets.has('spr_padd_0')) {
            assets.drawImage(ctx, 'spr_padd_0', x, 0, this.game.w - x, h);
        } else {
            ctx.fillStyle = '#0a101a';
            ctx.fillRect(x, 0, this.game.w - x, h);
            ctx.strokeStyle = '#00e5ff';
            ctx.lineWidth = 1;
            ctx.strokeRect(x, 0, this.game.w - x, h);
        }

        // 2. Lives / Hearts display (replaces car icon with heart)
        const lives = player ? player.lives : 0;
        let carsLeftStr = lives > 0 ? String(lives) : (lives === 0 ? 'YOLO' : 'EXPLODED');

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';

        // Draw heart icon and lives count
        ctx.fillStyle = '#ff1744';
        ctx.font = '22px sans-serif';
        ctx.fillText('❤️', 700, 22);

        ctx.fillStyle = lives === 0 ? '#ff1744' : '#00e5ff';
        ctx.font = 'bold 22px monospace';
        ctx.fillText(carsLeftStr, 732, 24);

        // 3. Cars crashed (obj_draw_killed_people at x=840, y=48: "Cars crashed: " + string(cars_killed))
        ctx.fillStyle = '#ff4081';
        ctx.font = 'bold 16px monospace';
        ctx.fillText(`Cars crashed: ${stats.carsKilled}`, 700, 62);

        // 4. Distance (obj_draw_distance at x=840, y=96: "Distance: " + string(dist) + "m")
        ctx.fillStyle = '#00e5ff';
        ctx.font = 'bold 18px monospace';
        ctx.fillText(`Distance: ${Math.floor(stats.distance)}m`, 700, 95);

        // 4b. Best Top Score Record
        if (stats.topScore > 0) {
            ctx.fillStyle = '#94a3b8';
            ctx.font = '12px monospace';
            ctx.fillText(`Best: ${Math.floor(stats.topScore)}m`, 700, 122);
        }

        // 5. Petrol / Resource Bar (obj_draw_petrol at x=700, y=144)
        let petrolLabel = 'Petrol: ';
        if (player) {
            switch (player.carType) {
                case CONSTANTS.CAR_TYPES.DELORIAN: petrolLabel = 'Plutonium: '; break;
                case CONSTANTS.CAR_TYPES.SPEEDER: petrolLabel = 'Baterry: '; break;
                case CONSTANTS.CAR_TYPES.TRUCK: petrolLabel = 'Drunkenness: '; break;
                case CONSTANTS.CAR_TYPES.PIRATE: petrolLabel = 'Vitamin C: '; break;
                default: petrolLabel = 'Petrol: '; break;
            }
        }
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px monospace';
        ctx.fillText(petrolLabel, 700, 150);

        const labelWidth = ctx.measureText(petrolLabel).width;
        const fuelPercent = player ? getFuelPercentage(player.fuel) : 0;
        const barX = 700 + labelWidth + 8;
        const barW = Math.max(80, this.game.w - barX - 24);
        const barH = 16;
        const barY = 150;

        ctx.fillStyle = '#1c2436';
        ctx.fillRect(barX, barY, barW, barH);
        ctx.fillStyle = fuelPercent > 50 ? '#00e676' : fuelPercent > 20 ? '#ffea00' : '#ff1744';
        ctx.fillRect(barX, barY, (barW * fuelPercent) / 100, barH);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(barX, barY, barW, barH);

        // 6. Wanted Level Stars (obj_draw_wanted_level at x=700, y=192)
        const wanted = this.game.wantedLevel || 0;
        const starCount = 5;
        for (let i = 0; i < starCount; i++) {
            const starX = 700 + (i * 38);
            const isLit = i < Math.floor(wanted);
            if (assets.has('spr_star_0')) {
                assets.drawImage(ctx, isLit ? 'spr_star_0' : 'spr_star_1', starX, 188, 30, 30);
            } else {
                ctx.fillStyle = isLit ? '#ff0055' : '#334155';
                ctx.font = '22px sans-serif';
                ctx.fillText('★', starX, 192);
            }
        }

        // 8. Touchpad and Steering Wheel (obj_touchpad at x=850, y=416)
        const wheelCenterX = 850;
        const wheelCenterY = 416;
        const steerAngle = (this.touchpadActive && this.touchAngle !== undefined)
            ? this.touchAngle
            : (player ? player.bankAngle * 2.5 : 0);

        const carType = this.game.selectedCar || 'SPEEDER 5000';
        let wheelSprite = 'spr_steering_wheel_0';
        if (carType === 'BEER TRUCK') wheelSprite = 'spr_steering_cool_0';
        else if (carType === 'PIRATE') wheelSprite = 'spr_steering_helm_0';

        if (assets.has('spr_touchpad_0')) {
            const padSprite = this.touchpadActive ? 'spr_touchpad_1' : 'spr_touchpad_0';
            assets.draw(ctx, padSprite, wheelCenterX, wheelCenterY, 150, 150, 0);
            assets.draw(ctx, wheelSprite, wheelCenterX, wheelCenterY, 140, 140, steerAngle);
        } else {
            ctx.save();
            ctx.translate(wheelCenterX, wheelCenterY);
            ctx.rotate((steerAngle * Math.PI) / 180);
            ctx.strokeStyle = '#00e5ff';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, 45, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        }

        ctx.restore();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {PowerState} powerState
     * @param {GEOPlayer} player
     */
    drawPowerButtons(ctx, powerState, player) {
        const assets = this.getAssets();
        const currentCar = player?.carType || this.game.selectedCar;
        const isDeLorean = (currentCar === 'DELORIAN');
        const isSpecialActive = Boolean(player?.maskActive || player?.drunkActive || this.game.delorianActive || this.game.teleportEnabled || powerState.special.active);

        // Power buttons layout matching GameMaker room_game_future.room.gmx:
        // obj_btn_repel (y=64), obj_btn_oil (y=176), obj_btn_call_fuel (y=288), obj_btn_cooldown (y=400), obj_btn_special (y=512)
        const powers = [
            { id: 'shield', keyLabel: '1', sprite0: 'spr_btn_repel_0', sprite1: 'spr_btn_repel_1', y: 64, cd: powerState.shield.cooldown, maxCd: powerState.shield.maxCooldown || 300, active: !!player?.shieldActive },
            { id: 'oil', keyLabel: '2', sprite0: 'spr_btn_oil_0', sprite1: 'spr_btn_oil_1', y: 176, cd: powerState.oil.cooldown, maxCd: powerState.oil.maxCooldown || 200, active: false },
            { id: 'callFuel', keyLabel: '3', sprite0: 'spr_btn_call_fuel_0', sprite1: 'spr_btn_call_fuel_1', y: 288, cd: powerState.callFuel.cooldown, maxCd: powerState.callFuel.maxCooldown || 600, active: false },
            { id: 'slowmo', keyLabel: '4', sprite0: 'spr_btn_cooldown_0', sprite1: 'spr_btn_cooldown_1', y: 400, cd: powerState.slowmo.cooldown, maxCd: powerState.slowmo.maxCooldown || 400, active: !!this.game.slowmoActive },
            { id: 'special', keyLabel: '5', sprite0: isDeLorean ? 'spr_btn_teleport_0' : 'spr_btn_special_0', sprite1: isDeLorean ? 'spr_btn_teleport_0' : 'spr_btn_special_1', y: 512, cd: powerState.special.cooldown, maxCd: powerState.special.maxCooldown || 300, active: isSpecialActive }
        ];

        ctx.save();
        for (const p of powers) {
            const bx = 50;
            const by = p.y;
            const size = 80;

            if (assets) {
                // Always draw sprite0 so the icon does not change on click; active state is shown via border ring
                this.drawPowerSprite(ctx, p.sprite0, bx, by, size, size, assets);

                if (p.active) {
                    // Active pulsing highlight ring
                    ctx.save();
                    ctx.strokeStyle = `hsl(${(this.game.stepIndex * 10) % 360}, 100%, 60%)`;
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.arc(bx, by, size / 2 - 2, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();
                } else if (p.cd > 0) {
                    ctx.save();
                    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
                    ctx.beginPath();
                    ctx.moveTo(bx, by);
                    const maxCd = p.maxCd || 300;
                    const angle = Math.min(1, p.cd / maxCd) * Math.PI * 2;
                    ctx.arc(bx, by, size / 2, -Math.PI / 2, -Math.PI / 2 + angle);
                    ctx.closePath();
                    ctx.fill();

                    ctx.fillStyle = '#ffffff';
                    ctx.font = 'bold 14px monospace';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText(`${Math.ceil(p.cd / 40)}s`, bx, by);
                    ctx.restore();
                }

                // Keyboard hotkey indicator badge [1]..[5]
                ctx.save();
                ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
                ctx.fillRect(bx - 36, by - 36, 18, 16);
                ctx.strokeStyle = p.cd === 0 ? '#00e5ff' : '#64748b';
                ctx.lineWidth = 1;
                ctx.strokeRect(bx - 36, by - 36, 18, 16);
                ctx.fillStyle = p.cd === 0 ? '#00e5ff' : '#94a3b8';
                ctx.font = 'bold 11px monospace';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(p.keyLabel, bx - 27, by - 28);
                ctx.restore();
            } else {
                const r = 36;
                ctx.fillStyle = p.active ? '#00e5ff' : p.cd > 0 ? '#1e293b' : 'rgba(15, 23, 42, 0.9)';
                ctx.strokeStyle = p.active ? '#ffffff' : p.cd > 0 ? '#475569' : '#00e5ff';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.arc(bx, by, r, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();

                ctx.font = '24px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('⚡', bx, by);
            }
        }
        ctx.restore();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    drawBanner(ctx) {
        if (!this.activeBanner) return;

        const b = this.activeBanner;
        const bannerW = 480;
        const bannerH = 64;
        const bx = (CONSTANTS.ROAD_LEFT_BORDER + CONSTANTS.ROAD_RIGHT_BORDER) / 2 - bannerW / 2;
        const by = 24;

        ctx.save();
        // Drop shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.fillRect(bx + 4, by + 4, bannerW, bannerH);

        // Banner box
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(bx, by, bannerW, bannerH, 8);
        ctx.fill();
        ctx.stroke();

        // Icon (button sprite or emoji fallback)
        const assets = this.getAssets();
        const isSpriteIcon = b.icon.startsWith('spr_');
        const drewIconSprite = isSpriteIcon ? this.drawPowerSprite(ctx, b.icon, bx + 36, by + 32, 44, 44, assets) : false;
        if (!drewIconSprite && b.icon && !isSpriteIcon) {
            ctx.font = '28px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(b.icon, bx + 36, by + 32);
        }

        // Title (vertically centered when no description is present)
        ctx.fillStyle = '#ffd700';
        ctx.font = 'bold 15px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(b.title, bx + 70, b.description ? (by + 24) : (by + 32));

        // Description (only when present)
        if (b.description) {
            ctx.fillStyle = '#e2e8f0';
            ctx.font = '12px monospace';
            ctx.fillText(b.description, bx + 70, by + 46);
        }

        ctx.restore();
    }

    /**
     * Draws a powerup button sprite, normalizing spr_btn_teleport_0's white background
     * to match the dark gray background (rgb(87, 87, 87)) of all other powerup buttons.
     *
     * @param {CanvasRenderingContext2D} ctx
     * @param {string} spriteKey
     * @param {number} x Center X
     * @param {number} y Center Y
     * @param {number} w Width
     * @param {number} h Height
     * @param {Object} assets ASSETS registry
     * @returns {boolean} True if sprite was drawn
     */
    drawPowerSprite(ctx, spriteKey, x, y, w, h, assets) {
        if (spriteKey === 'spr_btn_teleport_0' && typeof document !== 'undefined') {
            if (!this._normalizedTeleportCanvas) {
                const img = assets.get('spr_btn_teleport_0');
                if (img && img.complete && img.naturalWidth > 0) {
                    const c = document.createElement('canvas');
                    c.width = img.naturalWidth;
                    c.height = img.naturalHeight;
                    const cctx = c.getContext('2d');
                    cctx.drawImage(img, 0, 0);
                    const imgData = cctx.getImageData(0, 0, c.width, c.height);
                    const data = imgData.data;
                    for (let i = 0; i < data.length; i += 4) {
                        if (data[i] >= 245 && data[i + 1] >= 245 && data[i + 2] >= 245 && data[i + 3] >= 250) {
                            data[i] = 87;
                            data[i + 1] = 87;
                            data[i + 2] = 87;
                        }
                    }
                    cctx.putImageData(imgData, 0, 0);
                    this._normalizedTeleportCanvas = c;
                }
            }
            if (this._normalizedTeleportCanvas) {
                ctx.drawImage(this._normalizedTeleportCanvas, x - w / 2, y - h / 2, w, h);
                return true;
            }
        }
        return assets.draw(ctx, spriteKey, x, y, w, h, 0);
    }
}
