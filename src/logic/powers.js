// Pure power abilities and cooldown logic for HighwayHighSpeed

/**
 * @typedef {Object} PowerItemState
 * @property {boolean} [active] Whether power effect is currently active
 * @property {number} [timer] Remaining active duration in steps
 * @property {number} cooldown Remaining reload cooldown in steps
 * @property {number} [maxCooldown] Total reload cooldown steps
 */

/**
 * @typedef {Object} PowerState
 * @property {PowerItemState} shield Force field shield state
 * @property {PowerItemState} oil Oil slick drop state
 * @property {PowerItemState} callFuel Civil fuel helicopter dispatch state
 * @property {PowerItemState} slowmo Hourglass cooldown reduction state
 * @property {PowerItemState} special Vehicle-specific ability state
 */

/**
 * @typedef {Object} ActivatePowerResult
 * @property {boolean} success Whether activation succeeded
 * @property {PowerState} state Updated or unmodified power state
 */

/**
 * Creates initial cooldown and power states.
 *
 * @returns {PowerState} Cooldown tracking table
 */
function createPowerState() {
    return {
        shield: { active: false, timer: 0, cooldown: 0, maxCooldown: CONSTANTS.SHIELD_COOLDOWN || 300 },
        oil: { cooldown: 0, maxCooldown: CONSTANTS.OIL_COOLDOWN || 200 },
        callFuel: { cooldown: 0, maxCooldown: CONSTANTS.FUEL_CALL_COOLDOWN || 600 },
        slowmo: { active: false, timer: 0, cooldown: 0, maxCooldown: CONSTANTS.SLOWMO_COOLDOWN || 400 },
        special: { active: false, timer: 0, cooldown: 0, maxCooldown: 300 }
    };
}

/**
 * Ticks active power timers and cooldowns for one step.
 *
 * @param {PowerState} powerState Current power state
 * @returns {PowerState} Updated power state
 */
function tickPowerTimers(powerState) {
    const next = JSON.parse(JSON.stringify(powerState));

    // Shield
    if (next.shield.active) {
        next.shield.timer--;
        if (next.shield.timer <= 0) {
            next.shield.active = false;
            next.shield.cooldown = CONSTANTS.SHIELD_COOLDOWN || 300;
            next.shield.maxCooldown = CONSTANTS.SHIELD_COOLDOWN || 300;
        }
    } else if (next.shield.cooldown > 0) {
        next.shield.cooldown--;
    }

    // Oil
    if (next.oil.cooldown > 0) {
        next.oil.cooldown--;
    }

    // Call Fuel
    if (next.callFuel.cooldown > 0) {
        next.callFuel.cooldown--;
    }

    // Slowmo
    if (next.slowmo.active) {
        next.slowmo.timer--;
        if (next.slowmo.timer <= 0) {
            next.slowmo.active = false;
            next.slowmo.cooldown = CONSTANTS.SLOWMO_COOLDOWN || 400;
            next.slowmo.maxCooldown = CONSTANTS.SLOWMO_COOLDOWN || 400;
        }
    } else if (next.slowmo.cooldown > 0) {
        next.slowmo.cooldown--;
    }

    // Special
    if (next.special.active) {
        next.special.timer--;
        if (next.special.timer <= 0) {
            next.special.active = false;
        }
    }
    if (next.special.cooldown > 0) {
        next.special.cooldown--;
    }

    return next;
}

/**
 * Attempts to activate a power ability.
 *
 * @param {PowerState} powerState Current power state
 * @param {'shield' | 'oil' | 'callFuel' | 'slowmo' | 'special'} powerName Name of power
 * @param {number|null} [duration] Custom duration
 * @param {number|null} [cooldown] Custom cooldown
 * @returns {ActivatePowerResult} Activation outcome and resulting state
 */
function activatePower(powerState, powerName, duration = null, cooldown = null) {
    const next = JSON.parse(JSON.stringify(powerState));
    const power = next[powerName];

    if (!power || power.cooldown > 0 || power.active) {
        return { success: false, state: powerState };
    }

    if (powerName === 'oil') {
        const cd = cooldown ?? CONSTANTS.OIL_COOLDOWN ?? 200;
        power.cooldown = cd;
        power.maxCooldown = cd;
        return { success: true, state: next };
    }

    if (powerName === 'callFuel') {
        const cd = cooldown ?? CONSTANTS.FUEL_CALL_COOLDOWN ?? 600;
        power.cooldown = cd;
        power.maxCooldown = cd;
        return { success: true, state: next };
    }

    if (powerName === 'slowmo') {
        power.active = true;
        power.timer = duration ?? CONSTANTS.SLOWMO_DURATION ?? 120;
        power.cooldown = cooldown ?? CONSTANTS.SLOWMO_COOLDOWN ?? 400;
        power.maxCooldown = power.cooldown;
        for (const key of ['shield', 'oil', 'callFuel', 'special']) {
            if (next[key] && next[key].cooldown > 0) {
                next[key].cooldown = Math.floor(next[key].cooldown / 10);
            }
        }
        return { success: true, state: next };
    }

    if (powerName === 'special') {
        power.active = true;
        power.timer = duration ?? 120;
        const cd = cooldown ?? 300;
        power.cooldown = cd;
        power.maxCooldown = cd;
        return { success: true, state: next };
    }

    power.active = true;
    power.timer = duration ?? (powerName === 'shield' ? CONSTANTS.SHIELD_DURATION : CONSTANTS.SLOWMO_DURATION);
    const cd = cooldown ?? (powerName === 'shield' ? CONSTANTS.SHIELD_COOLDOWN : CONSTANTS.SLOWMO_COOLDOWN);
    power.maxCooldown = cd;
    return { success: true, state: next };
}
