// Pure fuel consumption and pickup calculations for HighwayHighSpeed

/**
 * @typedef {Object} FuelConsumptionOptions
 * @property {boolean} [isPaused] Whether game is paused
 * @property {boolean} [isDead] Whether player vehicle is dead
 * @property {boolean} [isSlowMo] Whether slow motion or teleport ability is active
 * @property {number} [consumptionRate] Custom consumption rate per step
 */

/**
 * Consumes fuel for a single simulation step.
 *
 * @param {number} currentFuel Current fuel value
 * @param {FuelConsumptionOptions} [options] Configuration flags
 * @returns {number} Updated fuel value
 */
function consumeFuel(currentFuel, options = {}) {
    if (options.isPaused || options.isDead || options.isSlowMo) {
        return currentFuel;
    }
    const rate = options.consumptionRate ?? CONSTANTS.FUEL_CONSUMPTION_RATE;
    return Math.max(0, currentFuel - rate);
}

/**
 * Adds fuel from a collected gas can.
 *
 * @param {number} currentFuel Current fuel value
 * @param {number} amount Amount to add (defaults to CONSTANTS.FUEL_PICKUP_AMOUNT)
 * @param {number} maxFuel Maximum fuel capacity (defaults to CONSTANTS.FUEL_MAX)
 * @returns {number} Updated fuel value capped at max
 */
function addFuel(currentFuel, amount = CONSTANTS.FUEL_PICKUP_AMOUNT, maxFuel = CONSTANTS.FUEL_MAX) {
    return Math.min(maxFuel, currentFuel + amount);
}

/**
 * Calculates percentage of remaining fuel.
 *
 * @param {number} currentFuel Current fuel value
 * @param {number} maxFuel Maximum capacity
 * @returns {number} Percentage between 0 and 100
 */
function getFuelPercentage(currentFuel, maxFuel = CONSTANTS.FUEL_MAX) {
    if (maxFuel <= 0) return 0;
    return Math.max(0, Math.min(100, (currentFuel / maxFuel) * 100));
}
