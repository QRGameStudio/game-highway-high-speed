// Top Score Line entity matching GameMaker obj_top_score_line

/**
 * @typedef {Object} TopScoreLineConfig
 * @property {number} [y] Initial vertical spawn coordinate
 * @property {number} [topScore] Recorded high score distance to display
 * @property {((score: number) => void)|null} [onCross] Callback invoked when player crosses line
 */

class GEOTopScoreLine extends GEO {
    /**
     * @param {GEG} game
     * @param {TopScoreLineConfig} [config]
     */
    constructor(game, config = {}) {
        super(game);
        this.t = 'top_score_line';
        this.w = CONSTANTS.ROAD_RIGHT_BORDER - CONSTANTS.ROAD_LEFT_BORDER;
        this.h = 16;
        this.x = (CONSTANTS.ROAD_LEFT_BORDER + CONSTANTS.ROAD_RIGHT_BORDER) / 2;
        this.y = config.y ?? -20;
        this.topScore = config.topScore || 0;
        this.onCross = config.onCross || null;
        this.achievementShown = false;
        this.cwl.add('player');
    }

    step() {
        // Move with the road
        this.y += CONSTANTS.ROAD_SPEED;

        // Check crossing with player
        if (!this.achievementShown) {
            const player = [...(this.game?.objectsOfTypes?.('player') || [])][0];
            if (player && Math.abs(this.y - player.y) <= (this.h + (player.h || 40)) / 2) {
                this.achievementShown = true;
                this.onCross?.(this.topScore);
            }
        }

        // Disappear when off the bottom edge
        if (this.y > this.game.h + 40) {
            this.die();
        }
    }

    /**
     * @param {GEO} other
     */
    collision(other) {
        if (other && (other.t === 'player' || other.subType === 'player') && !this.achievementShown) {
            this.achievementShown = true;
            this.onCross?.(this.topScore);
        }
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    draw(ctx) {
        const left = CONSTANTS.ROAD_LEFT_BORDER;
        const right = CONSTANTS.ROAD_RIGHT_BORDER;
        const y = this.y;

        ctx.save();

        if (!ASSETS.draw(ctx, 'spr_top_score_line_0', (left + right) / 2, y, right - left, 16)) {
            // Glowing cyan line matching obj_top_score_line make_color_rgb(0, 210, 205)
            ctx.strokeStyle = '#00d2cd';
            ctx.lineWidth = 4;
            ctx.shadowColor = '#00d2cd';
            ctx.shadowBlur = 10;
            ctx.beginPath();
            ctx.moveTo(left, y);
            ctx.lineTo(right, y);
            ctx.stroke();
        }

        // Top score text above line centered
        ctx.shadowBlur = 4;
        ctx.fillStyle = '#00d2cd';
        ctx.font = 'bold 15px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`TOP: ${Math.floor(this.topScore)}`, (left + right) / 2, y - 4);

        ctx.restore();
    }
}
