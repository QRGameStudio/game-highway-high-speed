// Trophies / Achievements View for HighwayHighSpeed GEG

/**
 * @typedef {Object} AchievementsViewCallbacks
 * @property {() => void} [onBack] Callback invoked when returning to menu
 * @property {() => void} [onCheatCode] Callback invoked to prompt cheat code modal
 */

class AchievementsView extends UIView {
    /**
     * @param {GEG} game
     * @param {AchievementsViewCallbacks} [callbacks]
     */
    constructor(game, callbacks = {}) {
        super(game, callbacks);
        this.scrollOffset = 0;
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    draw(ctx) {
        const w = this.game.w;
        const h = this.game.h;
        const assets = this.getAssets();
        const unlocked = this.game.unlockedAchievements || {};

        // 1. Authentic Trophies Background (bg_trophies)
        if (assets) {
            assets.drawImage(ctx, 'bg_trophies', 0, 0, w, h);
        } else {
            ctx.fillStyle = '#0b0f19';
            ctx.fillRect(0, 0, w, h);
        }

        // Header Title
        ctx.textAlign = 'center';
        ctx.fillStyle = '#e040fb';
        ctx.font = 'bold 36px monospace';
        ctx.fillText('TROPHIES & ACHIEVEMENTS', w / 2, 45);

        // Subheader with Fair Player / Cheater status matching obj_controller_trophies
        const total = Object.keys(ACHIEVEMENTS_CATALOG).length;
        const count = Object.keys(unlocked).length;

        let fairStatus = (this.game.cheatUsed > 0)
            ? '⚠️ You are a cheater. This will never be forgiven.'
            : '⭐ You are a fair player.';
        if (this.game.cheat42) {
            fairStatus += ' You are also a very smart person.';
        }

        ctx.fillStyle = (this.game.cheatUsed > 0) ? '#ff5252' : '#69f0ae';
        ctx.font = 'bold 12px monospace';
        ctx.fillText(fairStatus, w / 2, 72);

        // Stats summary bar
        const statsStr = `TOP: ${this.game.topScore || 0}m | DIST: ${this.game.totalDistance || 0}m | CRASHES: ${this.game.carsKilled || 0} | COPS: ${this.game.copsKilled || 0} | COINS: ${this.game.totalCash || 0} | TIME: ${this.game.secondsPlayed || 0}s | BADGES: ${count}/${total}`;
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '11px monospace';
        ctx.fillText(statsStr, w / 2, 90);

        // Achievements Grid (3 columns, 3 rows)
        const items = Object.values(ACHIEVEMENTS_CATALOG);
        const cardW = 280;
        const cardH = 85;
        const startX = 60;
        const startY = 110;
        const gapX = 40;
        const gapY = 20;

        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            const col = i % 3;
            const row = Math.floor(i / 3);
            const cx = startX + col * (cardW + gapX);
            const cy = startY + row * (cardH + gapY);

            const isDone = Boolean(unlocked[item.name]);

            // Card background using spr_achivement_0
            if (assets) {
                assets.drawImage(ctx, 'spr_achivement_0', cx, cy, cardW, cardH);
                if (isDone) {
                    assets.drawImage(ctx, 'spr_ach_trophy_0', cx + 12, cy + 16, 42, 50);
                } else {
                    ctx.font = '24px sans-serif';
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.fillText('🔒', cx + 32, cy + cardH / 2);
                }
            } else {
                ctx.fillStyle = isDone ? 'rgba(26, 36, 56, 0.95)' : 'rgba(15, 23, 42, 0.6)';
                ctx.strokeStyle = isDone ? '#e040fb' : '#334155';
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.roundRect(cx, cy, cardW, cardH, 6);
                ctx.fill();
                ctx.stroke();

                ctx.font = '28px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(isDone ? item.icon : '🔒', cx + 32, cy + cardH / 2);
            }

            // Badge Name
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillStyle = isDone ? '#ffd700' : '#64748b';
            ctx.font = 'bold 13px monospace';
            ctx.fillText(item.name, cx + 64, cy + 14);

            // Badge Description
            ctx.fillStyle = isDone ? '#e2e8f0' : '#475569';
            ctx.font = '10px monospace';
            this.wrapText(ctx, item.description, cx + 64, cy + 34, cardW - 74, 14);
        }

        // Bottom Action Buttons: CHEAT CODE and BACK
        const backBtnX = w / 2 - 190;
        const cheatBtnX = w / 2 + 10;
        const btnY = 490;
        const btnW = 180;
        const btnH = 44;

        // Back button (using spr_button_exit_0)
        if (assets) {
            assets.draw(ctx, 'spr_button_exit_0', backBtnX + btnW / 2, btnY + btnH / 2, btnW, btnH + 6, 0);
        } else {
            ctx.fillStyle = '#1e293b';
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(backBtnX, btnY, btnW, btnH, 6);
            ctx.fill();
            ctx.stroke();

            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 14px monospace';
            ctx.fillText('◀ MAIN MENU', backBtnX + btnW / 2, btnY + btnH / 2);
        }

        // Secret Cheat Code Button (using spr_btn_cheat_0)
        if (assets) {
            assets.draw(ctx, 'spr_btn_cheat_0', cheatBtnX + btnW / 2, btnY + btnH / 2, btnW, btnH + 6, 0);
        } else {
            ctx.fillStyle = '#31103f';
            ctx.strokeStyle = '#e040fb';
            ctx.beginPath();
            ctx.roundRect(cheatBtnX, btnY, btnW, btnH, 6);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#ffffff';
            ctx.fillText('🔑 CHEAT CODE', cheatBtnX + btnW / 2, btnY + btnH / 2);
        }
    }

    /**
     * Handles pointer clicks on trophies buttons.
     *
     * @param {number} x
     * @param {number} y
     * @returns {boolean} True if interactive button was clicked
     */
    handleClick(x, y) {
        const w = this.game.w;
        const backBtnX = w / 2 - 190;
        const cheatBtnX = w / 2 + 10;
        const btnY = 490;
        const btnW = 180;
        const btnH = 44;

        // Back
        if (this.isPointInRect(x, y, backBtnX, btnY, btnW, btnH)) {
            this.callbacks.onBack?.();
            return true;
        }

        // Cheat Code
        if (this.isPointInRect(x, y, cheatBtnX, btnY, btnW, btnH)) {
            this.callbacks.onCheatCode?.();
            return true;
        }

        return false;
    }
}
