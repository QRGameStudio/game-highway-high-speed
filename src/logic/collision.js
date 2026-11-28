// Pure collision geometry and impact response calculations

/**
 * @typedef {Object} BoxCollider
 * @property {number} x Center X coordinate
 * @property {number} y Center Y coordinate
 * @property {number} w Width of bounding box
 * @property {number} h Height of bounding box
 */

/**
 * Checks axis-aligned bounding box collision between two entities.
 *
 * @param {BoxCollider} a Entity A
 * @param {BoxCollider} b Entity B
 * @returns {boolean} True if bounding boxes overlap
 */
function checkAABB(a, b) {
    const aHalfW = a.w / 2;
    const aHalfH = a.h / 2;
    const bHalfW = b.w / 2;
    const bHalfH = b.h / 2;

    return Math.abs(a.x - b.x) < (aHalfW + bHalfW) &&
           Math.abs(a.y - b.y) < (aHalfH + bHalfH);
}

/**
 * Evaluates collision impact severity between two vehicles.
 * Front/Rear collisions cause destruction; side-swipes cause deflection.
 *
 * @param {BoxCollider} a Entity A
 * @param {BoxCollider} b Entity B
 * @returns {'CRASH' | 'DEFLECT' | 'NONE'} Impact outcome
 */
function evaluateImpact(a, b) {
    if (!checkAABB(a, b)) {
        return 'NONE';
    }

    const dx = Math.abs(a.x - b.x);
    const dy = Math.abs(a.y - b.y);

    // If vehicles are nearly in the same lane (vertical overlap dominates): CRASH
    // If vehicles are side-by-side (horizontal distance > vertical half-heights): DEFLECT
    if (dx < 24 && dy > 20) {
        return 'CRASH';
    }

    return 'DEFLECT';
}
