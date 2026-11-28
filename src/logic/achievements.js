// Pure achievements catalog, conditions, and last words for HighwayHighSpeed

var TOP_SCORE_MESSAGES = [
    "To infinity… and beyond!",
    "How Far I'll Go",
    "This thing ain't on autopilot, son",
    "So top, much impressive",
    "Just do it!"
];

var LAST_WORDS = [
    "I'll be back",
    "Needs of one outweight the need of many",
    "Should have dodged left",
    "Should have dodged right",
    "Press F to pay respect",
    "I hate sand",
    "I can make it",
    "I am suprisingly good driver",
    "So that's how to drive a car",
    "Oh, finally. I see!",
    "Dammit",
    "He's dead, Jim",
    "Shouldn't have the second sandwich",
    "Resistance is futile",
    "I will return",
    "Dodge this!",
    "I'll be back when the snow falls",
    "Don't worry, I got this",
    "Should have used shield",
    "Wow, that was close",
    "Would have looked cooler in slow-motion",
    "For the Alliance",
    "Did not expect that",
    "Last words are for fools that haven't said enough",
    "I bet I will be ressurected next season",
    "Oops",
    "Sorry about that",
    "I'll take you down with me",
    "You're not gonna get me alive",
    "You shall not pass",
    "Got it! Or no?",
    "Anger the cops, they said. It will be fun, they said",
    "It's french fries not chips"
];

/**
 * @typedef {Object} AchievementItem
 * @property {string} name Display title of achievement
 * @property {string} description Explanatory text for unlock condition
 * @property {string} icon Emoji or icon representation
 */

/**
 * @typedef {Record<string, AchievementItem>} AchievementsCatalog
 */

/**
 * @typedef {Record<string, number|boolean>} UnlockedAchievementsMap
 */

/** @type {AchievementsCatalog} */
var ACHIEVEMENTS_CATALOG = {
    'Die young': {
        name: 'Die young',
        description: 'You managed to kill yourself during tutorial.',
        icon: '💀'
    },
    'First turns': {
        name: 'First turns',
        description: 'Now you know how to change your path.',
        icon: '🏎️'
    },
    'Baby killer': {
        name: 'Baby killer',
        description: 'Crush another car during tutorial.',
        icon: '💥'
    },
    'Learned': {
        name: 'Learned',
        description: 'Tutorial completed.',
        icon: '🎓'
    },
    'Wasting time': {
        name: 'Wasting time',
        description: 'When you will get done with doing nothing, call me. I will be waiting.',
        icon: '⏳'
    },
    'New top score!': {
        name: 'New top score!',
        description: 'Set a new all-time high score record.',
        icon: '🏆'
    },
    'Speed Demon': {
        name: 'Speed Demon',
        description: 'Traveled over 10,000 meters in a single run.',
        icon: '⚡'
    },
    'Cop Buster': {
        name: 'Cop Buster',
        description: 'Destroyed 5 police cruisers.',
        icon: '🚨'
    },
    'Pirate Plunder': {
        name: 'Pirate Plunder',
        description: 'Collected 100 gold coins.',
        icon: '💰'
    }
};

/**
 * Checks if an achievement can be unlocked.
 *
 * @param {UnlockedAchievementsMap} unlockedMap Map of already unlocked achievement names -> level
 * @param {string} achievementName Name of achievement
 * @param {number} [level] Target level (default 1)
 * @returns {boolean} True if achievement is new and qualifies for unlock
 */
function canUnlockAchievement(unlockedMap, achievementName, level = 1) {
    const existing = unlockedMap[achievementName];
    if (existing !== undefined && existing >= level) {
        return false;
    }
    return Boolean(ACHIEVEMENTS_CATALOG[achievementName]);
}

/**
 * Returns a random humorous last words quote.
 *
 * @param {number} randomIndex
 * @returns {string} Quote
 */
function getRandomLastWords(randomIndex = Math.floor(Math.random() * LAST_WORDS.length)) {
    return LAST_WORDS[randomIndex % LAST_WORDS.length];
}

/**
 * Returns a random top score message.
 *
 * @param {number} randomIndex
 * @returns {string} Message
 */
function getRandomTopScoreMessage(randomIndex = Math.floor(Math.random() * TOP_SCORE_MESSAGES.length)) {
    return TOP_SCORE_MESSAGES[randomIndex % TOP_SCORE_MESSAGES.length];
}
