// audio.js — the sound, made up on the spot.
// One job: every sound the game makes, synthesised with WebAudio. No audio
// files, no network: an engine that follows the speed, tyres when you drift,
// beeps for the lights, a chime for a lap and a little fanfare at the end.

/** A tiny synth engine. Call ensure() from a user gesture, then drive it. */
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let skidSrc = null;
  let skidGain = null;
  let noiseBuffer = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') void ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineOsc.frequency.value = 60;
    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 900;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    skidSrc = ctx.createBufferSource();
    skidSrc.buffer = noise;
    skidSrc.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 800;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    skidSrc.connect(band).connect(skidGain).connect(ctx.destination);
    skidSrc.start();
    // A shared white-noise buffer for the crowd cheer and the boost whoosh.
    const cheerNoise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const cdata = cheerNoise.getChannelData(0);
    for (let i = 0; i < cdata.length; i++) cdata[i] = Math.random() * 2 - 1;
    noiseBuffer = cheerNoise;
    return true;
  }

  /** A burst of shaped noise: `dur` seconds, bandpass sweeping
   * `freqStart` -> `freqEnd`, peaking at `vol`. */
  function noiseBurst(dur, freqStart, freqEnd, vol) {
    if (!ctx || muted || !noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 0.8;
    band.frequency.setValueAtTime(freqStart, ctx.currentTime);
    band.frequency.exponentialRampToValueAtTime(freqEnd, ctx.currentTime + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + dur * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(band).connect(gain).connect(ctx.destination);
    src.start(ctx.currentTime);
    src.stop(ctx.currentTime + dur + 0.05);
  }

  function tone(freq, at, dur, type = 'sine', vol = 0.16) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, ctx.currentTime + at);
    gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(ctx.currentTime + at);
    osc.stop(ctx.currentTime + at + dur + 0.05);
  }

  return {
    ensure,
    get muted() {
      return muted;
    },
    setMuted(m) {
      muted = m;
      if (engineGain) engineGain.gain.value = 0;
      if (skidGain) skidGain.gain.value = 0;
    },

    /** Engine note follows the speed; the throttle opens it up. */
    engine(speedRatio, throttle, racing) {
      if (!ctx || muted) return;
      const target = racing ? 0.045 + speedRatio * 0.05 + (throttle ? 0.02 : 0) : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(58 + speedRatio * 165 + (throttle ? 22 : 0), ctx.currentTime, 0.06);
      engineFilter.frequency.setTargetAtTime(500 + speedRatio * 1600, ctx.currentTime, 0.1);
    },

    /** Tyre scrub while drifting or scraping. */
    skid(on) {
      if (!ctx || muted) return;
      skidGain.gain.setTargetAtTime(on ? 0.06 : 0, ctx.currentTime, 0.05);
    },

    /** Countdown beep: low for 3-2-1, high for GO. */
    beep(go = false) {
      tone(go ? 1320 : 880, 0, go ? 0.5 : 0.22, 'square', 0.12);
    },

    /** A lap is done. */
    chime() {
      tone(660, 0, 0.18);
      tone(990, 0.12, 0.3);
    },

    /** Boost pad: a quick rising zap, plus a whoosh of air. */
    boost() {
      tone(440, 0, 0.1, 'sawtooth', 0.1);
      tone(880, 0.07, 0.14, 'sawtooth', 0.1);
      tone(1760, 0.14, 0.18, 'sawtooth', 0.08);
    },

    /** The whoosh under a boost pad. */
    whoosh() {
      noiseBurst(0.4, 500, 2600, 0.14);
    },

    /** The crowd swells when a lap is done. */
    cheer() {
      noiseBurst(1.8, 900, 1400, 0.12);
    },

    /** An overtake: a whoosh under a quick rising two-tone. */
    overtake() {
      noiseBurst(0.35, 700, 2800, 0.12);
      tone(660, 0, 0.1, 'triangle', 0.14);
      tone(990, 0.08, 0.16, 'triangle', 0.14);
    },

    /** The final lap: a big crowd roar as the banner goes up. */
    roar() {
      noiseBurst(2.5, 700, 1700, 0.18);
      tone(196, 0, 1.2, 'sine', 0.1);
      tone(294, 0.1, 1.0, 'sine', 0.08);
    },

    /** The finish: a short rising arpeggio. */
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.34, 'triangle', 0.18));
    },
  };
}
