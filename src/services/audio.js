// Samlet lyd- og musikkmotor bygget med Web Audio API.
// Designet for å låte varmt, mykt og flytende (uten skarpe «pipetoner»):
// - 'adventure': myk, Zelda-inspirert eventyrmusikk med varm fløyte, harpe,
//                sustained strykerakkorder og et lett ekko (romklang)
// - 'action':    flytende, dramatisk actionmusikk med dyp bass, pauke og hornklang
// - Enkle, varme lydeffekter for samling, hopp, dukk, skattekister og oppgradering

const NOTE_HZ = {
  D2: 73.42,
  F2: 87.31,
  G2: 98.0,
  A2: 110.0,
  Bb2: 116.54,
  B2: 123.47,
  C3: 130.81,
  Cs3: 138.59,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  Fs3: 185.0,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  B3: 246.94,
  C4: 261.63,
  Cs4: 277.18,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  Fs4: 369.99,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  B4: 493.88,
  C5: 523.25,
  Cs5: 554.37,
  D5: 587.33,
};

// Eventyrmusikk: 4 rolige takter (hver takt = 8 pulsslag)
const ADVENTURE_CHORDS = [
  ['D3', 'Fs3', 'A3'], // D-dur
  ['B2', 'D3', 'Fs3'], // H-moll
  ['G2', 'B2', 'D3'],  // G-dur
  ['A2', 'Cs3', 'E3'], // A-dur
  ['D3', 'Fs3', 'A3'], // D-dur
  ['G2', 'B2', 'D3'],  // G-dur
  ['A2', 'E3', 'A3'],  // A-sus / åpen
  ['D3', 'A3', 'D4'],  // Hjem til D
];

// Lange, overlappende fløytetoner [takt-indeks, beat-offset, note, lengde i beats]
const ADVENTURE_PHRASES = [
  [0, 0, 'D4', 2.4], [0, 2, 'A4', 2.6], [0, 5, 'Fs4', 1.4], [0, 6.5, 'G4', 1.8],
  [1, 0, 'A4', 2.4], [1, 2.5, 'B4', 2.2], [1, 5, 'A4', 1.5], [1, 6.5, 'Fs4', 2.0],
  [2, 0, 'G4', 2.4], [2, 2.5, 'B4', 2.4], [2, 5, 'D5', 1.8], [2, 6.8, 'B4', 1.5],
  [3, 0, 'A4', 3.0], [3, 3.5, 'G4', 1.5], [3, 5, 'Fs4', 1.5], [3, 6.5, 'E4', 2.0],
  [4, 0, 'D4', 2.2], [4, 2.2, 'Fs4', 1.8], [4, 4, 'A4', 2.2], [4, 6.2, 'D5', 2.1],
  [5, 0, 'B4', 2.6], [5, 3, 'A4', 1.8], [5, 5, 'G4', 2.2], [5, 7, 'Fs4', 1.4],
  [6, 0, 'E4', 2.8], [6, 3, 'Fs4', 1.6], [6, 5, 'G4', 1.8], [6, 6.8, 'A4', 1.6],
  [7, 0, 'Fs4', 3.2], [7, 3.5, 'E4', 1.8], [7, 5.5, 'D4', 3.2],
];

// Glad, lys og solfylt eventyrmusikk i D-dur / G-dur til ekspedisjon og vannsklie!
const ACTION_CHORDS = [
  ['D3', 'Fs3', 'A3'], // D-dur
  ['G3', 'B3', 'D4'],  // G-dur
  ['A3', 'Cs4', 'E4'], // A-dur
  ['G3', 'B3', 'D4'],  // G-dur
];

const ACTION_MELODY = [
  'D4', 'Fs4', 'A4', 'D5', 'B4', 'A4', 'Fs4', 'A4',
  'G4', 'B4', 'D5', 'B4', 'A4', 'G4', 'Fs4', 'G4',
  'A4', 'Cs5', 'E4', 'A4', 'G4', 'Fs4', 'E4', 'Fs4',
  'G4', 'A4', 'B4', 'D5', 'A4', 'Fs4', 'D4', 'Fs4',
];

