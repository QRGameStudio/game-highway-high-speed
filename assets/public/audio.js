// Actual Audio and Music Engine for HighwayHighSpeed GEG
// Plays authentic GameMaker audio clips from AUDIO_ASSETS with fallback support

/**
 * Tone note item in tone sequence.
 * @typedef {Array<Array<string> | number>} ToneNote
 */

/**
 * Tone sequence array.
 * @typedef {Array<[string[], number]>} ToneSequence
 */

class ActualAudioManager {
    constructor() {
        /** @type {Record<string, ToneSequence>} */
        this.cache = {}; // Tone definitions cache for compatibility
        /** @type {HTMLAudioElement | null} */
        this.currentMusic = null;
        /** @type {string | null} */
        this.currentMusicName = null;
        /** @type {Map<string, HTMLAudioElement>} */
        this.activeLoops = new Map();
        /** @type {Map<string, Set<HTMLAudioElement>>} */
        this.activeSounds = new Map();
        /** @type {number} */
        this.masterVolume = 1.0;
        /** @type {boolean} */
        this.muted = false;
    }

    /**
     * Determines whether sound identifier represents a music track.
     *
     * @param {string} name - Sound or track identifier.
     * @returns {boolean} True if identified as background music.
     */
    isMusicTrack(name) {
        if (!name) return false;
        const n = String(name).toLowerCase();
        return n.includes('theme') || n.includes('music') || n.includes('piano') || n.includes('victory') || n === 'clunky_piano' || n === 'time_warp_theme' || n === 'pirate_theme' || n === 'tutorial_victory' || n === 'game_over_theme' || n.includes('bonkers') || n.includes('1987') || n.includes('hypergate') || n.includes('battle');
    }

    /**
     * Plays sound effect or background music track.
     *
     * @param {string} name - Sound or track identifier.
     * @param {number} [repeatCount=0] - Repeat count (-1 for infinite loop, 0 for single playback).
     * @param {number} [volume=100] - Volume level (0 to 100).
     * @returns {Promise<boolean | HTMLAudioElement | null>} Playback status or audio element.
     */
    async play(name, repeatCount = 0, volume = 100) {
        if (!name) return null;
        if (typeof window === 'undefined') return null;

        const assets = (typeof AUDIO_ASSETS !== 'undefined') ? AUDIO_ASSETS : (typeof window !== 'undefined' ? window.AUDIO_ASSETS : null);
        const uri = assets ? (assets[name] || assets['snd_' + name] || assets['sound_' + name] || assets[name.replace(/^snd_|^sound_/, '')]) : null;

        if (!uri) {
            // Tone sequence fallback if defined in cache
            const cacheKey = this.cache[name] ? name : (this.cache[name.replace(/^snd_|^sound_/, '')] ? name.replace(/^snd_|^sound_/, '') : null);
            if (this.cache && cacheKey && typeof GTonesSequence !== 'undefined') {
                try {
                    const isSong = cacheKey.toLowerCase().startsWith('song') || this.isMusicTrack(cacheKey);
                    const seq = new GTonesSequence(this.cache[cacheKey], (typeof GSoundStatus !== 'undefined') ? (isSong ? GSoundStatus.music : GSoundStatus.fx) : 1);
                    seq.setVolume(volume);
                    await seq.play(repeatCount);
                    return true;
                } catch (_) {}
            }
            return null;
        }

        const isMusic = this.isMusicTrack(name);

        if (isMusic) {
            if (this.currentMusicName === name && this.currentMusic && !this.currentMusic.paused) {
                return true;
            }
            this.stopMusic();

            try {
                const audio = new Audio(uri);
                audio.loop = true;
                audio.volume = Math.max(0, Math.min(1, (volume / 100) * this.masterVolume));
                const p = audio.play();
                if (p && typeof p.catch === 'function') {
                    p.catch(() => {});
                }
                this.currentMusic = audio;
                this.currentMusicName = name;
                return true;
            } catch (err) {
                console.warn('[AUDIO] Failed to play music track:', name, err);
            }
        } else {
            if (repeatCount === -1 && this.activeLoops.has(name)) {
                const existing = this.activeLoops.get(name);
                if (existing && !existing.paused) {
                    return existing;
                }
            }
            try {
                const sfx = new Audio(uri);
                sfx.volume = Math.max(0, Math.min(1, (volume / 100) * this.masterVolume));
                if (repeatCount === -1) {
                    sfx.loop = true;
                    this.activeLoops.set(name, sfx);
                }
                if (!this.activeSounds.has(name)) {
                    this.activeSounds.set(name, new Set());
                }
                const soundSet = this.activeSounds.get(name);
                soundSet.add(sfx);
                sfx.addEventListener('ended', () => {
                    soundSet.delete(sfx);
                    if (soundSet.size === 0) {
                        this.activeSounds.delete(name);
                    }
                });
                const p = sfx.play();
                if (p && typeof p.catch === 'function') {
                    p.catch(() => {});
                }
                return sfx;
            } catch (err) {
                console.warn('[AUDIO] Failed to play sound effect:', name, err);
            }
        }
        return true;
    }

