// Pure logic constants for HighwayHighSpeed

/**
 * @typedef {Object} CarCooldowns
 * @property {number} 'SPEEDER 5000' Cooldown steps for Speeder 5000 special ability
 * @property {number} 'DELORIAN' Cooldown steps for DeLorian special ability
 * @property {number} 'BEER TRUCK' Cooldown steps for Beer Truck special ability
 * @property {number} 'PIRATE' Cooldown steps for Pirate ship special ability
 */

/**
 * @typedef {Object} CarTypes
 * @property {string} SPEEDER Identifier for Speeder 5000
 * @property {string} DELORIAN Identifier for DeLorian
 * @property {string} TRUCK Identifier for Beer Truck
 * @property {string} PIRATE Identifier for Space Pirate Ship
 */

/**
 * @typedef {Object} CarPrices
 * @property {number} 'SPEEDER 5000' Price in coins for Speeder 5000
 * @property {number} 'DELORIAN' Price in coins for DeLorian
 * @property {number} 'BEER TRUCK' Price in coins for Beer Truck
 * @property {number} 'PIRATE' Price in coins for Space Pirate Ship
 */

/**
 * @typedef {Object} GameConstants
 * @property {number} SCREEN_WIDTH Width of the game screen in pixels
 * @property {number} SCREEN_HEIGHT Height of the game screen in pixels
 * @property {number} ROAD_SPEED Base scrolling speed of the road in pixels per step
 * @property {number} ROAD_LEFT_BORDER Left boundary coordinate of the highway
 * @property {number} ROAD_RIGHT_BORDER Right boundary coordinate of the highway
 * @property {number[]} LANES_DOWN Center X coordinates of downward lanes
 * @property {number[]} LANES_UP Center X coordinates of upward lanes
 * @property {number} PLAYER_START_X Initial X position of player vehicle
 * @property {number} PLAYER_START_Y Initial Y position of player vehicle
 * @property {number} PLAYER_SPEED_H Horizontal steering speed of player
 * @property {number} PLAYER_SPEED_V Vertical acceleration speed of player
 * @property {number} PLAYER_MAX_TILT_DEG Maximum tilt banking angle in degrees
 * @property {number} PLAYER_TILT_SPEED Tilt angle adjustment speed per step
 * @property {number} PLAYER_MAX_LIVES Maximum number of lives for player
 * @property {number} FUEL_MAX Maximum fuel capacity
 * @property {number} FUEL_CONSUMPTION_RATE Fuel consumption per step
 * @property {number} FUEL_PICKUP_AMOUNT Fuel amount replenished per canister
 * @property {number} WANTED_MAX Maximum wanted level stars
 * @property {number} SHIELD_DURATION Shield duration in steps
 * @property {number} SHIELD_COOLDOWN Shield reload cooldown in steps
 * @property {number} OIL_COOLDOWN Oil drop reload cooldown in steps
 * @property {number} FUEL_CALL_COOLDOWN Fuel helicopter call reload cooldown in steps
 * @property {number} SLOWMO_DURATION Slowmo duration in steps
 * @property {number} SLOWMO_COOLDOWN Slowmo reload cooldown in steps
 * @property {CarCooldowns} SPECIAL_COOLDOWNS Cooldown table for special abilities
 * @property {CarTypes} CAR_TYPES Vehicle type identifier constants
 * @property {CarPrices} CAR_PRICES Vehicle unlock prices
 */

/** @type {GameConstants} */
var CONSTANTS = {
    // Screen and World
    SCREEN_WIDTH: 1024,
    SCREEN_HEIGHT: 568,
    ROAD_SPEED: 7,

    // Road Lanes (X coordinates)
    ROAD_LEFT_BORDER: 100,
    ROAD_RIGHT_BORDER: 670,
    LANES_DOWN: [150, 240, 340],
    LANES_UP: [440, 530, 630],

    // Player Initial State
    PLAYER_START_X: 390,
    PLAYER_START_Y: 432,
    PLAYER_SPEED_H: 4,
    PLAYER_SPEED_V: 7,
    PLAYER_MAX_TILT_DEG: 15,
    PLAYER_TILT_SPEED: 5,
    PLAYER_MAX_LIVES: 3,

    // Fuel System
    FUEL_MAX: 1000,
    FUEL_CONSUMPTION_RATE: 1, // per step
    FUEL_PICKUP_AMOUNT: 400,

    // Wanted System
    WANTED_MAX: 5,

    // Power Cooldowns & Durations (in steps @ 40 fps)
    SHIELD_DURATION: 400, // 10 seconds (room_speed * 10)
    SHIELD_COOLDOWN: 300,
    OIL_COOLDOWN: 200,
    FUEL_CALL_COOLDOWN: 600,
    SLOWMO_DURATION: 80, // 2 seconds (ice tint)
    SLOWMO_COOLDOWN: 400,

    // Car Special Cooldowns & Durations (in steps @ 40fps matching GM obj_btn_special)
    SPECIAL_COOLDOWNS: {
        'SPEEDER 5000': 1200, // 30 seconds (30 * 40)
        'DELORIAN': 2400,     // 60 seconds (60 * 40)
        'BEER TRUCK': 800,    // 20 seconds (20 * 40)
        'PIRATE': 280         // 7 seconds (7 * 40)
    },

    SPECIAL_DURATIONS: {
        'SPEEDER 5000': 400,  // 10 seconds (10 * 40)
        'DELORIAN': 200,      // 5 seconds (5 * 40)
        'BEER TRUCK': 400,    // 10 seconds (10 * 40)
        'PIRATE': 40          // 1 second (1 * 40)
    },

    // Cars Available
    CAR_TYPES: {
        SPEEDER: 'SPEEDER 5000',
        DELORIAN: 'DELORIAN',
        TRUCK: 'BEER TRUCK',
        PIRATE: 'PIRATE'
    },

    // Prices
    CAR_PRICES: {
        'SPEEDER 5000': 0,
        'DELORIAN': 0,
        'BEER TRUCK': 0,
        'PIRATE': 200
    }
};

/**
 * Plays a sound effect or music cue if the audio manager is initialized.
 *
 * @param {string} name Audio cue identifier
 * @param {number} [repeatCount=0] Repeat count
 * @param {number} [volume=100] Volume level
 */
function playSfx(name, repeatCount = 0, volume = 100) {
    if (typeof MUSIC !== 'undefined') {
        MUSIC.play(name, repeatCount, volume);
    }
}

/**
 * Stops a sound effect or music cue if the audio manager is initialized.
 *
 * @param {string} [name] Audio cue identifier
 */
function stopSfx(name) {
    if (typeof MUSIC !== 'undefined') {
        MUSIC.stop(name);
    }
}
