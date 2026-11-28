/**
 * Entry point callback for QRGames engine bootstrap loader.
 *
 * @returns {void}
 */
function gameEntryPoint() {
    console.debug('[LOADER] Starting HighwayHighSpeed');
    // !G.import('game.js')
}

if (!window.qrgames) {
    window.qrgames = { env: false };
}
window.qrgames.onload = gameEntryPoint;
