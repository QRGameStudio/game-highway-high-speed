// Pure wanted system and police pursuit logic for HighwayHighSpeed

/**
 * @typedef {Object} Point2D
 * @property {number} x Horizontal coordinate
 * @property {number} y Vertical coordinate
 */

/**
 * @typedef {Object} Velocity2D
 * @property {number} vx Horizontal velocity component
 * @property {number} vy Vertical velocity component
 */

/**
 * Calculates wanted level increment when an entity is destroyed.
 * Matches authentic GameMaker: wanted_level += 1 / (1 + wanted_level)
 * Cop destroyed: wanted_level *= 1.20 (+20%)
 *
 * @param {number} currentLevel Current wanted level (0-5)
 * @param {string} targetType Type of vehicle destroyed ('civilian', 'cop', 'ambulance')
 * @returns {number} Updated wanted level clamped to CONSTANTS.WANTED_MAX
 */
function updateWantedLevel(currentLevel, targetType = 'civilian') {
    const level = currentLevel || 0;
    if (targetType === 'cop') {
        return Math.min(CONSTANTS.WANTED_MAX, Math.max(1, level * 1.20));
    }
    const increment = 1 / (1 + level);
    return Math.min(CONSTANTS.WANTED_MAX, level + increment);
}

/**
 * Calculates initial dispatch delay when wanted level first reaches 1.
 * Matches GameMaker: alarm[1] = random_range(4 * room_speed, 10 * room_speed)
 *
 * @param {number} baseFps Frame rate (default 30)
 * @returns {number} Delay in steps (4 to 10 seconds)
 */
function getFirstCopsDispatchDelay(baseFps = 30) {
    return Math.floor((4 + Math.random() * 6) * baseFps);
}

/**
 * Calculates dispatch interval in steps for police cars based on wanted level.
 * Matches GameMaker: random_range(room_speed, 20 * room_speed / max(wanted_level, 1))
 *
 * @param {number} wantedLevel Current wanted level (1-5)
 * @param {number} baseFps Frame rate (default 30)
 * @param {number} [randomVal] Normalized random factor (default Math.random())
 * @returns {number} Delay in steps until next cop dispatch
 */
function getPoliceDispatchInterval(wantedLevel, baseFps = 30, randomVal = Math.random()) {
    if (wantedLevel < 1) return Infinity;
    const minSteps = baseFps;
    const maxSteps = Math.max(minSteps, Math.floor((20 * baseFps) / Math.max(wantedLevel, 1)));
    return Math.floor(minSteps + randomVal * (maxSteps - minSteps));
}

/**
 * Calculates police chase velocity vector towards player.
 *
 * @param {Point2D} copPos Cop position { x, y }
 * @param {Point2D} playerPos Player position { x, y }
 * @param {number} speed Max chase speed
 * @returns {Velocity2D} Velocity vector { vx, vy }
 */
function calculatePoliceChaseVelocity(copPos, playerPos, speed = 5) {
    const dx = playerPos.x - copPos.x;
    const dy = playerPos.y - copPos.y;

    const vx = Math.sign(dx) * Math.min(Math.abs(dx), 3);
    const vy = Math.sign(dy) * Math.min(Math.abs(dy), speed);

    return { vx, vy };
}
