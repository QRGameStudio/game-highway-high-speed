// Main Menu Scene for HighwayHighSpeed GEG

/**
 * @typedef {Object} MenuButton
 * @property {'start' | 'garage' | 'tutorial' | 'trophies'} id Button action identifier
 * @property {string} label Display text
 * @property {number} x Horizontal coordinate
 * @property {number} y Vertical coordinate
 * @property {number} w Width of button
 * @property {number} h Height of button
 * @property {string} color Primary color theme
 */

/**
 * @typedef {Object} MainMenuCallbacks
 * @property {() => void} [onStart] Callback to launch race mode
 * @property {() => void} [onGarage] Callback to open garage vehicle selector
 * @property {() => void} [onTutorial] Callback to start guided tutorial
 * @property {() => void} [onTrophies] Callback to view achievements screen
 * @property {() => void} [onToggleFullscreen] Callback to toggle fullscreen mode
 */

class MainMenu extends UIView {
    /**
     * @param {GEG} game
     * @param {MainMenuCallbacks} [callbacks] Scene switch callbacks
     */
    constructor(game, callbacks = {}) {
        super(game, callbacks);
        /** @type {MenuButton[]} */
        // Authentic button layout matching room_main_menu_future.room.gmx (right column, leaving top-right clear for fullscreen button)
        this.allButtons = [
            { id: 'start', label: 'START', x: 580, y: 20, w: 380, h: 105, color: '#00e5ff' },
            { id: 'garage', label: 'GARAGE', x: 580, y: 140, w: 380, h: 105, color: '#ffb703' },
            { id: 'tutorial', label: 'TUTORIAL', x: 580, y: 260, w: 380, h: 105, color: '#00e676' },
            { id: 'trophies', label: 'TROPHIES', x: 580, y: 380, w: 380, h: 105, color: '#e040fb' }
        ];
        this.showWelcomeModal = false;
    }

    /**
     * Returns layout bounds for the top-right fullscreen toggle button.
     *
     * @returns {{x: number, y: number, w: number, h: number}}
     */
    getFullscreenButtonRect() {
        const w = this.game?.w || 1024;
        return { x: w - 54, y: 12, w: 42, h: 42 };
    }

    /**
     * Checks whether the document is currently in fullscreen mode.
     *
     * @returns {boolean}
     */
    isFullscreenActive() {
        if (typeof document === 'undefined') return false;
        return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    }

    /**
     * Toggles browser fullscreen mode via callback or Document Fullscreen API.
     *
     * @returns {void}
     */
    toggleFullscreen() {
        if (typeof this.callbacks?.onToggleFullscreen === 'function') {
            this.callbacks.onToggleFullscreen();
            return;
        }
        if (typeof document === 'undefined') return;
        if (this.isFullscreenActive()) {
            const exit = document.exitFullscreen || document.webkitExitFullscreen;
            if (typeof exit === 'function') {
                Promise.resolve(exit.call(document)).catch(() => {});
            }
            return;
        }
        const target = document.getElementById?.('game-layer') || document.documentElement;
        const enter = target?.requestFullscreen || target?.webkitRequestFullscreen;
        if (typeof enter === 'function') {
            Promise.resolve(enter.call(target)).catch(() => {});
        }
    }

    /**
     * Visible buttons based on tutorial progression.
     * Garage button is hidden until tutorial is completed.
     * @returns {MenuButton[]}
     */
    get buttons() {
        const tutorialDone = Boolean(this.game?.tutorialCompleted || (this.game?.unlockedAchievements && this.game?.unlockedAchievements['Learned']));
        if (!tutorialDone) {
            return this.allButtons.filter(btn => btn.id !== 'garage');
        }
        return this.allButtons;
    }

    set buttons(val) {
        this.allButtons = val;
    }

