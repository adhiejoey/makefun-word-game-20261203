// All sound is synthesized with the Web Audio API: no audio files, no network.
// Each effect is a tiny oscillator/noise recipe. The context is created lazily
// on the first user gesture (browsers block audio before that) and every call
// is a no-op until it exists, so screenshots and silent runs stay quiet.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  /** Call from any keydown / pointerdown so later sounds are allowed to play. */
  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') void c.resume();
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, when = 0, lowpass = 1200) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + when;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  return {
    unlock,
    setMuted(v) { muted = !!v; },
    isMuted() { return muted; },
    /** A letter lands in the crucible: a short warm pluck, higher for embers. */
    catchLetter(ember) {
      tone(ember ? 880 : 520, 0.09, 'triangle', 0.5);
      tone(ember ? 1320 : 780, 0.12, 'sine', 0.3, 0.02);
    },
    /** Slag clunks into the tray: dull and low. */
    slag() { tone(140, 0.12, 'square', 0.35, 0, 90); noise(0.08, 0.2, 0, 500); },
    /** A letter is dropped back out of the tray. */
    drop() { tone(320, 0.08, 'sine', 0.35, 0, 180); },
    /** A word is forged: a rising major arpeggio, longer the longer the chain. */
    forge(chain) {
      const base = [523.25, 659.25, 783.99, 1046.5];
      base.forEach((f, i) => tone(f, 0.22, 'triangle', 0.5, i * 0.07));
      if (chain >= 2) tone(1318.5, 0.35, 'sine', 0.35, 0.3);
      if (chain >= 3) [1568, 2093].forEach((f, i) => tone(f, 0.3, 'sine', 0.3, 0.36 + i * 0.06));
      noise(0.25, 0.12, 0, 4000);
    },
    /** A word melts: a sad descending buzz. */
    melt() {
      tone(220, 0.35, 'sawtooth', 0.3, 0, 110);
      tone(233, 0.35, 'sawtooth', 0.22, 0.05, 116);
      noise(0.3, 0.15, 0, 700);
    },
    /** A chain link clicks in: two bright ticks. */
    chainLink() { tone(988, 0.08, 'square', 0.25); tone(1319, 0.14, 'square', 0.25, 0.08); },
    /** Button click. */
    click() { tone(660, 0.05, 'square', 0.25); },
    /** Last-ten-seconds tick. */
    tick() { tone(990, 0.05, 'sine', 0.3); },
    /** Level up: the forge roars a little hotter. */
    levelUp() {
      [392, 523.25, 659.25].forEach((f, i) => tone(f, 0.18, 'triangle', 0.4, i * 0.06));
      noise(0.4, 0.15, 0.05, 900);
    },
    /** The round ends: a cooling chord. */
    gameOver() {
      [392, 329.63, 261.63, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.4, i * 0.16));
    },
  };
}
