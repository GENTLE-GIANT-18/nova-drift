// Tiny WebAudio synth: every sound is an oscillator blip, no audio files.
// Nothing plays until the player has pressed a key or clicked once.

export function createSound() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function blip(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const audio = ensure();
    if (!audio) return;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audio.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + dur);
    gain.gain.setValueAtTime(vol, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + dur);
  }

  return {
    shoot() { blip(880, 0.07, 'square', 0.05, 440); },
    kill() { blip(220, 0.16, 'sawtooth', 0.09, 60); },
    cell() { blip(660, 0.1, 'sine', 0.09, 1320); },
    hit() { blip(160, 0.3, 'sawtooth', 0.14, 40); },
    wave() { blip(523, 0.12, 'sine', 0.1); setTimeout(() => blip(784, 0.16, 'sine', 0.1), 110); },
    dash() { blip(300, 0.12, 'sine', 0.07, 900); },
    over() { blip(392, 0.25, 'triangle', 0.12, 196); setTimeout(() => blip(262, 0.4, 'triangle', 0.12, 131), 220); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get isMuted() { return muted; },
  };
}