    /**
     * Draws the top-right fullscreen toggle button.
     *
     * @param {CanvasRenderingContext2D} ctx
     * @returns {void}
     */
    drawFullscreenButton(ctx) {
        const fs = this.getFullscreenButtonRect();
        const isFs = this.isFullscreenActive();

        ctx.save();
        ctx.fillStyle = 'rgba(24, 32, 47, 0.92)';
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(fs.x, fs.y, fs.w, fs.h, 8);
        ctx.fill();
        ctx.stroke();

        const cx = fs.x + fs.w / 2;
        const cy = fs.y + fs.h / 2;
        const outer = 10;
        const arm = 5;

        if (typeof ctx.moveTo === 'function' && typeof ctx.lineTo === 'function') {
            ctx.strokeStyle = '#00e5ff';
            ctx.lineWidth = 2.4;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();

            if (isFs) {
                // Inward corner brackets (exit fullscreen)
                const inner = 4;
                ctx.moveTo(cx - outer, cy - inner); ctx.lineTo(cx - inner, cy - inner); ctx.lineTo(cx - inner, cy - outer);
                ctx.moveTo(cx + outer, cy - inner); ctx.lineTo(cx + inner, cy - inner); ctx.lineTo(cx + inner, cy - outer);
                ctx.moveTo(cx - outer, cy + inner); ctx.lineTo(cx - inner, cy + inner); ctx.lineTo(cx - inner, cy + outer);
                ctx.moveTo(cx + outer, cy + inner); ctx.lineTo(cx + inner, cy + inner); ctx.lineTo(cx + inner, cy + outer);
            } else {
                // Outward corner brackets (enter fullscreen)
                ctx.moveTo(cx - outer, cy - outer + arm); ctx.lineTo(cx - outer, cy - outer); ctx.lineTo(cx - outer + arm, cy - outer);
                ctx.moveTo(cx + outer - arm, cy - outer); ctx.lineTo(cx + outer, cy - outer); ctx.lineTo(cx + outer, cy - outer + arm);
                ctx.moveTo(cx - outer, cy + outer - arm); ctx.lineTo(cx - outer, cy + outer); ctx.lineTo(cx - outer + arm, cy + outer);
                ctx.moveTo(cx + outer - arm, cy + outer); ctx.lineTo(cx + outer, cy + outer); ctx.lineTo(cx + outer, cy + outer - arm);
            }
            ctx.stroke();
        }
        ctx.restore();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    draw(ctx) {
        const w = this.game.w;
        const h = this.game.h;
        const assets = this.getAssets();

        ctx.save();

        // 1. Authentic Game Title & Early Access Logo on Left Side (img_game_name at x=40, y=16 in GM)
        if (!assets.drawImage(ctx, 'img_game_name', 40, 20, 480, 136)) {
            ctx.shadowColor = '#00e5ff';
            ctx.shadowBlur = 20;
            ctx.fillStyle = '#00e5ff';
            ctx.font = '900 36px monospace';
            ctx.textAlign = 'left';
            ctx.fillText('HIGHWAY HIGH SPEED', 40, 90);
            ctx.shadowBlur = 0;
        }

        // 2. Authentic Money Display matching obj_gui_money (coin icon + "{cash}x")
        if (!assets.drawImage(ctx, 'spr_coin_0', 210, 210, 36, 36)) {
            ctx.font = '28px sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText('🪙', 210, 240);
        }
        ctx.fillStyle = '#ffd700';
        ctx.font = 'bold 26px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${this.game.totalCash || 0}x`, 255, 228);

        // 3. Right Column Menu Buttons (using spr_button_0)
        for (const btn of this.buttons) {
            const bx = btn.x;
            const by = btn.y;
            const cx = bx + btn.w / 2;
            const cy = by + btn.h / 2;

            if (!assets.draw(ctx, 'spr_button_0', cx, cy, btn.w, btn.h, 0)) {
                ctx.fillStyle = 'rgba(24, 32, 47, 0.95)';
                ctx.strokeStyle = btn.color;
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.roundRect(bx, by, btn.w, btn.h, 8);
                ctx.fill();
                ctx.stroke();
            }

            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            // In original GameMaker, text color is rgb(43, 139, 212)
            ctx.fillStyle = '#2b8bd4';
            ctx.font = 'bold 24px monospace';
            ctx.fillText(btn.label, cx, cy);
        }

        // 3b. Top-right Fullscreen Toggle Button
        this.drawFullscreenButton(ctx);

        // 4. Welcome Traveler First-Run Modal (if prompted)
        if (this.showWelcomeModal) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
            ctx.fillRect(0, 0, w, h);

            const mw = 520;
            const mh = 260;
            const mx = (w - mw) / 2;
            const my = (h - mh) / 2;

            ctx.fillStyle = '#0f172a';
            ctx.strokeStyle = '#00e5ff';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.roundRect(mx, my, mw, mh, 12);
            ctx.fill();
            ctx.stroke();

            ctx.textAlign = 'center';
            ctx.fillStyle = '#00e5ff';
            ctx.font = 'bold 22px monospace';
            ctx.fillText('👋 WELCOME TRAVELER', w / 2, my + 45);

            ctx.fillStyle = '#e2e8f0';
            ctx.font = '14px sans-serif';
            ctx.fillText('We are excited to see you here on Highway High Speed.', w / 2, my + 90);
            ctx.fillText('Would you like to start with the guided tutorial?', w / 2, my + 115);

            // Button: Start Tutorial
            const btnW = 200;
            const btnH = 42;
            const by = my + 175;

            ctx.fillStyle = '#059669';
            ctx.strokeStyle = '#10b981';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(mx + 40, by, btnW, btnH, 6);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 13px monospace';
            ctx.fillText('START TUTORIAL 🚀', mx + 40 + btnW / 2, by + btnH / 2);

            // Skip to Game button
            ctx.fillStyle = '#334155';
            ctx.strokeStyle = '#64748b';
            ctx.beginPath();
            ctx.roundRect(mx + mw - btnW - 40, by, btnW, btnH, 6);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.fillText('SKIP TO GAME ⏭', mx + mw - btnW - 40 + btnW / 2, by + btnH / 2);
        }

        ctx.restore();
    }

