// Persistent storage wrapper using QRGames GStorage

/**
 * @typedef {Object} SavedGameProfile
 * @property {number} topScore All-time top score distance
 * @property {number} cash Current gold coins balance
 * @property {string} selectedCar Identifier of currently selected vehicle
 * @property {Record<string, boolean>} unlockedCars Map of unlocked vehicle names
 * @property {Record<string, number|boolean>} achievements Map of unlocked achievements
 * @property {boolean} tutorialCompleted Whether tutorial has been finished
 * @property {boolean} hasSeenFirstRun Whether player saw first run welcome prompt
 * @property {number} totalDistance Lifetime distance traveled
 * @property {number} carsKilled Lifetime civilian cars destroyed
 * @property {number} copsKilled Lifetime police cruisers destroyed
 * @property {number} secondsPlayed Lifetime seconds played
 * @property {boolean} cheatingWarning Whether player received cheater warning
 * @property {number} cheatUsed Counter of cheat codes used
 * @property {boolean} cheat42 Whether secret answer 42 was discovered
 */

/** @type {SavedGameProfile} */
const DEFAULT_SAVE_PROFILE = {
    topScore: 0,
    cash: 0,
    selectedCar: 'SPEEDER 5000',
    unlockedCars: { 'SPEEDER 5000': true, 'DELORIAN': true, 'BEER TRUCK': true },
    achievements: {},
    tutorialCompleted: false,
    hasSeenFirstRun: false,
    totalDistance: 0,
    carsKilled: 0,
    copsKilled: 0,
    secondsPlayed: 0,
    cheatingWarning: false,
    cheatUsed: 0,
    cheat42: false
};

class GameStorage {
    /**
     * @param {string} gameId
     */
    constructor(gameId = 'qrs.highwayhighspeed') {
        this.gameId = gameId;
        this.storageKey = 'hhs_save';
        this.gstorage = new GStorage(gameId);
    }

    /**
     * Gets a single key from GStorage.
     *
     * @param {string} key
     * @param {any} def
     * @returns {Promise<any>}
     */
    get(key, def = null) {
        return this.gstorage.get(key, def);
    }

    /**
     * Sets a single key in GStorage.
     *
     * @param {string} key
     * @param {any} value
     * @returns {Promise<boolean>}
     */
    set(key, value) {
        return this.gstorage.set(key, value);
    }

    /**
     * Deletes a key from GStorage.
     *
     * @param {string} key
     * @returns {Promise<boolean>}
     */
    del(key) {
        return this.gstorage.del(key);
    }

    /**
     * Loads saved game profile from GStorage.
     *
     * @returns {Promise<SavedGameProfile>}
     */
    async load() {
        const profile = await this.gstorage.get(this.storageKey, null);
        return profile ? { ...DEFAULT_SAVE_PROFILE, ...profile } : { ...DEFAULT_SAVE_PROFILE };
    }

    /**
     * Saves game profile to GStorage.
     *
     * @param {SavedGameProfile} state
     * @returns {Promise<boolean>}
     */
    save(state) {
        return this.gstorage.set(this.storageKey, state);
    }
}
