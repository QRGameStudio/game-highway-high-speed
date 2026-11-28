// Garage Screen for car preview, statistics, and purchasing

/**
 * @typedef {Object} GarageCar
 * @property {string} id Unique car identifier
 * @property {string} name Display name of vehicle
 * @property {string} special Special power description
 * @property {string} desc Vehicle lore and background
 * @property {number} price Cash unlock cost
 */

/**
 * @typedef {Object} GarageCallbacks
 * @property {() => void} [onBack] Callback invoked when returning to menu
 */

/** @type {GarageCar[]} */
const GARAGE_CARS = [
    {
        id: 'SPEEDER 5000',
        name: 'A-Z Speeder 5000',
        special: 'Activates mask that disguises your car as another on the map, hiding you from the police.',
        desc: "This vintage car was once used as a prop in some old spy movie, hence the design, it even includes license plate with EV1L4L1FE on it. It was kept in your dad's garage, until you found yourself in a dire need of a car. From that time onwards, it was refitted to a hovercraft, and, after many crashes, its value decreased dramatically.",
        price: 0
    },
    {
        id: 'DELORIAN',
        name: 'DeLorian',
        special: 'New technologies allow the flux capacitor to be charged faster, but unfortunately it is stuck between year 1987 and this one.',
        desc: 'This unique car from limited series, created in 1985, was found abandoned last year in the lasting forests near Nove Blansko. The car was repaired, repainted and equipped with newest technology, but still makes number one choice for the historicans - car has enabled flux capacitor powered by plutonium.',
        price: 0
    },
    {
        id: 'BEER TRUCK',
        name: 'Beer truck',
        special: 'Get a drink. It will temporary stop running out your drunkenness. But beware, it may have some side effects.',
        desc: "In an honor of an old game (even this game was supposed to be BeerRacing 2) we are introducing this old-timey truck. Interesting fact: this truck originally was not transporting beer, but liquid acid. However, in 1997, after many strikes, the company decided to listen to employees' needs and to transport beer. Nevertheless, to cut out costs, they ordered to collect beer from the ground.",
        price: 0
    },
    {
        id: 'PIRATE',
        name: 'Space-Pirate ship',
        special: "Cannons are locked 'n loaded, waiting for your order to wipe out anything what stands in their way, captain!",
        desc: 'What says Wikipedia about piracy? "Piracy is an act of robbery or criminal violence by ship or boat-borne attackers upon another ship or a coastal area, typically with the goal of stealing cargo and other valuable items or properties." So prepare your swords, load your favourite torrent site and launch your sailing ship to the space!',
        price: 200
    }
];

class Garage extends UIView {
    /**
     * @param {GEG} game
     * @param {GarageCallbacks} [callbacks]
     */
    constructor(game, callbacks = {}) {
        super(game, callbacks);
        this.selectedCarIndex = 0;
        this.rotationAngle = 0;
        this.open();
    }

    /**
     * Synchronizes active garage index with currently chosen game vehicle.
     */
    open() {
        const currentCar = this.game.selectedCar || 'SPEEDER 5000';
        const idx = GARAGE_CARS.findIndex(c => c.id === currentCar);
        if (idx !== -1) {
            this.selectedCarIndex = idx;
        }
    }

    step() {
        this.rotationAngle = (this.rotationAngle + 2) % 360;
    }

    /**
     * Advances to the next car in the showcase.
     */
    nextCar() {
        this.selectedCarIndex = (this.selectedCarIndex + 1) % GARAGE_CARS.length;
        playSfx('coin');
    }

    /**
     * Returns to the previous car in the showcase.
     */
    prevCar() {
        this.selectedCarIndex = (this.selectedCarIndex - 1 + GARAGE_CARS.length) % GARAGE_CARS.length;
        playSfx('coin');
    }

    /**
     * Selects or purchases the active vehicle.
     */
    confirmSelection() {
        this.selectCar(this.selectedCarIndex);
    }

