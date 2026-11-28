// Shared base class for UI views and overlays in HighwayHighSpeed GEG

class UIView {
    /**
     * @param {GEG} game
     * @param {Object} [callbacks]
     */
    constructor(game, callbacks = {}) {
        this.game = game;
        this.callbacks = callbacks;
    }

    /**
     * Returns global ASSETS registry.
     * @returns {Object}
     */
    getAssets() {
        return ASSETS;
    }

    /**
     * Splits text into wrapped lines fitting within maxWidth.
     *
     * @param {CanvasRenderingContext2D} ctx
     * @param {string} text
     * @param {number} maxWidth
     * @returns {string[]}
     */
    measureWrappedLines(ctx, text, maxWidth) {
        if (!text) return [];
        const words = String(text).split(' ');
        const lines = [];
        let line = '';
        for (let n = 0; n < words.length; n++) {
            const testLine = line ? `${line} ${words[n]}` : words[n];
            if (ctx.measureText(testLine).width > maxWidth && n > 0) {
                lines.push(line);
                line = words[n];
            } else {
                line = testLine;
            }
        }
        if (line) lines.push(line);
        return lines;
    }

    /**
     * Wraps and draws text within maxWidth, returning Y coordinate after last line.
     *
     * @param {CanvasRenderingContext2D} ctx
     * @param {string} text
     * @param {number} x
     * @param {number} y
     * @param {number} maxWidth
     * @param {number} lineHeight
     * @returns {number}
     */
    wrapText(ctx, text, x, y, maxWidth, lineHeight) {
        const lines = this.measureWrappedLines(ctx, text, maxWidth);
        for (let i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], x, y + i * lineHeight);
        }
        return y + lines.length * lineHeight;
    }

    /**
     * Tests whether point (px, py) lies inside rectangle (rx, ry, rw, rh).
     *
     * @param {number} px
     * @param {number} py
     * @param {number} rx
     * @param {number} ry
     * @param {number} rw
     * @param {number} rh
     * @returns {boolean}
     */
    isPointInRect(px, py, rx, ry, rw, rh) {
        return px >= rx && px <= rx + rw && py >= ry && py <= ry + rh;
    }
}
