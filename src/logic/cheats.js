// Secret cheat codes processor for HighwayHighSpeed matching obj_btn_cheatcode

var WITTY_CHEAT_RESPONSES = [
    "This did... nothing.",
    "I feel... same.",
    "What just happened?",
    "Error. Try typing error to fix the error.",
    "Seem same as before.",
    "Nope, that wasn't it.",
    "Better luck next time.",
    "Close one",
    "You are getting closer",
    "Wow, such try.",
    "Nope",
    "Nearly"
];

/**
 * @typedef {Object} CheatGameState
 * @property {boolean} [cheatingWarning] Whether cheating warning has triggered
 * @property {number} [totalCash] Total coins balance
 * @property {number} [cheatUsed] Counter of cheat codes used
 * @property {boolean} [cheat42] Whether 42 Easter egg was redeemed
 * @property {boolean} [explosiveTouch] Whether explosive touch mode is active
 * @property {boolean} [autoshield] Whether autoshield proximity trigger is active
 */

/**
 * @typedef {Object} CheatResult
 * @property {boolean} success Whether code was recognized
 * @property {string} message Dialogue response to code
 * @property {string} [sound] Audio cue identifier to play
 * @property {number} [coinsToSpawn] Coin count to drop
 */

/**
 * Validates and applies cheat codes matching obj_btn_cheatcode.
 *
 * @param {string} inputCode Code string entered by user
 * @param {CheatGameState} [gameState] Active game state
 * @returns {CheatResult} Outcome of cheat code application
 */
function applyCheatCode(inputCode, gameState = {}) {
    if (!inputCode) {
        return { success: false, message: 'Invalid code', sound: 'click_fail' };
    }

    const code = inputCode.trim().toLowerCase();

    // Check warning on first cheat attempt
    if (!gameState.cheatingWarning) {
        gameState.cheatingWarning = true;
    }

    switch (code) {
        case 'give me money':
        case 'cash':
        case 'rich': {
            const coins = 10 + Math.floor(Math.random() * 50);
            gameState.totalCash = (gameState.totalCash || 0) + coins;
            gameState.cheatUsed = (gameState.cheatUsed || 0) + 1;
            return {
                success: true,
                message: 'Here you go!',
                sound: 'yay',
                coinsToSpawn: coins
            };
        }

        case '42': {
            if (gameState.cheat42) {
                return {
                    success: false,
                    message: 'This is an old one. Everyone knows that...',
                    sound: 'trombone'
                };
            }
            gameState.cheat42 = true;
            gameState.cheatUsed = (gameState.cheatUsed || 0) + 1;
            gameState.totalCash = (gameState.totalCash || 0) + 42;
            return {
                success: true,
                message: "That's it! The Answer to the Ultimate Question of Life, the Universe, and Everything!\nYou are so smart...",
                sound: 'ovation'
            };
        }

        case 'explosive touch':
        case 'explosive':
        case 'explosive_touch': {
            gameState.explosiveTouch = true;
            gameState.cheatUsed = (gameState.cheatUsed || 0) + 1;
            return {
                success: true,
                message: 'Everyone now fears your mighty touch',
                sound: 'explosion'
            };
        }

        case 'autoshield': {
            gameState.autoshield = true;
            gameState.cheatUsed = (gameState.cheatUsed || 0) + 1;
            return {
                success: true,
                message: 'AI just got slightly smarter',
                sound: 'shield_on'
            };
        }

        case ';':
        case 'error': {
            return {
                success: false,
                message: "Error caused by another error when processing your input 'error' from first error.",
                sound: 'click_fail'
            };
        }

        default: {
            const randomMsg = WITTY_CHEAT_RESPONSES[Math.floor(Math.random() * WITTY_CHEAT_RESPONSES.length)];
            return {
                success: false,
                message: randomMsg,
                sound: 'click_fail'
            };
        }
    }
}