    /**
     * Stops audio playback for specified sound or active music.
     *
     * @param {string} [name] - Sound identifier or empty to stop all audio.
     * @returns {void}
     */
    stop(name) {
        if (!name) {
            this.stopAll();
            return;
        }
        if (this.currentMusicName === name && this.currentMusic) {
            try {
                this.currentMusic.pause();
                this.currentMusic.currentTime = 0;
            } catch (_) {}
            this.currentMusic = null;
            this.currentMusicName = null;
        }
        if (this.activeLoops.has(name)) {
            try {
                const s = this.activeLoops.get(name);
                s.pause();
                s.currentTime = 0;
            } catch (_) {}
            this.activeLoops.delete(name);
        }
        if (this.activeSounds && this.activeSounds.has(name)) {
            const set = this.activeSounds.get(name);
            for (const s of set) {
                try {
                    s.pause();
                    s.currentTime = 0;
                } catch (_) {}
            }
            this.activeSounds.delete(name);
        }
    }

    /**
     * Stops active background music.
     *
     * @returns {void}
     */
    stopMusic() {
        if (this.currentMusic) {
            try {
                this.currentMusic.pause();
                this.currentMusic.currentTime = 0;
            } catch (_) {}
            this.currentMusic = null;
            this.currentMusicName = null;
        }
    }

    /**
     * Stops all active sound effects, loops, and music tracks.
     *
     * @returns {void}
     */
    stopAll() {
        this.stopMusic();
        for (const s of this.activeLoops.values()) {
            try {
                s.pause();
                s.currentTime = 0;
            } catch (_) {}
        }
        this.activeLoops.clear();
        if (this.activeSounds) {
            for (const set of this.activeSounds.values()) {
                for (const s of set) {
                    try {
                        s.pause();
                        s.currentTime = 0;
                    } catch (_) {}
                }
            }
            this.activeSounds.clear();
        }
    }

    /**
     * Sets master audio playback volume.
     *
     * @param {number} vol - Volume scalar between 0.0 and 1.0.
     * @returns {void}
     */
    setVolume(vol) {
        this.masterVolume = Math.max(0, Math.min(1, vol));
        if (this.currentMusic) {
            this.currentMusic.volume = this.masterVolume;
        }
        for (const sfx of this.activeLoops.values()) {
            sfx.volume = this.masterVolume;
        }
        if (this.activeSounds) {
            for (const set of this.activeSounds.values()) {
                for (const sfx of set) {
                    sfx.volume = this.masterVolume;
                }
            }
        }
    }
}

/**
 * Initializes audio manager and registers tone fallback tables.
 *
 * @returns {void}
 */
