// Pause overlay for HighwayHighSpeed GEG

/**
 * @typedef {Object} PauseMenuCallbacks
 * @property {() => void} [onResume] Callback invoked to unpause and resume race
 * @property {() => void} [onMenu] Callback invoked to exit to main menu
 */

class PauseMenu extends UIView {
    /**
     * @param {GEG} game
     * @param {PauseMenuCallbacks} [callbacks]
     */
    constructor(game, callbacks = {}) {
        super(game, callbacks);
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    draw(ctx) {
        const w = this.game.w;
        const h = this.game.h;

        // Dark dimming overlay
        ctx.fillStyle = 'rgba(10, 15, 26, 0.85)';
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Title
        ctx.fillStyle = '#00e5ff';
        ctx.font = 'bold 44px monospace';
        ctx.fillText('PAUSED', w / 2, h / 2 - 80);

        // Resume Button
        const btnW = 240;
        const btnH = 48;
        const resumeY = h / 2 - 10;
        ctx.fillStyle = '#00e5ff';
        ctx.beginPath();
        ctx.roundRect(w / 2 - btnW / 2, resumeY, btnW, btnH, 6);
        ctx.fill();

        ctx.fillStyle = '#0f141d';
        ctx.font = 'bold 16px monospace';
        ctx.fillText('RESUME RACE', w / 2, resumeY + btnH / 2);

        // Menu Button
        const menuY = h / 2 + 60;
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(w / 2 - btnW / 2, menuY, btnW, btnH, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.fillText('MAIN MENU', w / 2, menuY + btnH / 2);

        ctx.restore();
    }

    /**
     * Handles pointer clicks on pause menu buttons.
     *
     * @param {number} x
     * @param {number} y
     * @returns {boolean} True if interactive button was clicked
     */
    handleClick(x, y) {
        const w = this.game.w;
        const h = this.game.h;
        const btnW = 240;
        const btnH = 48;
        const resumeY = h / 2 - 10;
        const menuY = h / 2 + 60;

        if (this.isPointInRect(x, y, w / 2 - btnW / 2, resumeY, btnW, btnH)) {
            this.callbacks.onResume?.();
            return true;
        }
        if (this.isPointInRect(x, y, w / 2 - btnW / 2, menuY, btnW, btnH)) {
            this.callbacks.onMenu?.();
            return true;
        }
        return false;
    }
}
