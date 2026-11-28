// Pure scoring and stats tracking for HighwayHighSpeed

/**
 * @typedef {Object} SessionStats
 * @property {number} distance Current distance traveled in meters
 * @property {number} carsKilled Number of civilian vehicles destroyed
 * @property {number} copsKilled Number of police vehicles destroyed
 * @property {number} cashEarned Amount of cash accumulated during current session
 * @property {number} topScore Highest distance record achieved
 * @property {boolean} newTopScoreAchieved Whether current session surpassed previous high score
 */

/**
 * Creates initial score and gameplay session stats.
 *
 * @param {number} topScore Previous recorded high score
 * @returns {SessionStats} Fresh stats object
 */
function createSessionStats(topScore = 0) {
    return {
        distance: 0,
        carsKilled: 0,
        copsKilled: 0,
        cashEarned: 0,
        topScore: topScore,
        newTopScoreAchieved: false
    };
}

/**
 * Updates distance traveled for one step.
 *
 * @param {SessionStats} stats Current session stats
 * @param {number} roadSpeed Step speed (defaults to CONSTANTS.ROAD_SPEED)
 * @param {boolean} isAlive Whether player vehicle is alive
 * @returns {SessionStats} Updated session stats
 */
function updateDistance(stats, roadSpeed = CONSTANTS.ROAD_SPEED, isAlive = true) {
    if (!isAlive) return stats;

    const next = { ...stats };
    next.distance += roadSpeed;

    if (next.topScore > 0 && !next.newTopScoreAchieved && next.distance > next.topScore) {
        next.newTopScoreAchieved = true;
    }

    return next;
}

/**
 * Increments destruction stats when a vehicle is destroyed.
 *
 * @param {SessionStats} stats Current stats
 * @param {'traffic' | 'police'} vehicleType Type of vehicle
 * @returns {SessionStats} Updated stats
 */
function recordKill(stats, vehicleType = 'traffic') {
    const next = { ...stats };
    next.carsKilled++;
    if (vehicleType === 'police') {
        next.copsKilled++;
    }
    return next;
}

/**
 * Adds cash when coins are collected.
 *
 * @param {SessionStats} stats Current stats
 * @param {number} amount Cash amount to add
 * @returns {SessionStats} Updated stats
 */
function addCash(stats, amount = 5) {
    const next = { ...stats };
    next.cashEarned += amount;
    return next;
}
