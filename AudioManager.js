// AudioManager.js
// Lightweight, documented wrapper for Tone.js to provide a procedural
// ambient synth layer and optional looping background track.
// Intended for use in browsers with a module <script type="module">.

import * as Tone from 'https://cdn.jsdelivr.net/npm/tone@14.8.49/build/Tone.mjs';

const DEFAULT_SCALE = ['C4', 'E4', 'G4', 'B4', 'C5', 'E5'];
const DEFAULT_BPM = 72;

/**
 * AudioManager
 * Controls a simple procedural synth (AMSynth) and an optional background audio loop.
 * Usage: create an instance, call start() after a user gesture (Tone requires user interaction).
 */
export class AudioManager {
    /**
     * Create the manager.
     * @param {Object} [options]
     * @param {string[]} [options.scale]
     * @param {number} [options.bpm]
     * @param {string} [options.backgroundUrl]
     */
    constructor(options = {}) {
        this.scale = options.scale || DEFAULT_SCALE.slice();
        this.bpm = options.bpm || DEFAULT_BPM;
        this.backgroundUrl = options.backgroundUrl || './assets/audio/ambient.mp3';

        this._started = false;
        this._synth = null;
        this._bgPlayer = null;
        this._repeatId = null;
    }

    // Initialize Tone and create nodes. This is idempotent.
    async init() {
        if (this._started) return;
        await Tone.start(); // must be called after a user gesture in most browsers
        this._setupSynth();
        await this._setupBackgroundTrack();
        this._started = true;
    }

    _setupSynth() {
        if (this._synth) return;

        this._synth = new Tone.AMSynth({
            harmonicity: 1.5,
            detune: -120,
            modulationIndex: 2,
            oscillator: { type: 'sine' },
            envelope: { attack: 1.2, decay: 0.2, sustain: 0.8, release: 1.2 }
        }).toDestination();

        Tone.Transport.bpm.value = this.bpm;

        // Schedule a repeating event and keep its id so we can cancel it on stop.
        this._repeatId = Tone.Transport.scheduleRepeat((time) => {
            if (!this._synth) return;
            const note = this.scale[Math.floor(Math.random() * this.scale.length)];
            this._synth.triggerAttackRelease(note, '4n', time);
        }, '2n');
    }

    // Try to load background track if it exists; otherwise keep quiet.
    async _setupBackgroundTrack() {
        try {
            // Quick check whether the file exists without downloading the whole file
            const head = await fetch(this.backgroundUrl, { method: 'HEAD' });
            if (!head.ok) return;
            this._bgPlayer = new Tone.Player({
                url: this.backgroundUrl,
                autostart: false,
                loop: true,
                volume: -18
            }).toDestination();
        } catch (err) {
            // No background file or cross-origin issue — not fatal
            // Keep behavior silent for consumers, but log dev info.
            // console.debug('AudioManager: background track unavailable', err);
        }
    }

    /**
     * Start audio playback. Must be called after a user gesture in many browsers.
     */
    async start() {
        await this.init();
        if (Tone.Transport.state !== 'started') {
            Tone.Transport.start();
        }
        if (this._bgPlayer && this._bgPlayer.state !== 'started') {
            this._bgPlayer.start();
        }
    }

    /**
     * Stop playback but keep nodes in memory so start() can resume quickly.
     */
    stop() {
        if (Tone.Transport.state === 'started') {
            Tone.Transport.stop();
        }
        if (this._bgPlayer && this._bgPlayer.state === 'started') {
            this._bgPlayer.stop();
        }
    }

    /**
     * Dispose all audio nodes and cancel scheduled events. Call when tearing down.
     */
    dispose() {
        if (this._repeatId != null) {
            try {
                Tone.Transport.clear(this._repeatId);
            } catch (e) { }
            this._repeatId = null;
        }
        if (this._synth) {
            this._synth.dispose();
            this._synth = null;
        }
        if (this._bgPlayer) {
            try {
                this._bgPlayer.stop();
            } catch (e) { }
            this._bgPlayer.dispose();
            this._bgPlayer = null;
        }
        this._started = false;
    }

    // Configuration helpers
    setScale(scale) {
        if (!Array.isArray(scale)) throw new TypeError('scale must be an array of note names');
        this.scale = scale.slice();
    }

    setBpm(bpm) {
        this.bpm = Number(bpm) || DEFAULT_BPM;
        Tone.Transport.bpm.value = this.bpm;
    }

    setBackgroundVolume(db) {
        if (this._bgPlayer) this._bgPlayer.volume.value = db;
    }
}
diff--git a / AudioManager.js b / AudioManager.js
new file mode 100644
index 0000000000000000000000000000000000000000..214f6497353a0e8eedea95436b09cdaa14374a0c
--- /dev/null
+++ b / AudioManager.js
@@ -0, 0 + 1, 83 @@
+// AudioManager.js
    +// Handles the layered procedural music and optional ambient soundtrack.
    +
    +import * as Tone from 'https://cdn.jsdelivr.net/npm/tone@14.8.49/build/Tone.mjs';