function initMusic() {
    if (typeof ActualAudioManager !== 'undefined') {
        MUSIC = new ActualAudioManager();
        if (typeof window !== 'undefined') {
            window.MUSIC = MUSIC;
        }
        if (typeof globalThis !== 'undefined') {
            globalThis.MUSIC = MUSIC;
        }
    } else if (typeof MUSIC === 'undefined' || !MUSIC.cache) {
        return;
    }

    // Tone Sequence Fallbacks
    MUSIC.cache['engine_start'] = [[["C2"], 100], [["D2"], 100], [["E2"], 200]];
    MUSIC.cache['crash'] = [[["C1"], 150], [["F1"], 150], [["C1"], 200]];
    MUSIC.cache['explosion'] = [[["C1"], 80], [["C2"], 80], [["C1"], 120], [[], 300]];
    MUSIC.cache['horn'] = [[["F4", "A4"], 300]];
    MUSIC.cache['siren'] = [[["A4"], 200], [["E4"], 200], [["A4"], 200], [["E4"], 200]];
    MUSIC.cache['coin'] = [[["B5"], 60], [["E6"], 140]];
    MUSIC.cache['cash'] = [[["E5"], 60], [["B5"], 60], [["E6"], 140]];
    MUSIC.cache['gas'] = [[["G4"], 80], [["C5"], 120]];
    MUSIC.cache['shield_on'] = [[["C3"], 80], [["E3"], 80], [["G3"], 80], [["C4"], 150]];
    MUSIC.cache['shield_off'] = [[["C4"], 80], [["G3"], 80], [["E3"], 80], [["C3"], 150]];
    MUSIC.cache['shield_hum'] = [[["C2"], 100], [["D2"], 100]];
    MUSIC.cache['shield_powered'] = MUSIC.cache['shield_hum'];
    MUSIC.cache['cannon'] = [[["C1"], 120], [["G1"], 150]];
    MUSIC.cache['oil_slip'] = [[["E3"], 60], [["D#3"], 60], [["D3"], 60], [["C#3"], 80]];
    MUSIC.cache['sound_oil_pot_slip'] = MUSIC.cache['oil_slip'];
    MUSIC.cache['sound_oil_pot_pour'] = [[["F3"], 60], [["D3"], 60], [["B2"], 80], [["G2"], 100]];
    MUSIC.cache['oil_pour'] = MUSIC.cache['sound_oil_pot_pour'];
    MUSIC.cache['achievement'] = [[["C4"], 100], [["E4"], 100], [["G4"], 100], [["C5"], 250]];
    MUSIC.cache['hallelujah'] = [[["C4", "E4", "G4"], 180], [["D4", "F4", "A4"], 180], [["E4", "G4", "C5"], 350], [["C4", "G4", "C5", "E5"], 600]];
    MUSIC.cache['moneycar_crash'] = [[["C2", "G1"], 100], [["D#2", "A1"], 120], [["B5"], 60], [["E6"], 80], [["G6"], 150]];
    MUSIC.cache['scream'] = [[["A5"], 70], [["G5"], 70], [["F5"], 70], [["E5"], 80], [["D5"], 100], [["C5"], 150]];
    MUSIC.cache['scream_1'] = [[["A5"], 60], [["F5"], 70], [["D5"], 100], [["C5"], 140]];
    MUSIC.cache['scream_2'] = [[["B5"], 50], [["G5"], 70], [["E5"], 90], [["C#5"], 130]];
    MUSIC.cache['scream_3'] = [[["C6"], 70], [["A5"], 80], [["F#5"], 100], [["D#5"], 140]];
    MUSIC.cache['scream_4'] = [[["G5"], 60], [["E5"], 70], [["C5"], 110], [["A4"], 150]];
    MUSIC.cache['scream_5'] = [[["F5"], 70], [["D5"], 80], [["B4"], 100], [["G#4"], 140]];

    MUSIC.cache['bomb_beep'] = [[["A6"], 50]];
    MUSIC.cache['teleport'] = [[["E5"], 50], [["B5"], 50], [["E6"], 80], [["G#6"], 150]];
    MUSIC.cache['ovation'] = [[["C5"], 100], [["E5"], 100], [["G5"], 100], [["C6"], 250], [["G5", "C6", "E6"], 400]];
    MUSIC.cache['trombone'] = [[["D4"], 200], [["C#4"], 200], [["C4"], 200], [["B3"], 400]];
    MUSIC.cache['hmm_beer'] = [[["G3"], 120], [["C4"], 150], [["E4"], 240]];

    MUSIC.cache['pirate_shout'] = [[["D3", "G3"], 100], [["F3", "A3"], 150], [["D4"], 220]];
    MUSIC.cache['pir1'] = [[["D3"], 120], [["G3"], 180]];
    MUSIC.cache['pir2'] = [[["F3"], 100], [["C4"], 160]];
    MUSIC.cache['pir3'] = [[["A3"], 110], [["D4"], 190]];
    MUSIC.cache['pir4'] = [[["G3"], 90], [["Bb3"], 170]];
    MUSIC.cache['pir5'] = [[["E3"], 130], [["A3"], 160]];
    MUSIC.cache['pir6'] = [[["C3"], 110], [["G3"], 200]];
    MUSIC.cache['pir7'] = [[["B2"], 140], [["F#3"], 180]];
    MUSIC.cache['pir8'] = [[["D3"], 100], [["A3"], 140], [["D4"], 220]];

    MUSIC.cache['shield_hit1'] = [[["G4"], 60], [["C5"], 100]];
    MUSIC.cache['shield_hit2'] = [[["A4"], 60], [["D5"], 100]];
    MUSIC.cache['shield_hit3'] = [[["B4"], 60], [["E5"], 100]];

    MUSIC.cache['click_fail'] = [[["D#2"], 80], [["C2"], 140]];
    MUSIC.cache['mask'] = [[["D4"], 80], [["F#4"], 80], [["A4"], 100], [["D5"], 150]];
    MUSIC.cache['engine_takeoff'] = [[["C2"], 80], [["E2"], 80], [["G2"], 80], [["C3"], 80], [["E3"], 80], [["G3"], 80], [["C4"], 120], [["E4"], 140], [["G4"], 220]];
    MUSIC.cache['sound_drink'] = [[["G3"], 120], [["C4"], 150], [["E4"], 240]];
    MUSIC.cache['drink'] = MUSIC.cache['sound_drink'];
    MUSIC.cache['music_battle'] = [[["C3"], 150], [["G3"], 150], [["C4"], 250]];
    MUSIC.cache['music_bonkers'] = [[["C4"], 200], [["E4"], 200], [["G4"], 200]];
    MUSIC.cache['music_1987'] = MUSIC.cache['music_bonkers'];
    MUSIC.cache['theme_1987'] = MUSIC.cache['music_bonkers'];
    MUSIC.cache['music_insane'] = [[["C3"], 120], [["E3"], 120], [["G3"], 120]];
    MUSIC.cache['music_hypergate'] = MUSIC.cache['music_insane'];
    MUSIC.cache['theme_hypergate'] = MUSIC.cache['music_insane'];
    MUSIC.cache['sound_ice'] = [[["E6"], 70], [["B6"], 80], [["G#6"], 140]];
    MUSIC.cache['sound_ambulance'] = [[["B4"], 220], [["G#4"], 220], [["B4"], 220], [["G#4"], 220]];
    MUSIC.cache['yaay'] = [[["C5"], 80], [["E5"], 80], [["G5"], 120], [["C6"], 260]];
    MUSIC.cache['yay'] = MUSIC.cache['yaay'];

    // Music Themes Fallbacks
    MUSIC.cache['menu_theme'] = [
        [["C4"], 250], [["E4"], 250], [["G4"], 250], [["B4"], 250],
        [["A4"], 250], [["F4"], 250], [["D4"], 250], [["G4"], 250],
        [["E4"], 500], [["C4"], 500], [[], 250]
    ];

    MUSIC.cache['gameplay_theme'] = [
        [["E3"], 150], [["E3"], 150], [["G3"], 150], [["E3"], 150],
        [["A3"], 150], [["E3"], 150], [["B3"], 200], [["silence"], 50],
        [["D4"], 150], [["C4"], 150], [["B3"], 150], [["A3"], 150],
        [["G3"], 200], [["F#3"], 200], [["E3"], 300], [[], 200]
    ];

    MUSIC.cache['clunky_piano'] = [
        [["C4"], 120], [["E4"], 120], [["G4"], 120], [["A4"], 120],
        [["G4"], 120], [["E4"], 120], [["C4"], 120], [["D4"], 120],
        [["D#4"], 100], [["E4"], 140], [["C4"], 200], [["G3"], 200],
        [["A3"], 120], [["B3"], 120], [["C4"], 300], [[], 150]
    ];

    MUSIC.cache['garage_theme'] = [
        [["F4"], 180], [["A4"], 180], [["C5"], 180], [["E5"], 180],
        [["D5"], 250], [["Bb4"], 250], [["G4"], 250], [["C5"], 350],
        [["A4"], 200], [["F4"], 200], [["G4"], 200], [["C4"], 400], [[], 200]
    ];

    MUSIC.cache['trophies_theme'] = [
        [["D4"], 220], [["F4"], 220], [["A4"], 220], [["G4"], 220],
        [["Bb4"], 220], [["A4"], 220], [["F4"], 220], [["E4"], 350],
        [["D4"], 440], [["A3"], 220], [["D4"], 440], [[], 220]
    ];

    MUSIC.cache['tutorial_victory'] = [
        [["G4"], 150], [["C5"], 150], [["E5"], 150], [["G5"], 300],
        [["E5"], 150], [["G5"], 400], [["C6"], 600], [[], 300]
    ];

    MUSIC.cache['game_over_theme'] = [
        [["C4"], 500], [["B3"], 500], [["A3"], 500], [["G#3"], 750],
        [["A3"], 1000], [[], 500]
    ];
}

if (typeof window !== 'undefined') {
    window.initMusic = initMusic;
    window.ActualAudioManager = ActualAudioManager;
}
if (typeof globalThis !== 'undefined') {
    globalThis.initMusic = initMusic;
    globalThis.ActualAudioManager = ActualAudioManager;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { initMusic, ActualAudioManager };
}
