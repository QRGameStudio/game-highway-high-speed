// Pure vehicle physics and control calculations for HighwayHighSpeed

/**
 * @typedef {Object} VehicleState
 * @property {number} x Current X position
 * @property {number} y Current Y position
 * @property {number} [angle] Current banking angle in degrees
 * @property {number} [fuel] Current fuel level
 * @property {boolean} [dead] Whether vehicle is destroyed
 * @property {boolean} [spinning] Whether vehicle is spinning out
 */

/**
 * @typedef {Object} VehicleInput
 * @property {boolean} [left] Move left command
 * @property {boolean} [right] Move right command
 * @property {boolean} [up] Accelerate forward command
 * @property {boolean} [down] Brake or reverse command
 */

/**
 * @typedef {Object} VehicleBounds
 * @property {number} [left] Left boundary constraint
 * @property {number} [right] Right boundary constraint
 * @property {number} [top] Top boundary constraint
 * @property {number} [bottom] Bottom boundary constraint
 */

/**
 * @typedef {Object} VehiclePhysicsResult
 * @property {number} x Updated X coordinate
 * @property {number} y Updated Y coordinate
 * @property {number} vx Horizontal velocity
 * @property {number} vy Vertical velocity
 * @property {number} angle Updated banking angle in degrees
 */

/**
 * Adjusts an angle smoothly towards a target angle.
 * Mirrors GameMaker image_angle_adjust_smoothly.
 *
 * @param {number} currentAngle Current angle in degrees
 * @param {number} targetAngle Target angle in degrees
 * @param {number} step Maximum degrees to adjust per step
 * @returns {number} Updated angle in degrees
 */
function adjustAngleSmoothly(currentAngle, targetAngle, step = CONSTANTS.PLAYER_TILT_SPEED) {
    const diff = targetAngle - currentAngle;
    if (Math.abs(diff) <= step) {
        return targetAngle;
    }
    return currentAngle + Math.sign(diff) * step;
}

/**
 * Computes player vehicle step updates based on input controls and state.
 *
 * @param {VehicleState} state Current vehicle state
 * @param {VehicleInput} input Control inputs
 * @param {VehicleBounds} [bounds] Road and screen boundary constraints
 * @returns {VehiclePhysicsResult} Updated position, velocities, and banking angle
 */
function updateVehiclePhysics(state, input, bounds = {}) {
    const leftBound = bounds.left ?? CONSTANTS.ROAD_LEFT_BORDER;
    const rightBound = bounds.right ?? CONSTANTS.ROAD_RIGHT_BORDER;
    const topBound = bounds.top ?? 50;
    const bottomBound = bounds.bottom ?? (CONSTANTS.SCREEN_HEIGHT + 100);

    let { x, y, angle = 0, fuel = 1000, dead = false, spinning = false } = state;

    let targetAngle = 0;
    let vx = 0;
    let vy = 0;

    // Disabled controls if out of fuel, dead, or spinning
    const controlsDisabled = dead || fuel <= 0 || spinning;

    if (!controlsDisabled) {
        if (input.left && !input.right) {
            vx = -CONSTANTS.PLAYER_SPEED_H;
            targetAngle = -CONSTANTS.PLAYER_MAX_TILT_DEG;
        } else if (input.right && !input.left) {
            vx = CONSTANTS.PLAYER_SPEED_H;
            targetAngle = CONSTANTS.PLAYER_MAX_TILT_DEG;
        }

        if (input.up && !input.down) {
            vy = -CONSTANTS.PLAYER_SPEED_V;
        } else if (input.down && !input.up) {
            vy = CONSTANTS.ROAD_SPEED;
        }
    } else if (fuel <= 0 && !dead) {
        // Coasting backwards when fuel runs out
        vy = CONSTANTS.ROAD_SPEED;
    }

    if (spinning) {
        angle = (angle + 18) % 360;
    } else {
        angle = adjustAngleSmoothly(angle, targetAngle, CONSTANTS.PLAYER_TILT_SPEED);
    }

    x += vx;
    y += vy;

    // Clamp coordinates to road and screen bounds
    x = Math.max(leftBound, Math.min(rightBound, x));
    y = Math.max(topBound, Math.min(bottomBound, y));

    return {
        x,
        y,
        vx,
        vy,
        angle
    };
}
