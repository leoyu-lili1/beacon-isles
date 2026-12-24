// Synthesised sound: every effect is a WebAudio oscillator or filtered
// noise, so the game ships no audio files and makes no network request.
// Audio starts only after the player's first gesture, as browsers require.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let ambientStarted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return false;
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, duration, type, gainValue, when = 0, slideTo = null) {
    if (!context || muted) return;
    const start = context.currentTime + when;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, start);
    if (slideTo !== null) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(gainValue, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  }

  function noiseBurst(duration, gainValue, filterFreq) {
    if (!context || muted) return;
    const start = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = context.createGain();
    gain.gain.value = gainValue;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  return {
    /** Call from any user gesture so the context is allowed to start. */
    unlock() {
      if (ensure()) this.startAmbient();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
    click() {
      tone(660, 0.07, 'triangle', 0.12);
    },
    pickup() {
      tone(880, 0.12, 'sine', 0.16);
      tone(1320, 0.16, 'sine', 0.12, 0.07);
    },
    stone() {
      tone(392, 0.25, 'triangle', 0.16);
      tone(587, 0.3, 'triangle', 0.12, 0.08);
    },
    stoneWrong() {
      tone(220, 0.25, 'sawtooth', 0.07, 0, 160);
    },
    splash() {
      noiseBurst(0.35, 0.18, 900);
    },
    beaconLit() {
      // A warm major chime: C, E, G, then a high C that hangs in the air.
      tone(523.25, 0.5, 'sine', 0.18);
      tone(659.25, 0.5, 'sine', 0.16, 0.1);
      tone(783.99, 0.6, 'sine', 0.16, 0.2);
      tone(1046.5, 1.1, 'sine', 0.14, 0.3);
    },
    fanfare() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
      notes.forEach((freq, i) => tone(freq, 0.45, 'triangle', 0.15, i * 0.14));
    },
    /** A quiet two-note pad with slow swell, like wind over the water. */
    startAmbient() {
      if (!context || ambientStarted) return;
      ambientStarted = true;
      const padGain = context.createGain();
      padGain.gain.value = 0.035;
      padGain.connect(master);
      const lfo = context.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoGain = context.createGain();
      lfoGain.gain.value = 0.02;
      lfo.connect(lfoGain);
      lfoGain.connect(padGain.gain);
      lfo.start();
      for (const freq of [110, 164.81, 220]) {
        const oscillator = context.createOscillator();
        oscillator.type = 'sine';
        oscillator.frequency.value = freq;
        oscillator.connect(padGain);
        oscillator.start();
      }
    },
  };
}