+
    +export class AudioManager {
+  constructor() {
    +    this.started = false;
    +    this.players =[];
    +    this.scale =['C4', 'E4', 'G4', 'B4', 'C5', 'E5'];
    +    this.synth = null;
    +    this.loopId = null;
    +    this.backgroundPlayer = null;
    +  }
+
    +  async init() {
    +    if (this.started) return;
    +    await Tone.start();
    +    this.setupSynth();
    // AudioManager.js
    // Lightweight, documented wrapper for Tone.js to provide a procedural
    // ambient synth layer and optional looping background track.
    // Intended for use in browsers with a module <script type="module">.

    import * as Tone from 'https://cdn.jsdelivr.net/npm/tone@14.8.49/build/Tone.mjs';

    const DEFAULT_SCALE = ['C4', 'E4', 'G4', 'B4', 'C5', 'E5'];
    const DEFAULT_BPM = 72;

    /**
     * AudioManager
     * Controls a simple procedural synth (AMSynth) and an optional background audio loop.
     * Usage: create an instance, call start() after a user gesture (Tone requires user interaction).
     */
    export class AudioManager {
        /**
         * Create the manager.
         * @param {Object} [options]
         * @param {string[]} [options.scale]
         * @param {number} [options.bpm]
         * @param {string} [options.backgroundUrl]
         */
        constructor(options = {}) {
            this.scale = options.scale || DEFAULT_SCALE.slice();
            this.bpm = options.bpm || DEFAULT_BPM;
            this.backgroundUrl = options.backgroundUrl || './assets/audio/ambient.mp3';

            this._started = false;
            this._synth = null;
            this._bgPlayer = null;
            this._repeatId = null;
        }

        // Initialize Tone and create nodes. This is idempotent.
        async init() {
            if (this._started) return;
            await Tone.start(); // must be called after a user gesture in most browsers
            this._setupSynth();
            await this._setupBackgroundTrack();
            this._started = true;
        }

        _setupSynth() {
            if (this._synth) return;

            this._synth = new Tone.AMSynth({
                harmonicity: 1.5,
                detune: -120,
                modulationIndex: 2,
                oscillator: { type: 'sine' },
                envelope: { attack: 1.2, decay: 0.2, sustain: 0.8, release: 1.2 }
            }).toDestination();

            Tone.Transport.bpm.value = this.bpm;

            // Schedule a repeating event and keep its id so we can cancel it on stop.
            this._repeatId = Tone.Transport.scheduleRepeat((time) => {
                if (!this._synth) return;
                const note = this.scale[Math.floor(Math.random() * this.scale.length)];
                this._synth.triggerAttackRelease(note, '4n', time);
            }, '2n');
        }

        // Try to load background track if it exists; otherwise keep quiet.
        async _setupBackgroundTrack() {
            try {
                // Quick check whether the file exists without downloading the whole file
                const head = await fetch(this.backgroundUrl, { method: 'HEAD' });
                if (!head.ok) return;
                this._bgPlayer = new Tone.Player({
                    url: this.backgroundUrl,
                    autostart: false,
                    loop: true,
                    volume: -18
                }).toDestination();
            } catch (err) {
                // No background file or cross-origin issue — not fatal
                // Keep behavior silent for consumers, but log dev info.
                // console.debug('AudioManager: background track unavailable', err);
            }
        }

        /**
         * Start audio playback. Must be called after a user gesture in many browsers.
         */
        async start() {
            await this.init();
            if (Tone.Transport.state !== 'started') {
                Tone.Transport.start();
            }
            if (this._bgPlayer && this._bgPlayer.state !== 'started') {
                this._bgPlayer.start();
            }
        }

        /**
         * Stop playback but keep nodes in memory so start() can resume quickly.
         */
        stop() {
            if (Tone.Transport.state === 'started') {
                Tone.Transport.stop();
            }
            if (this._bgPlayer && this._bgPlayer.state === 'started') {
                this._bgPlayer.stop();
            }
        }

        /**
         * Dispose all audio nodes and cancel scheduled events. Call when tearing down.
         */
        dispose() {
            if (this._repeatId != null) {
                try {
                    Tone.Transport.clear(this._repeatId);
                } catch (e) { }
                this._repeatId = null;
            }
            if (this._synth) {
                this._synth.dispose();
                this._synth = null;
            }
            if (this._bgPlayer) {
                try {
                    this._bgPlayer.stop();
                } catch (e) { }
                this._bgPlayer.dispose();
                this._bgPlayer = null;
            }
            this._started = false;
        }

        // Configuration helpers
        setScale(scale) {
            if (!Array.isArray(scale)) throw new TypeError('scale must be an array of note names');
            this.scale = scale.slice();
        }

        setBpm(bpm) {
            this.bpm = Number(bpm) || DEFAULT_BPM;
            Tone.Transport.bpm.value = this.bpm;
        }

        setBackgroundVolume(db) {
            if (this._bgPlayer) this._bgPlayer.volume.value = db;
        }
    }
