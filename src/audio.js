// Lightweight procedural Web Audio ambience + subtle scene cues (zero external files)
export function createAmbience() {
  let ctx = null;
  let master = null;
  let windGain = null;
  let metroGain = null;
  let muted = false;
  let started = false;
  let lastScene = "";

  function ensure() {
    if (started) return Boolean(ctx);
    started = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.14;
      master.connect(ctx.destination);

      // Soft filtered pink-ish noise for winter night breeze
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = (b0 + b1 + b2) * 0.18;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      noise.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 340;
      windGain = ctx.createGain();
      windGain.gain.value = 0.35;
      noise.connect(filter);
      filter.connect(windGain);
      windGain.connect(master);
      noise.start();

      // Subtle low warm hum for Kanpur Metro station
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = 92;
      metroGain = ctx.createGain();
      metroGain.gain.value = 0;
      osc.connect(metroGain);
      metroGain.connect(master);
      osc.start();

      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function chime(freq = 587.33, dur = 0.55) {
    if (!ctx || muted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + dur * 0.4);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {}
  }

  return {
    start() {
      if (ensure() && ctx && ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
    },
    setMuted(m) {
      muted = Boolean(m);
      if (ctx && master) {
        master.gain.setTargetAtTime(muted ? 0 : 0.14, ctx.currentTime, 0.08);
      }
    },
    setScene(scene) {
      if (scene === lastScene) return;
      const prev = lastScene;
      lastScene = scene;
      if (!ctx) return;
      const now = ctx.currentTime;
      if (windGain) {
        const w = scene === "walk" || scene === "gate" ? 0.38 : scene === "metro" ? 0.22 : 0.08;
        windGain.gain.setTargetAtTime(w, now, 0.35);
      }
      if (metroGain) {
        metroGain.gain.setTargetAtTime(scene === "metro" ? 0.12 : 0, now, 0.35);
      }
      if (scene === "passing" && prev !== "passing") chime(523.25, 0.65);
      if (scene === "lift" && prev !== "lift") chime(659.25, 0.7);
    },
  };
}