    /**
     * Purchases or equips the car at the given index.
     *
     * @param {number} index
     */
    selectCar(index) {
        if (index >= 0 && index < GARAGE_CARS.length) {
            this.selectedCarIndex = index;
            const car = GARAGE_CARS[index];
            const isOwned = (this.game.unlockedCars && this.game.unlockedCars[car.id]) || car.price === 0;
            if (isOwned) {
                this.game.selectedCar = car.id;
                if (typeof PLAYER !== 'undefined' && PLAYER) {
                    PLAYER.carType = car.id;
                }
                this.game.saveGameState?.();
                playSfx('engine_start');
                this.callbacks.onBack?.();
            } else if ((this.game.totalCash || 0) >= car.price) {
                this.game.totalCash -= car.price;
                this.game.unlockedCars = this.game.unlockedCars || {};
                this.game.unlockedCars[car.id] = true;
                this.game.selectedCar = car.id;
                if (typeof PLAYER !== 'undefined' && PLAYER) {
                    PLAYER.carType = car.id;
                }
                this.game.saveGameState?.();
                playSfx('achievement');
            } else {
                playSfx('click_fail');
            }
        }
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     */
    draw(ctx) {
        const w = this.game.w;
        const h = this.game.h;
        const assets = this.getAssets();
        const car = GARAGE_CARS[this.selectedCarIndex];
        const isOwned = (this.game.unlockedCars && this.game.unlockedCars[car.id]) || car.price === 0;
        const isSelected = this.game.selectedCar === car.id;

        // 1. Authentic Garage Background (bg_garage)
        if (assets.has('bg_garage')) {
            assets.drawImage(ctx, 'bg_garage', 0, 0, w, h);
        } else {
            ctx.fillStyle = '#0b0f19';
            ctx.fillRect(0, 0, w, h);
        }

        // 2. Back to Menu Button (obj_btn_main_menu at x=0, y=0)
        const backW = 160;
        const backH = 46;
        if (assets.has('spr_btn_main_menu_0')) {
            assets.drawImage(ctx, 'spr_btn_main_menu_0', 0, 0, backW, backH);
        } else if (assets.has('spr_button_exit_0')) {
            assets.drawImage(ctx, 'spr_button_exit_0', 0, 0, backW, backH);
        } else {
            ctx.fillStyle = '#1e293b';
            ctx.strokeStyle = '#00e5ff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(0, 0, backW, backH, 4);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 14px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('◀ MENU', backW / 2, backH / 2);
        }

        // 3. Rotating Showcase Platform on Left (obj_garage_car at x=128, y=240)
        const showX = 128;
        const showY = 240;

        ctx.save();
        ctx.translate(showX, showY);

        // Platform base shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        ctx.beginPath();
        ctx.ellipse(0, 60, 110, 30, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Rotating car preview scaled 2.2x
        ctx.scale(2.2, 2.2);
        ctx.rotate((this.rotationAngle * Math.PI) / 180);
        this.drawCarPreview(ctx, car.id);
        ctx.restore();

        // 4. Arrow Prev / Next Buttons at bottom (obj_garage_arrow_prev and obj_garage_arrow_next)
        this.drawNavButton(ctx, 128, 512, 'prev', assets);
        this.drawNavButton(ctx, 896, 512, 'next', assets);

        // 5. Money display on Left (obj_gui_money at x=48, y=448)
        if (assets.has('spr_coin_0')) {
            assets.drawImage(ctx, 'spr_coin_0', 48, 440, 36, 36);
        } else {
            ctx.font = '28px sans-serif';
            ctx.textAlign = 'left';
            ctx.fillText('🪙', 48, 470);
        }
        ctx.fillStyle = '#ffd700';
        ctx.font = 'bold 26px monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${this.game.totalCash || 0}x`, 92, 458);

        // 6. Authentic Car Info Card (obj_garage_info at x=256, y=48)
        const cardX = 256;
        const cardY = 48;
        const cardW = 746;
        const cardH = 406;

        if (assets.has('spr_car_info_0')) {
            assets.drawImage(ctx, 'spr_car_info_0', cardX, cardY, cardW, cardH);
        } else {
            ctx.fillStyle = 'rgba(24, 32, 47, 0.95)';
            ctx.strokeStyle = '#2b8bd4';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.roundRect(cardX, cardY, cardW, cardH, 8);
            ctx.fill();
            ctx.stroke();
        }

        // Title: Centered at top in magenta rgb(192, 6, 123) / #C0067B
        const textCenterX = cardX + cardW / 2;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#c0067b';
        ctx.font = 'bold 24px monospace';
        ctx.fillText(car.name, textCenterX, cardY + 16);

        // Description Lore: Wrapped at max_line_width = 746 - 80 = 666, color rgb(138,43,226) / #8a2be2
        ctx.textAlign = 'left';
        ctx.fillStyle = '#8a2be2';
        ctx.font = '13px monospace';
        let curY = cardY + 54;
        curY = this.wrapText(ctx, car.desc, cardX + 40, curY, cardW - 80, 16);

        // Section Title: "Special ability" (Centered, black color rgb(0,0,0) in GM)
        curY += 10;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 15px monospace';
        ctx.fillText('Special ability', textCenterX, curY);

        // Special ability text: Wrapped at maxWidth = 666 (Zero overflow!)
        curY += 22;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#8a2be2';
        ctx.font = '13px monospace';
        this.wrapText(ctx, car.special, cardX + 40, curY, cardW - 80, 16);

        // Lock icon over card if vehicle is locked
        if (!isOwned && assets.has('spr_lock_0')) {
            assets.draw(ctx, 'spr_lock_0', textCenterX, cardY + cardH / 2, 72, 72, 0);
        }

        // 7. Select / Buy Action Button (obj_garage_btn_select at x=256, y=464)
        const btnY = 464;
        const btnH = 54;
        const btnCenterY = btnY + btnH / 2;

        const btnSpr = isOwned ? 'spr_btn_select_0' : 'spr_btn_buy_0';
        const drewBtnSprite = assets.has(btnSpr) && assets.draw(ctx, btnSpr, textCenterX, btnCenterY, 380, btnH, 0);

        if (!drewBtnSprite) {
            ctx.fillStyle = isSelected ? '#10b981' : isOwned ? '#00e5ff' : '#ffd700';
            ctx.beginPath();
            ctx.roundRect(textCenterX - 190, btnY, 380, btnH, 8);
            ctx.fill();

            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            if (!isOwned) {
                const canAfford = (this.game.totalCash || 0) >= car.price;
                ctx.fillStyle = canAfford ? '#ffd700' : '#ef4444';
                ctx.font = 'bold 18px monospace';
                ctx.fillText(`Price: $${car.price}`, textCenterX, btnCenterY);
            } else {
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 18px monospace';
                const actionLabel = isSelected ? 'SELECTED' : 'SELECT';
                ctx.fillText(actionLabel, textCenterX, btnCenterY);
            }
        } else if (!isOwned) {
            // Show vehicle price cleanly inside the info card above the BUY button sprite
            const canAfford = (this.game.totalCash || 0) >= car.price;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = canAfford ? '#ffd700' : '#ef4444';
            ctx.font = 'bold 18px monospace';
            ctx.fillText(`Price: $${car.price}`, textCenterX, cardY + cardH - 28);
        }
    }

    drawNavButton(ctx, x, y, direction, assets) {
        const btnW = 56;
        const btnH = 40;
        if (assets.has('spr_arrow_0')) {
            ctx.save();
            ctx.translate(x, y);
            if (direction === 'prev') {
                ctx.scale(-1, 1);
            }
            assets.draw(ctx, 'spr_arrow_0', 0, 0, btnW, btnH, 0);
            ctx.restore();
        } else {
            ctx.fillStyle = '#1e293b';
            ctx.strokeStyle = '#00e5ff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(x - btnW / 2, y - btnH / 2, btnW, btnH, 6);
            ctx.fill();
            ctx.stroke();

            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 16px monospace';
            ctx.fillText(direction === 'prev' ? '◀' : '▶', x, y);
        }
    }

    drawCarPreview(ctx, carId) {
        const assets = this.getAssets();
        let spriteKey = '';
        let drawW = 64;
        let drawH = 128;
        switch (carId) {
            case 'DELORIAN':
                spriteKey = 'spr_player_delorian_0';
                break;
            case 'BEER TRUCK':
                spriteKey = 'spr_player_truck_0';
                drawW = 68;
                drawH = 150;
                break;
            case 'PIRATE':
                spriteKey = 'spr_player_pirate_0';
                break;
            case 'SPEEDER 5000':
            default:
                spriteKey = 'spr_player_future_0';
                break;
        }
        if (!assets.has(spriteKey) || !assets.draw(ctx, spriteKey, 0, 0, drawW, drawH, 0)) {
            ctx.fillStyle = '#00e5ff';
            ctx.fillRect(-21, -38, 42, 76);
        }
    }

    /**
     * Handles pointer clicks in garage UI.
     *
     * @param {number} x Click X coordinate
     * @param {number} y Click Y coordinate
     * @returns {boolean} True if click hit an interactive button
     */
    handleClick(x, y) {
        // 1. Back button (top left corner x <= 200, y <= 60)
        if (x <= 200 && y <= 60) {
            this.callbacks.onBack?.();
            return true;
        }

        // 2. Prev Arrow at bottom (GM position x: 50-200, y: 460-560)
        if (x >= 50 && x <= 200 && y >= 460 && y <= 560) {
            this.prevCar();
            return true;
        }

        // 3. Next Arrow at bottom (GM position x: 800-980, y: 460-560)
        if (x >= 800 && x <= 980 && y >= 460 && y <= 560) {
            this.nextCar();
            return true;
        }

        // 4. Select / Buy Button (x: 256 to 820, y: 440 to 540)
        if (x >= 256 && x <= 820 && y >= 440 && y <= 540) {
            this.selectCar(this.selectedCarIndex);
            return true;
        }

        return false;
    }
}
