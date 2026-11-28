// Pure lane spawning and traffic density curves for HighwayHighSpeed

/**
 * @typedef {Object} CarSpawnConfig
 * @property {number} lane Lane index from 0 to 5
 * @property {number} x Initial horizontal spawn coordinate
 * @property {number} y Initial vertical spawn coordinate
 * @property {boolean} isDown Whether vehicle travels downwards in oncoming traffic
 * @property {number} speed Relative movement speed
 * @property {number} vspeed Vertical velocity magnitude on screen
 */

/**
 * Calculates car spawn probability divisor based on distance traveled.
 * Higher distance leads to lower divisor (more frequent spawns).
 *
 * @param {number} distance Current distance traveled
 * @returns {number} Threshold divisor (minimum 10)
 */
function getSpawnIntervalDivisor(distance) {
    return Math.max(10, Math.ceil(200 - (distance / 300)));
}

/**
 * Determines whether a new car should spawn on this step.
 *
 * @param {number} distance Current distance
 * @param {number} randomVal Random float between 0 and 1
 * @returns {boolean} True if a car should be spawned
 */
function shouldSpawnCar(distance, randomVal = Math.random()) {
    const divisor = getSpawnIntervalDivisor(distance);
    return Math.floor(randomVal * divisor) === 0;
}

/**
 * Calculates base speed and vspeed for a vehicle according to its lane index and direction.
 * Matches original GameMaker obj_car Create and Step events:
 * line_number is 0, 1, or 2 (outer to inner lane).
 * base_speed = 2 * (line_number + 1)
 * If car_dir == 1 (upward, same direction as player):
 *   base_speed -= 7 * 0.9;
 *   base_speed = min(-1, base_speed);
 * vspeed = base_speed + roadSpeed;
 *
 * @param {number} laneIndex 0, 1, or 2 within direction group (or 0 to 5)
 * @param {boolean} isDown Whether vehicle travels downstream (oncoming)
 * @param {number} [roadSpeed] Current road speed (defaults to CONSTANTS.ROAD_SPEED or 7)
 * @returns {{ baseSpeed: number, vspeed: number }} Calculated speeds
 */
function calculateLaneSpeed(laneIndex, isDown, roadSpeed = (CONSTANTS.ROAD_SPEED || 7)) {
    const lineIndex = laneIndex % 3;
    let baseSpeed = 2 * (lineIndex + 1);
    if (!isDown) {
        baseSpeed -= 7 * 0.9;
        baseSpeed = Math.min(-1, baseSpeed);
    }
    const vspeed = baseSpeed + roadSpeed;
    return {
        baseSpeed,
        vspeed
    };
}

/**
 * Determines lane index (0, 1, or 2) from horizontal coordinate x.
 *
 * @param {number} x Horizontal coordinate
 * @param {boolean} isDown Whether lane is downstream
 * @returns {number} Lane index 0, 1, or 2
 */
function getLaneIndexFromX(x, isDown) {
    const lanes = isDown ? CONSTANTS.LANES_DOWN : CONSTANTS.LANES_UP;
    if (!lanes || lanes.length === 0) return 0;
    let closestIndex = 0;
    let minDiff = Infinity;
    for (let i = 0; i < lanes.length; i++) {
        const diff = Math.abs(x - lanes[i]);
        if (diff < minDiff) {
            minDiff = diff;
            closestIndex = i;
        }
    }
    return closestIndex;
}

/**
 * Picks a random lane and computes initial position and velocity matching GameMaker obj_car.
 *
 * @param {number} randomLaneIndex Random index (0 to 5)
 * @param {number} [randomSpeedOffset] Unused speed variation for backward compatibility
 * @param {number} [spawnY] Vertical spawn coordinate (defaults to -80)
 * @returns {CarSpawnConfig} Spawn parameters
 */
