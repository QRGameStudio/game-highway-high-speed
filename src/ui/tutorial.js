// Guided Tutorial Mode for HighwayHighSpeed GEG featuring Culbert the Assistant

/**
 * @typedef {Object} TutorialMessage
 * @property {string} speaker Name of assistant character
 * @property {string} title Topic headline
 * @property {string} text Explanatory guidance text
 * @property {string} prompt Interactive call to action
 */

/**
 * @typedef {Object} TutorialCallbacks
 * @property {() => void} [onComplete] Callback invoked when tutorial is completed or skipped
 */

class TutorialController extends UIView {
    /**
     * @param {GEG} game
     * @param {TutorialCallbacks} [callbacks]
     */
    constructor(game, callbacks = {}) {
        super(game, callbacks);
        this.stage = 0;
        this.tick = 0;

        this.steeredX = false;
        this.steeredY = false;
        this.startX = 0;
        this.startY = 0;

        this.ambulanceCrushed = false;
        this.moneycarCollected = false;

        /** @type {TutorialMessage} */
        this.message = {
            speaker: 'Culbert',
            title: 'Welcome',
            text: 'Hi there! I am Culbert, your personal assistant. You activated me by entering this cross-sector highway.',
            prompt: 'CLICK / TAP TO CONTINUE'
        };
    }

    step() {
        this.tick++;
        const player = [...this.game.objectsOfTypes('player')][0];

        // Check if player died during tutorial
        if (player && player.dead) {
            this.game.unlockAchievement?.('Die young');
        }

        // Stage 0: Welcome dialog
        if (this.stage === 0) {
            this.message = {
                speaker: 'Culbert',
                title: 'Welcome',
                text: 'Hi there! I am Culbert, your personal assistant. You activated me by entering this cross-sector highway.',
                prompt: 'TAP TO CONTINUE'
            };
        }

        // Stage 1: Steering controls
        else if (this.stage === 1) {
            this.message = {
                speaker: 'Culbert',
                title: 'Steering Controls',
                text: 'Since this is a highway, better make sure you can drive. Use A/D or ARROW KEYS to steer and accelerate.',
                prompt: 'MOVE IN ALL 4 DIRECTIONS'
            };
            if (player) {
                if (this.startX === 0) {
                    this.startX = player.x;
                    this.startY = player.y;
                }
                if (Math.abs(player.x - this.startX) > 40) this.steeredX = true;
                if (Math.abs(player.y - this.startY) > 30) this.steeredY = true;

                if (this.steeredX && this.steeredY) {
                    this.game.unlockAchievement?.('First turns');
                    this.stage = 2;
                    this.tick = 0;
                } else if (this.tick > 800) { // ~20 seconds
                    this.game.unlockAchievement?.('Wasting time');
                }
            }
        }

        // Stage 2: Avoid civilian traffic
        else if (this.stage === 2) {
            this.message = {
                speaker: 'Culbert',
                title: 'Traffic Caution',
                text: 'Excellent! Now that you can move, try not to crash into any other cars on the highway.',
                prompt: 'EVADE CIVILIAN CARS'
            };

            // Spawn civilian car periodically
            if (this.tick % 90 === 0 && [...this.game.objectsOfTypes('traffic')].length < 2) {
                const lane = Math.floor(Math.random() * 3) + 3; // up lanes
                const cfg = getCarSpawnConfig(lane);
                spawnVehicleWithPriority(this.game, new GEOTrafficCar(this.game, cfg));
            }

            // Check if player crashed into a civilian
            for (const car of this.game.objectsOfTypes('traffic')) {
                if (car.dead) {
                    this.game.unlockAchievement?.('Baby killer');
                }
            }

            if (this.tick > 240) {
                this.stage = 3;
                this.tick = 0;
            }
        }

        // Stage 3: Ambulance healing drill
        else if (this.stage === 3) {
            this.message = {
                speaker: 'Culbert',
                title: 'Emergency Ambulance',
                text: 'In real life, lives are limited! Ram the white Ambulance to gain an extra life safely.',
                prompt: 'TOUCH THE AMBULANCE FOR +1 LIFE'
            };

            const ambulances = [...this.game.objectsOfTypes('ambulance')];
            if (ambulances.length === 0 && !this.ambulanceCrushed) {
                spawnVehicleWithPriority(this.game, new GEOAmbulance(this.game, { x: CONSTANTS.LANES_UP[1], y: -80 }));
            }

            for (const amb of ambulances) {
                if (amb.crushedByPlayer) {
                    this.ambulanceCrushed = true;
                    this.stage = 4;
                    this.tick = 0;
                }
            }
        }

        // Stage 4: MoneyCar drill
        else if (this.stage === 4) {
            this.message = {
                speaker: 'Culbert',
                title: 'Armored Money Car',
                text: 'Armored Money Cars transport gold coins. Hit them to scatter coins and collect cash!',
                prompt: 'CRASH THE MONEY CAR & COLLECT COINS'
            };

            const moneycars = [...this.game.objectsOfTypes('moneycar')];
            if (moneycars.length === 0 && !this.moneycarCollected) {
                spawnVehicleWithPriority(this.game, new GEOMoneyCar(this.game, { x: CONSTANTS.LANES_UP[0], y: -80 }));
            }

            for (const mc of moneycars) {
                if (mc.crushedByPlayer || (mc.dead && mc.spinning)) {
                    this.moneycarCollected = true;
                    this.stage = 5;
                    this.tick = 0;
                }
            }
        }

        // Stage 5: Powers introduction (Shield, Oil, Chopper, Cooldown, Special)
        else if (this.stage === 5) {
            this.message = {
                speaker: 'Culbert',
                title: 'Tactical Powers',
                text: 'Use hotkeys 1-5 to activate Shield, Oil slick, Fuel delivery helicopter, Hourglass slow-mo, and Car Special!',
                prompt: 'TEST ANY POWER (KEYS 1-5)'
            };

            if (this.tick > 200) {
                this.stage = 6;
                this.tick = 0;
            }
        }

        // Stage 6: Fuel collection
        else if (this.stage === 6) {
            this.message = {
                speaker: 'Culbert',
                title: 'Refueling',
                text: 'Watch out! Fuel is running low. Grab red jerrycans on the road to refill your petrol tank.',
                prompt: 'COLLECT GAS JERRYCANS'
            };

            if ([...this.game.objectsOfTypes('collectible')].filter(c => c.subType === 'gas').length === 0) {
                this.game.addObject(new GEOGasCan(this.game, { x: CONSTANTS.LANES_UP[1], y: -40 }));
            }

            if (player && player.fuel >= CONSTANTS.FUEL_MAX * 0.85) {
                this.game.unlockAchievement?.('Learned');
                this.stage = 7;
                this.tick = 0;
            }
        }

        // Stage 7: Tutorial Complete
        else if (this.stage === 7) {
            this.message = {
                speaker: 'Culbert',
                title: 'Graduated!',
                text: 'You have mastered all fundamentals of Highway High Speed! Drive safe, outrun the police, and conquer the leaderboard!',
                prompt: 'TAP TO ENTER HIGHWAY HIGH SPEED'
            };
        }
    }