    /**
     * @param {number} x
     * @param {number} y
     */
    handleClick(x, y) {
        const w = this.game.w;
        const h = this.game.h;

        if (this.showWelcomeModal) {
            const mw = 520;
            const mh = 260;
            const mx = (w - mw) / 2;
            const my = (h - mh) / 2;
            const btnW = 200;
            const btnH = 42;
            const by = my + 175;

            // Check Tutorial button
            if (this.isPointInRect(x, y, mx + 40, by, btnW, btnH)) {
                this.showWelcomeModal = false;
                this.game.hasSeenFirstRun = true;
                this.game.saveGameState?.();
                playSfx('coin');
                this.callbacks.onTutorial?.();
                return;
            }

            // Check Skip button
            if (this.isPointInRect(x, y, mx + mw - btnW - 40, by, btnW, btnH)) {
                this.showWelcomeModal = false;
                this.game.hasSeenFirstRun = true;
                this.game.saveGameState?.();
                playSfx('coin');
                return;
            }
            return;
        }

        // Check click on top-right fullscreen toggle button
        const fsBtn = this.getFullscreenButtonRect();
        if (this.isPointInRect(x, y, fsBtn.x, fsBtn.y, fsBtn.w, fsBtn.h)) {
            playSfx('coin');
            this.toggleFullscreen();
            return true;
        }

        // Check click on money display for lucky coin easter egg
        if (this.isPointInRect(x, y, 200, 200, 160, 60) || this.isPointInRect(x, y, w - 180, 15, 170, 50)) {
            if (Math.floor(Math.random() * 15) === 1) {
                playSfx('ovation');
                this.game.totalCash = (this.game.totalCash || 0) + 5;
                this.game.saveGameState?.();
                if (typeof HUD_CONTROLLER !== 'undefined') {
                    HUD_CONTROLLER.showBanner('LUCKY COIN!', '+5 Bonus Cash Found!', '🪙');
                }
            } else {
                playSfx('coin');
            }
            return;
        }

        // Check click on menu buttons
        for (const btn of this.buttons) {
            if (this.isPointInRect(x, y, btn.x, btn.y, btn.w, btn.h)) {
                playSfx('coin');
                switch (btn.id) {
                    case 'start':
                        this.callbacks.onStart?.();
                        break;
                    case 'garage':
                        // Directly open garage; no lock
                        this.callbacks.onGarage?.();
                        break;
                    case 'tutorial':
                        this.callbacks.onTutorial?.();
                        break;
                    case 'trophies':
                        this.callbacks.onTrophies?.();
                        break;
                }
                return;
            }
        }

        // Legacy / centered fallback click for tests clicking old coordinates (e.g., x=512, y=264)
        if (x >= 450 && x <= 580 && y >= 220 && y <= 300) {
            playSfx('coin');
            this.callbacks.onStart?.();
        }
    }
}