function getCarSpawnConfig(randomLaneIndex, randomSpeedOffset = Math.random(), spawnY = -80) {
    // 0, 1, 2 = Down lanes; 3, 4, 5 = Up lanes
    const isDown = randomLaneIndex < 3;
    const laneSubIndex = randomLaneIndex % 3;
    const laneX = isDown
        ? CONSTANTS.LANES_DOWN[laneSubIndex]
        : CONSTANTS.LANES_UP[laneSubIndex];

    const { baseSpeed, vspeed } = calculateLaneSpeed(laneSubIndex, isDown, CONSTANTS.ROAD_SPEED);

    return {
        lane: randomLaneIndex,
        laneIndex: laneSubIndex,
        x: laneX,
        y: spawnY,
        isDown: isDown,
        baseSpeed: baseSpeed,
        speed: Math.abs(baseSpeed),
        vspeed: vspeed
    };
}

/**
 * Vehicle type names participating in spawn priority resolution.
 * @type {string[]}
 */
const VEHICLE_TYPES = ['police', 'ambulance', 'moneycar', 'traffic'];

/**
 * Vehicle spawn priority table: police > ambulance > moneycar > traffic.
 * @type {Record<string, number>}
 */
const VEHICLE_PRIORITIES = {
    police: 4,
    ambulance: 3,
    moneycar: 2,
    traffic: 1
};

/**
 * Collects objects of multiple types cleanly for both GEngine (single string/Set)
 * and unit-test mocks accepting single or rest arguments.
 *
 * @param {GEG} game Game instance
 * @param {string[]} types List of type names
 * @returns {GEO[]}
 */
function getObjectsByTypes(game, types) {
    if (!game || typeof game.objectsOfTypes !== 'function') return [];
    const results = [];
    for (const type of types) {
        for (const obj of (game.objectsOfTypes(type) || [])) {
            results.push(obj);
        }
    }
    return results;
}

/**
 * Marks a vehicle dead and detaches it immediately from engine collections so it cannot
 * draw, collide, or abort GEngine.__checkCollisions() on the current frame.
 *
 * @param {GEG} game Game instance
 * @param {GEO} vehicle Vehicle to remove
 */
function removeVehicleSilently(game, vehicle) {
    if (!vehicle) return;
    vehicle.dead = true;
    vehicle.die?.();
    if (game && game.__objects instanceof Map) {
        game.__objects.get(vehicle.t)?.delete(vehicle);
        game.__deadObjects?.delete(vehicle);
    }
}

/**
 * Returns numeric spawn priority for a vehicle type.
 *
 * @param {string} type Entity type string ('police', 'ambulance', 'moneycar', 'traffic')
 * @returns {number}
 */
function getVehiclePriority(type) {
    return VEHICLE_PRIORITIES[type] || 0;
}

/**
 * Resolves overlapping vehicles on spawn according to priority:
 * police > ambulance > moneycar > traffic.
 * Silently deletes any lower-priority overlapping vehicle before adding the new one.
 * Skips spawning if an equal- or higher-priority vehicle overlaps the spawn position.
 *
 * @param {GEG} game Game instance
 * @param {GEO} vehicle Newly created vehicle candidate
 * @returns {boolean} True if vehicle was added cleanly
 */
function spawnVehicleWithPriority(game, vehicle) {
    if (!game || !vehicle) return false;
    const newPriority = getVehiclePriority(vehicle.t);
    const existing = getObjectsByTypes(game, VEHICLE_TYPES);
    const overlapping = [];

    for (const other of existing) {
        if (!other || other === vehicle || other.dead || other.isDead) continue;
        const dxLimit = ((vehicle.wh || 22) + (other.wh || 22) + 8);
        const dyLimit = Math.max((vehicle.hh || 40) + (other.hh || 40) + 30, 116);
        if (Math.abs(other.x - vehicle.x) < dxLimit && Math.abs(other.y - vehicle.y) < dyLimit) {
            if (getVehiclePriority(other.t) >= newPriority) {
                removeVehicleSilently(game, vehicle);
                return false;
            }
            overlapping.push(other);
        }
    }

    for (const lower of overlapping) {
        removeVehicleSilently(game, lower);
    }

    game.addObject(vehicle);
    return true;
}
