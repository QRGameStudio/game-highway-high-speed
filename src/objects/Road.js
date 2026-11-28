// Road background and highway scrolling environment

/**
 * Road background and highway scrolling environment entity.
 */
class GEORoad extends GEO {
    /**
     * @param {GEG} game
     */
    constructor(game) {
        super(game);
        this.t = 'road';
        this.w = CONSTANTS.SCREEN_WIDTH;
        this.h = CONSTANTS.SCREEN_HEIGHT;
        this.x = this.wh;
        this.y = this.hh;

        this.scrollOffset = 0;
        this.speed = CONSTANTS.ROAD_SPEED;
        this.topScoreLine = null; // Distance at which previous high score occurred
    }

    step() {
        this.speed = (this.game && this.game.roadSpeed) ? this.game.roadSpeed : CONSTANTS.ROAD_SPEED;
        this.scrollOffset = (this.scrollOffset + this.speed) % 192;
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    draw(ctx) {
        const h = this.game.h || 568;
        const w = this.game.w || 1024;
        const left = CONSTANTS.ROAD_LEFT_BORDER;
        const right = CONSTANTS.ROAD_RIGHT_BORDER;
        const roadWidth = right - left;
        const isFuture = this.game && this.game.skinset === 'FUTURE';
        const bgKey = isFuture ? 'bg_road_future' : 'bg_road_classic';

        // 1. Render authentic GameMaker highway background
        let renderedBg = false;
        const img = ASSETS.get(bgKey);
        if (img && img.complete && img.naturalHeight > 0) {
            const bgH = img.naturalHeight; // 192
            const bgW = img.naturalWidth || 1024;
            const startY = (this.scrollOffset % bgH) - bgH;
            for (let y = startY; y < h + bgH; y += bgH) {
                ctx.drawImage(img, 0, y, bgW, bgH);
            }
            renderedBg = true;
        }

        // Fallback procedural drawing if image not yet loaded or in Node.js test
        if (!renderedBg) {
            const isClassic = !isFuture;
            ctx.fillStyle = isClassic ? '#2d5a1e' : '#0e1811';
            ctx.fillRect(0, 0, left, h);

            ctx.fillStyle = isClassic ? '#32373f' : '#1c212d';
            ctx.fillRect(left, 0, roadWidth, h);

            ctx.fillStyle = isClassic ? '#eab308' : '#f5c518';
            ctx.fillRect(left - 4, 0, 4, h);
            ctx.fillRect(right, 0, 4, h);

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
            ctx.lineWidth = 2;
            ctx.setLineDash([20, 28]);
            ctx.lineDashOffset = -this.scrollOffset;

            const laneBoundaries = [195, 290, 485, 580];
            for (const bx of laneBoundaries) {
                ctx.beginPath();
                ctx.moveTo(bx, 0);
                ctx.lineTo(bx, h);
                ctx.stroke();
            }

            ctx.strokeStyle = '#f5a623';
            ctx.lineWidth = 3;
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(387, 0);
            ctx.lineTo(387, h);
            ctx.moveTo(393, 0);
            ctx.lineTo(393, h);
            ctx.stroke();

            ctx.fillStyle = '#0f141d';
            ctx.fillRect(right + 4, 0, w - right, h);
        }

        // 2. High Score Line (if crossing current distance)
        if (this.topScoreLine !== null) {
            const lineY = this.topScoreLine;
            if (lineY >= 0 && lineY <= h) {
                ctx.strokeStyle = '#ff0055';
                ctx.lineWidth = 4;
                ctx.beginPath();
                ctx.moveTo(left, lineY);
                ctx.lineTo(right, lineY);
                ctx.stroke();

                ctx.fillStyle = '#ff0055';
                ctx.font = 'bold 12px monospace';
                ctx.fillText('TOP SCORE RECORD', left + 10, lineY - 6);
            }
        }
    }
}
