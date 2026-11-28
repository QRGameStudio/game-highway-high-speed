// Game Over Scroll Screen with statistics and random last words quote

/**
 * @typedef {Object} EndgameCallbacks
 * @property {() => void} [onRestart] Callback invoked to restart race session
 * @property {() => void} [onMenu] Callback invoked to navigate back to main menu
 */

class EndgameScroll extends UIView {
    /**
     * @param {GEG} game
     * @param {SessionStats} [sessionStats]
     * @param {EndgameCallbacks} [callbacks]
     */
    constructor(game, sessionStats = {}, callbacks = {}) {
        super(game, callbacks);
        this.stats = sessionStats;
        this.lastWords = getRandomLastWords();
        this.scrollScale = 0; // Animates unrolling from 0 to 1
        this.alpha = 0;
    }

    step() {
        if (this.scrollScale < 1) {
            this.scrollScale = Math.min(1, this.scrollScale + 0.15);
        }
        if (this.alpha < 1) {
            this.alpha = Math.min(1, this.alpha + 0.15);
        }
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    draw(ctx) {
        const w = this.game.w;
        const h = this.game.h;

        // Dark smoke backdrop
        ctx.fillStyle = `rgba(10, 14, 22, ${0.85 * this.alpha})`;
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.translate(w / 2, h / 2);
        const assets = this.getAssets();
        ctx.scale(1, this.scrollScale);
        ctx.globalAlpha = this.alpha;

        const sw = 570;
        const sh = 520;
        const textLeft = -168;
        const textRight = 168;
        const textMaxW = textRight - textLeft;

        // 1. Authentic Parchment Scroll Graphic (sprite_Scroll_0) with constrained backing
        if (assets) {
            ctx.fillStyle = '#eddcb4';
            ctx.beginPath();
            const bw = 368;
            const bh = 440;
            ctx.roundRect(-bw / 2, -242, bw, bh, 8);
            ctx.fill();
            assets.draw(ctx, 'sprite_Scroll_0', 0, 0, sw, sh, 0);
        } else {
            // Parchment scroll background fallback
            ctx.fillStyle = '#f4ecd8';
            ctx.strokeStyle = '#8d6e63';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.roundRect(-sw / 2, -sh / 2, sw, sh, 12);
            ctx.fill();
            ctx.stroke();

            // Decorative scroll borders top and bottom
            ctx.fillStyle = '#6d4c41';
            ctx.fillRect(-sw / 2 - 12, -sh / 2 - 8, sw + 24, 14);
            ctx.fillRect(-sw / 2 - 12, sh / 2 - 6, sw + 24, 14);
        }

        // Header Title matching obj_endgame_scroll
        ctx.textAlign = 'left';
        ctx.fillStyle = '#c0067b';
        ctx.font = 'bold 24px Georgia, serif';
        ctx.fillText('Dear friend,', textLeft, -sh / 2 + 52);

        ctx.fillStyle = '#8a2be2';
        ctx.font = '11px monospace';
        const introBottomY = this.wrapText(
            ctx,
            'You have completed many challenges in this life.',
            textLeft,
            -sh / 2 + 78,
            textMaxW,
            15
        );

        // Stats Table
        const statsY = Math.max(-sh / 2 + 115, introBottomY + 14);
        const lineH = 22;

        ctx.fillStyle = '#2d1810';
        ctx.font = 'bold 13px monospace';

        ctx.textAlign = 'left';
        ctx.fillText('DISTANCE TRAVELED:', textLeft, statsY);
        ctx.textAlign = 'right';
        ctx.fillText(`${Math.floor(this.stats.distance || 0)} m`, textRight, statsY);

        ctx.textAlign = 'left';
        ctx.fillText('CARS CRASHED:', textLeft, statsY + lineH);
        ctx.textAlign = 'right';
        ctx.fillText(`${this.stats.carsKilled || 0}`, textRight, statsY + lineH);

        ctx.textAlign = 'left';
        ctx.fillText('CASH EARNED:', textLeft, statsY + lineH * 2);
        ctx.textAlign = 'right';
        ctx.fillText(`$ ${this.stats.cashEarned || 0}`, textRight, statsY + lineH * 2);

        ctx.textAlign = 'left';
        ctx.fillText('RECORD BEST:', textLeft, statsY + lineH * 3);
        ctx.textAlign = 'right';
        ctx.fillText(`${Math.floor(this.stats.topScore || 0)} m`, textRight, statsY + lineH * 3);

        // Last Words Section with text wrapping to prevent parchment overflow
        const lastWordsY = statsY + lineH * 4.1;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#8a2be2';
        ctx.font = '11px monospace';
        const lwHeaderBottom = this.wrapText(
            ctx,
            'We will always remember your last words:',
            textLeft,
            lastWordsY,
            textMaxW,
            15
        );

        ctx.fillStyle = '#ff00b4';
        ctx.font = 'italic bold 13px Georgia, serif';
        const quoteLines = this.measureWrappedLines(ctx, `“ ${this.lastWords} ”`, textMaxW);
        quoteLines.forEach((qLine, idx) => {
            ctx.fillText(qLine, textLeft, lwHeaderBottom + 10 + idx * 17);
        });

        const nextY = lwHeaderBottom + 10 + quoteLines.length * 17;
        if (this.stats.newTopScoreAchieved) {
            ctx.textAlign = 'center';
            ctx.fillStyle = '#e65100';
            ctx.font = 'bold 14px monospace';
            ctx.fillText('★ NEW TOP SCORE RECORD! ★', 0, Math.min(nextY + 12, 134));
        }

        // Action Buttons: PLAY AGAIN and MAIN MENU
        const btnY = 148;
        const btnW = 152;
        const btnH = 40;
        const btnGap = 12;

        // Play Again Button (using spr_button_0)
        if (assets) {
            assets.draw(ctx, 'spr_button_0', -btnW / 2 - btnGap, btnY + btnH / 2, btnW, btnH + 6, 0);
        } else {
            ctx.fillStyle = '#2e7d32';
            ctx.beginPath();
            ctx.roundRect(-btnW - btnGap, btnY, btnW, btnH, 6);
            ctx.fill();
        }

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px monospace';
        ctx.fillText('PLAY AGAIN', -btnW / 2 - btnGap, btnY + btnH / 2);

        // Main Menu Button (using spr_btn_main_menu_0)
        if (assets) {
            assets.draw(ctx, 'spr_btn_main_menu_0', btnW / 2 + btnGap, btnY + btnH / 2, btnW, btnH + 6, 0);
        } else {
            ctx.fillStyle = '#455a64';
            ctx.beginPath();
            ctx.roundRect(btnGap, btnY, btnW, btnH, 6);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.fillText('MAIN MENU', btnW / 2 + btnGap, btnY + btnH / 2);
        }

        ctx.restore();
    }

    /**
     * Handles pointer clicks on endgame scroll buttons.
     *
     * @param {number} x
     * @param {number} y
     * @returns {boolean} True if interactive button was clicked
     */
    handleClick(x, y) {
        if (this.scrollScale < 0.8) return false;

        const w = this.game.w;
        const h = this.game.h;
        const btnY = h / 2 + 148;
        const btnW = 152;
        const btnH = 40;
        const btnGap = 12;

        // Play Again
        const playX = w / 2 - btnW - btnGap;
        if (this.isPointInRect(x, y, playX, btnY, btnW, btnH)) {
            this.callbacks.onRestart?.();
            return true;
        }

        // Main Menu
        const menuX = w / 2 + btnGap;
        if (this.isPointInRect(x, y, menuX, btnY, btnW, btnH)) {
            this.callbacks.onMenu?.();
            return true;
        }

        return false;
    }
}