    /**
     * Advances to next tutorial stage.
     */
    advance() {
        if (this.stage === 0) {
            this.stage = 1;
            this.tick = 0;
        } else if (this.stage === 7) {
            this.complete();
        }
    }

    /**
     * Finishes tutorial and grants completion rewards.
     */
    complete() {
        this.game.unlockAchievement?.('Learned');
        this.game.tutorialCompleted = true;
        this.game.totalCash = (this.game.totalCash || 0) + 100;
        this.game.saveGameState?.();
        this.callbacks.onComplete?.();
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    draw(ctx) {
        const w = this.game.w;
        const boxX = CONSTANTS.ROAD_LEFT_BORDER + 20;
        const boxY = 380;
        const boxW = CONSTANTS.ROAD_RIGHT_BORDER - CONSTANTS.ROAD_LEFT_BORDER - 40;
        const boxH = 150;

        const assets = this.getAssets();

        ctx.save();
        // Dialog container
        ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 8);
        ctx.fill();
        ctx.stroke();

        // Culbert icon (using spr_tutorial_ach_info_0 or robot)
        if (assets) {
            assets.drawImage(ctx, 'spr_tutorial_ach_info_0', boxX + 12, boxY + 12, 36, 36);
        } else {
            ctx.font = '28px sans-serif';
            ctx.fillText('🤖', boxX + 16, boxY + 40);
        }

        // Header Title
        ctx.fillStyle = '#00e5ff';
        ctx.font = 'bold 16px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`${this.message.speaker.toUpperCase()} // ${this.message.title}`, boxX + 56, boxY + 36);

        // Message text
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '13px monospace';
        this.wrapText(ctx, this.message.text, boxX + 16, boxY + 70, boxW - 32, 20);

        // Action prompt
        ctx.fillStyle = '#ffd700';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(this.message.prompt, boxX + boxW / 2, boxY + boxH - 16);

        // Skip Tutorial Button (Top Center, using spr_btn_skik_tutorial_0)
        const skipX = boxX + boxW / 2 - 80;
        const skipY = 20;

        if (assets) {
            assets.draw(ctx, 'spr_btn_skik_tutorial_0', skipX + 80, skipY + 16, 170, 36, 0);
        } else {
            ctx.fillStyle = 'rgba(30, 41, 59, 0.85)';
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(skipX, skipY, 160, 32, 4);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#94a3b8';
            ctx.font = 'bold 11px monospace';
            ctx.fillText('SKIP TUTORIAL ⏭', skipX + 80, skipY + 20);
        }

        ctx.restore();
    }

    /**
     * Handles pointer click events during tutorial.
     *
     * @param {number} x
     * @param {number} y
     * @returns {boolean} True if interactive element was clicked
     */
    handleClick(x, y) {
        const boxX = CONSTANTS.ROAD_LEFT_BORDER + 20;
        const boxW = CONSTANTS.ROAD_RIGHT_BORDER - CONSTANTS.ROAD_LEFT_BORDER - 40;
        const skipX = boxX + boxW / 2 - 80;
        const skipY = 20;

        // Skip
        if (this.isPointInRect(x, y, skipX, skipY, 160, 32)) {
            this.complete();
            return true;
        }

        // Tap box
        if (this.isPointInRect(x, y, boxX, 380, boxW, 150)) {
            this.advance();
            return true;
        }

        return false;
    }
}
