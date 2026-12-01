// Tiny synthesized sound effects (WebAudio, no audio files): a chop thock,
// a pickup chime, a wolf's snarl, a hurt thud and a craft clink. Nothing
// plays until the first user gesture, so autoplay rules never bite.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function blip(freq, dur, type, gain, slide) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + dur);
    g.gain.setValueAtTime(gain || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    chop() { blip(180, 0.09, 'triangle', 0.16, 70); },
    gather() { blip(660, 0.12, 'sine', 0.12, 990); },
    hurt() { blip(120, 0.22, 'sawtooth', 0.14, 55); },
    wolfDown() { blip(320, 0.3, 'square', 0.1, 60); },
    craft() { blip(520, 0.08, 'sine', 0.12); setTimeout(() => blip(780, 0.1, 'sine', 0.1), 70); },
    eat() { blip(440, 0.1, 'sine', 0.1, 660); },
    day() { blip(392, 0.16, 'sine', 0.1); setTimeout(() => blip(523, 0.2, 'sine', 0.1), 140); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.25, 'sine', 0.12), i * 150)); },
  };
}
