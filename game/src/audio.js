// Synthesised sound effects with the Web Audio API: no asset files, no network.
// Thud (filtered noise burst), snap (short crack), pop (placement blip), win (chime).
export function createAudio() {
  let ctx = null;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function noiseBurst(duration, filterFreq, gainValue) {
    const ac = ensure();
    if (!ac) return;
    const len = Math.max(1, Math.floor(ac.sampleRate * duration));
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = filterFreq;
    const gain = ac.createGain();
    gain.gain.value = gainValue;
    src.connect(filter); filter.connect(gain); gain.connect(ac.destination);
    src.start();
  }
  function tone(freq, duration, gainValue, type = 'sine', when = 0) {
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    osc.type = type; osc.frequency.value = freq;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(gainValue, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain); gain.connect(ac.destination);
    osc.start(t0); osc.stop(t0 + duration + 0.05);
  }
  return {
    unlock() { ensure(); },
    thud() { noiseBurst(0.12, 320, 0.25); },
    snap() { noiseBurst(0.06, 2400, 0.2); tone(180, 0.05, 0.12, 'square'); },
    pop() { tone(520, 0.07, 0.12, 'triangle'); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 0.14, 'sine', i * 0.09)); },
  };
}