export function createAudioEngine() {
  let ctx = null;
  let musicBus = null;
  let musicGain = null;
  let sfxGain = null;
  let stepTimer = null;
  let stepIndex = 0;

  let currentMode = 'adventure';
  let desiredMode = 'adventure';
  let unlocked = false;

  let settings = {
    musicEnabled: true,
    sfxEnabled: true,
    volume: 0.45,
  };

  function ensureContext() {
    if (ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    ctx = new AudioCtx();
    musicGain = ctx.createGain();
    sfxGain = ctx.createGain();

    // Myk hovedbuss med lavt filter og varm romklang for et rolig, flytende lydbilde
    musicBus = ctx.createBiquadFilter();
    musicBus.type = 'lowpass';
    musicBus.frequency.value = 920;
    musicBus.Q.value = 0.45;

    const delay = ctx.createDelay(0.7);
    delay.delayTime.value = 0.32;

    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 720;

    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.36;

    const delayMix = ctx.createGain();
    delayMix.gain.value = 0.36;

    musicBus.connect(musicGain);
    musicBus.connect(delay);
    delay.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delay);
    delayFilter.connect(delayMix);
    delayMix.connect(musicGain);

    musicGain.connect(ctx.destination);
    sfxGain.connect(ctx.destination);

    applyVolumes();
    return true;
  }

  function applyVolumes() {
    if (!ctx || !musicGain || !sfxGain) return;
    const now = ctx.currentTime;
    const vol = Math.max(0, Math.min(1, settings.volume));
    musicGain.gain.setTargetAtTime(settings.musicEnabled ? vol * 0.68 : 0, now, 0.08);
    sfxGain.gain.setTargetAtTime(settings.sfxEnabled ? vol * 0.55 : 0, now, 0.04);
  }

  // Myk tone med valgfri vibrato og varmt filter
  function playWarmTone({
    freq,
    startOffset = 0,
    duration = 0.6,
    type = 'triangle',
    volume = 0.14,
    attack = 0.08,
    release = 0.28,
    filterHz = 1200,
    vibrato = false,
    target = musicBus,
  }) {
    if (!ctx || !freq || !target) return;
    const now = ctx.currentTime + startOffset;
    const end = now + duration + release;

    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    if (vibrato) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 4.6;
      lfoGain.gain.value = 2.6;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(now);
      lfo.stop(end + 0.05);
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterHz, now);
    filter.Q.value = 0.5;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(volume, now + attack);
    env.gain.setValueAtTime(volume * 0.85, now + Math.max(attack + 0.01, duration));
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    osc.connect(filter);
    filter.connect(env);
    env.connect(target);

    osc.start(now);
    osc.stop(end + 0.04);
  }

  // Varm, lang bakgrunnsakkord som binder musikken sammen
  function playPadChord(noteNames, durationSeconds, volume = 0.065, filterHz = 620) {
    for (const name of noteNames) {
      const freq = NOTE_HZ[name];
      if (!freq) continue;
      playWarmTone({
        freq,
        duration: durationSeconds,
        type: 'triangle',
        volume,
        attack: 0.42,
        release: 0.75,
        filterHz,
      });
    }
  }

  // Myk lav trommepuls (pauke)
  function playSoftDrum(startFreq = 115, endFreq = 52, duration = 0.16, volume = 0.16) {
    if (!ctx || !musicBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(volume, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    env.connect(musicBus);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  function playNoiseBurst(duration, volume, highpassHz = 900) {
    if (!ctx || !sfxGain) return;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(highpassHz, ctx.currentTime);
    filter.Q.value = 0.8;

    const env = ctx.createGain();
    env.gain.setValueAtTime(volume, ctx.currentTime);
    env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(sfxGain);
    src.start();
  }

  function playMusicStep() {
    if (!ctx || !unlocked || !settings.musicEnabled || ctx.state !== 'running') return;

    if (currentMode === 'adventure') {
      const beatSec = 0.44;
      const bar = Math.floor(stepIndex / 8) % ADVENTURE_CHORDS.length;
      const beat = stepIndex % 8;

      // Varm, bred bakgrunnsakkord som bærer hele stemningen
      if (beat === 0) {
        for (const name of ADVENTURE_CHORDS[bar]) {
          const freq = NOTE_HZ[name];
          if (!freq) continue;
          playWarmTone({
            freq,
            duration: beatSec * 7.8,
            type: 'sine',
            volume: 0.068,
            attack: 0.65,
            release: 1.1,
            filterHz: 460,
          });
        }
      }

      // Svært myk, tilbaketrukket harpe i bakgrunnen
      const chord = ADVENTURE_CHORDS[bar];
      const harpNote = chord[beat % chord.length];
      playWarmTone({
        freq: NOTE_HZ[harpNote] * (beat >= 4 ? 2 : 1),
        duration: beatSec * 1.5,
        type: 'sine',
        volume: 0.028,
        attack: 0.09,
        release: 0.85,
        filterHz: 560,
      });

      // Veldig myk og dempet fløytemelodi som glir stille inn i akkordene
      for (const [pBar, pBeat, noteName, lenBeats] of ADVENTURE_PHRASES) {
        if (pBar !== bar) continue;
        if (Math.floor(pBeat) === beat) {
          const offset = (pBeat - beat) * beatSec;
          const freq = NOTE_HZ[noteName];
          playWarmTone({
            freq,
            startOffset: offset,
            duration: lenBeats * beatSec * 0.92,
            type: 'sine',
            volume: 0.072,
            attack: 0.24,
            release: 0.62,
            filterHz: 780,
            vibrato: true,
          });
        }
      }
    } else if (currentMode === 'action') {
      const beatSec = 0.24;
      const bar = Math.floor(stepIndex / 8) % ACTION_CHORDS.length;
      const beat = stepIndex % 8;
      const chord = ACTION_CHORDS[bar];

      // Lys, glad og luftig dur-akkord i bakgrunnen
      if (beat === 0) {
        playPadChord(chord, beatSec * 7.8, 0.055, 860);
      }

      // Lett, spretten bass (myk trekant/sinus uten tung mørk dur)
      const bassName = chord[0];
      playWarmTone({
        freq: NOTE_HZ[bassName] * 0.5,
        duration: beatSec * 1.1,
        type: 'sine',
        volume: beat % 2 === 0 ? 0.1 : 0.055,
        attack: 0.03,
        release: 0.22,
        filterHz: 420,
      });

      if (beat === 0 || beat === 4) {
        playSoftDrum(135, 62, 0.14, 0.11);
      }

      // Glad og myk vandremelodi
      const melNote = ACTION_MELODY[(bar * 8 + beat) % ACTION_MELODY.length];
      playWarmTone({
        freq: NOTE_HZ[melNote],
        duration: beatSec * 1.35,
        type: 'sine',
        volume: 0.1,
        attack: 0.06,
        release: 0.34,
        filterHz: 1250,
        vibrato: true,
      });
    }

    stepIndex += 1;
  }

  function restartSequencer() {
    if (stepTimer) {
      clearInterval(stepTimer);
      stepTimer = null;
    }

    if (!unlocked || desiredMode === 'none') return;

    currentMode = desiredMode;
    stepIndex = 0;

    if (musicBus && ctx) {
      musicBus.frequency.setTargetAtTime(
        currentMode === 'action' ? 1650 : 920,
        ctx.currentTime,
        0.15
      );
    }

    const stepMs = currentMode === 'action' ? 240 : 440;
    playMusicStep();
    stepTimer = setInterval(playMusicStep, stepMs);
  }

  function unlock() {
    if (!ensureContext()) return;
    unlocked = true;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!stepTimer && desiredMode !== 'none') {
      restartSequencer();
    }
  }

  function setMusicMode(mode) {
    if (desiredMode === mode && stepTimer) return;
    desiredMode = mode;
    if (unlocked) {
      restartSequencer();
    }
  }

  function setSettings(nextSettings) {
    settings = {
      ...settings,
      ...nextSettings,
    };
    applyVolumes();
  }

  function getSettings() {
    return { ...settings };
  }

  // Myke, behagelige lydeffekter
  function playSfx(name) {
    if (!unlocked || !settings.sfxEnabled || !ensureContext() || ctx.state !== 'running') {
      return;
    }

    if (name === 'collect') {
      playWarmTone({ freq: 523.25, duration: 0.08, type: 'sine', volume: 0.16, attack: 0.01, release: 0.16, target: sfxGain });
      playWarmTone({ freq: 659.25, startOffset: 0.05, duration: 0.1, type: 'sine', volume: 0.15, attack: 0.01, release: 0.22, target: sfxGain });
    } else if (name === 'coin') {
      playWarmTone({ freq: 659.25, duration: 0.07, type: 'sine', volume: 0.14, attack: 0.01, release: 0.16, target: sfxGain });
      playWarmTone({ freq: 987.77, startOffset: 0.06, duration: 0.12, type: 'sine', volume: 0.14, attack: 0.01, release: 0.28, target: sfxGain });
    } else if (name === 'jump') {
      playWarmTone({ freq: 293.66, duration: 0.08, type: 'sine', volume: 0.12, attack: 0.015, release: 0.16, target: sfxGain });
      playWarmTone({ freq: 440.0, startOffset: 0.04, duration: 0.1, type: 'triangle', volume: 0.1, attack: 0.015, release: 0.18, filterHz: 950, target: sfxGain });
    } else if (name === 'duck') {
      playWarmTone({ freq: 261.63, duration: 0.08, type: 'triangle', volume: 0.12, attack: 0.015, release: 0.16, filterHz: 700, target: sfxGain });
      playWarmTone({ freq: 185.0, startOffset: 0.04, duration: 0.1, type: 'sine', volume: 0.11, attack: 0.015, release: 0.18, target: sfxGain });
    } else if (name === 'splash') {
      playNoiseBurst(0.24, 0.18, 720);
    } else if (name === 'upgrade') {
      playWarmTone({ freq: 392.0, duration: 0.16, type: 'triangle', volume: 0.16, attack: 0.02, release: 0.35, filterHz: 1100, target: sfxGain });
      playWarmTone({ freq: 493.88, startOffset: 0.1, duration: 0.16, type: 'triangle', volume: 0.16, attack: 0.02, release: 0.35, filterHz: 1100, target: sfxGain });
      playWarmTone({ freq: 587.33, startOffset: 0.2, duration: 0.18, type: 'triangle', volume: 0.16, attack: 0.02, release: 0.4, filterHz: 1200, target: sfxGain });
      playWarmTone({ freq: 783.99, startOffset: 0.3, duration: 0.3, type: 'sine', volume: 0.18, attack: 0.03, release: 0.55, vibrato: true, target: sfxGain });
    } else if (name === 'chest') {
      playWarmTone({ freq: 440.0, duration: 0.12, type: 'triangle', volume: 0.15, attack: 0.02, release: 0.3, filterHz: 1100, target: sfxGain });
      playWarmTone({ freq: 554.37, startOffset: 0.08, duration: 0.12, type: 'triangle', volume: 0.15, attack: 0.02, release: 0.3, filterHz: 1100, target: sfxGain });
      playWarmTone({ freq: 659.25, startOffset: 0.16, duration: 0.14, type: 'triangle', volume: 0.15, attack: 0.02, release: 0.36, filterHz: 1200, target: sfxGain });
      playWarmTone({ freq: 880.0, startOffset: 0.24, duration: 0.28, type: 'sine', volume: 0.17, attack: 0.03, release: 0.5, vibrato: true, target: sfxGain });
    } else if (name === 'click') {
      playWarmTone({ freq: 392.0, duration: 0.04, type: 'sine', volume: 0.08, attack: 0.008, release: 0.09, target: sfxGain });
    }
  }

  return {
    unlock,
    setMusicMode,
    setSettings,
    getSettings,
    playSfx,
  };
}
