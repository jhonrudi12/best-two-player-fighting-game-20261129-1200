// Tiny WebAudio synth for fight sounds: no audio files, no network. Every sound
// is an oscillator and/or filtered noise burst built on the fly. The context is
// created on the first user gesture; everything is guarded so a browser without
// audio still plays fine.
export function createSound() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') void ctx.resume();
      return ctx;
    }
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    const ac = ensure();
    if (!ac || muted) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ac.currentTime + dur);
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(gain).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur + 0.02);
    } catch {
      // Audio is decoration: never break the game for it.
    }
  }

  function noise(dur, vol, filterFreq) {
    const ac = ensure();
    if (!ac || muted) return;
    try {
      const len = Math.max(1, Math.floor(ac.sampleRate * dur));
      const buffer = ac.createBuffer(1, len, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ac.createBufferSource();
      src.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const gain = ac.createGain();
      gain.gain.setValueAtTime(vol, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      src.connect(filter).connect(gain).connect(ac.destination);
      src.start();
    } catch {
      // Audio is decoration: never break the game for it.
    }
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    isMuted() { return muted; },
    jab() { noise(0.07, 0.25, 1800); tone(180, 0.07, 'square', 0.12, 90); },
    heavy() { noise(0.14, 0.4, 900); tone(120, 0.16, 'square', 0.22, 45); },
    kick() { noise(0.1, 0.32, 1200); tone(150, 0.1, 'triangle', 0.18, 70); },
    block() { tone(420, 0.06, 'square', 0.1, 380); noise(0.05, 0.12, 3200); },
    jump() { tone(220, 0.16, 'sine', 0.1, 520); },
    special() { tone(300, 0.3, 'sawtooth', 0.14, 900); noise(0.2, 0.16, 2400); },
    ko() { noise(0.5, 0.5, 500); tone(90, 0.5, 'sine', 0.4, 30); tone(55, 0.6, 'triangle', 0.3, 28); },
    round() { tone(520, 0.35, 'triangle', 0.22, 520); tone(780, 0.4, 'triangle', 0.16, 780); },
    click() { tone(660, 0.05, 'square', 0.08, 660); },
  };
}
