// Synthesized drum voices for Ghost Note.
// These are not recordings of any brand's kit. Each character bucket only
// retunes pitch, decay, brightness, and noise. See docs/play-along.md.

const buckets = {
  "vintage-maple-warm": { pitch: 0.92, decay: 1.18, bright: 0.72, noise: 0.55, cymbal: 0.9 },
  "vintage-jazz-bronze": { pitch: 1.04, decay: 1.28, bright: 0.88, noise: 0.5, cymbal: 1.2 },
  "vintage-brass-snare": { pitch: 1.1, decay: 0.86, bright: 1.25, noise: 0.95, cymbal: 0.92 },
  "vintage-german-beech": { pitch: 0.98, decay: 0.82, bright: 0.74, noise: 0.48, cymbal: 0.84 },
  "vintage-japanese-rock": { pitch: 1.06, decay: 0.74, bright: 1.08, noise: 0.7, cymbal: 0.96 },
  "modern-maple-pro": { pitch: 1, decay: 1, bright: 0.96, noise: 0.64, cymbal: 1 },
  "modern-hybrid": { pitch: 1.03, decay: 0.94, bright: 1.02, noise: 0.7, cymbal: 1 },
  "metal-shell-snare": { pitch: 1.18, decay: 0.66, bright: 1.4, noise: 1.05, cymbal: 0.8 },
  "exotic-hardwood": { pitch: 0.95, decay: 0.78, bright: 0.8, noise: 0.42, cymbal: 0.86 },
  "cymbals-bell-bronze": { pitch: 0.94, decay: 1.35, bright: 0.7, noise: 0.48, cymbal: 1.28 },
};

const listeners = new Set();
const active = new Map();
let ctx = null;
let kitBus = null;
let trackBus = null;
let metroBus = null;
let mix = null;
let recorderDest = null;
let track = null;
let metroTimer = null;
let lastHit = { key: "", at: 0 };

function bucketOf(kit) {
  return buckets[kit.soundProfile] || buckets["modern-maple-pro"];
}

export function onPulse(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit(play) {
  listeners.forEach((fn) => fn(play));
}

export function getContext() {
  return ctx;
}

export function ensure() {
  if (ctx) return ctx;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    const error = new Error("NO_WEB_AUDIO");
    error.code = "NO_WEB_AUDIO";
    throw error;
  }
  ctx = new AudioCtx();
  mix = ctx.createGain();
  mix.gain.value = 0.9;
  mix.connect(ctx.destination);
  try {
    recorderDest = ctx.createMediaStreamDestination();
    mix.connect(recorderDest);
  } catch {
    recorderDest = null;
  }
  kitBus = ctx.createGain();
  kitBus.gain.value = 0.85;
  kitBus.connect(mix);
  trackBus = ctx.createGain();
  trackBus.gain.value = 0.7;
  trackBus.connect(mix);
  metroBus = ctx.createGain();
  metroBus.gain.value = 0.35;
  metroBus.connect(mix);
  return ctx;
}

export async function resume() {
  const audio = ensure();
  if (audio.state !== "running") await audio.resume();
  return audio;
}

export function setKitVolume(value) {
  if (kitBus) kitBus.gain.value = value;
}

export function setTrackVolume(value) {
  if (trackBus) trackBus.gain.value = value;
}

export function setMetroVolume(value) {
  if (metroBus) metroBus.gain.value = value;
}

function noiseBuffer(audio, seconds) {
  const length = Math.floor(audio.sampleRate * seconds);
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function env(audio, t, peak, attack, decay) {
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return gain;
}

function tone(audio, t, type, freq, decay, peak, dest) {
  const osc = audio.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  const gain = env(audio, t, peak, 0.004, decay);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(t);
  osc.stop(t + decay + 0.05);
  return { osc, gain };
}

function burst(audio, t, seconds, filterType, freq, q, peak, decay, dest) {
  const src = audio.createBufferSource();
  src.buffer = noiseBuffer(audio, seconds);
  const filter = audio.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = env(audio, t, peak, 0.002, decay);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(t);
  src.stop(t + Math.min(seconds, decay + 0.05));
  return gain;
}

function hold(key, gain, until) {
  const prev = active.get(key);
  if (prev) {
    try {
      prev.gain.gain.cancelScheduledValues(ctx.currentTime);
      prev.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
    } catch { /* already stopped */ }
  }
  active.set(key, { gain, until });
}

export function choke(key) {
  if (!ctx) return;
  const voice = active.get(key);
  if (!voice) return;
  const t = ctx.currentTime;
  voice.gain.gain.cancelScheduledValues(t);
  voice.gain.gain.setValueAtTime(Math.max(0.0001, voice.gain.gain.value), t);
  voice.gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  active.delete(key);
}

function pitchFor(kind, diameter, tune) {
  const dia = diameter || (kind === "bass" ? 22 : 14);
  if (kind === "bass") return (58 + 280 / dia) * tune;
  if (kind === "tom") return (90 + 1400 / dia) * tune;
  if (kind === "snare") return (160 + 400 / Math.max(dia, 10)) * tune;
  return 200 * tune;
}

function playVoice(kit, play, velocity) {
  const audio = ctx;
  const spec = bucketOf(kit);
  const head = kit.build && kit.build.head === "calfskin" ? 0.82 : 1;
  const v = Math.max(0.15, Math.min(1, velocity || 0.8));
  const t = audio.currentTime;
  const kind = play.kind;
  const tune = spec.pitch;

  if (kind === "bass") {
    const freq = pitchFor("bass", play.diameter, tune);
    const osc = audio.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq * 2.4, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.08);
    const gain = env(audio, t, 0.9 * v, 0.002, 0.42 * spec.decay);
    osc.connect(gain);
    gain.connect(kitBus);
    osc.start(t);
    osc.stop(t + 0.5 * spec.decay);
    burst(audio, t, 0.05, "highpass", 1200, 0.7, 0.25 * v * head, 0.03, kitBus);
    return;
  }

  if (kind === "snare") {
    const freq = pitchFor("snare", play.diameter, tune);
    tone(audio, t, "triangle", freq, 0.16 * spec.decay, 0.28 * v, kitBus);
    burst(audio, t, 0.4, "bandpass", 1800 * spec.bright, 0.8, 0.55 * v * spec.noise, 0.18 * spec.decay, kitBus);
    const wires = burst(audio, t, 0.35, "highpass", 5000 * spec.bright, 0.6, 0.22 * v * spec.noise * head, 0.12 * spec.decay, kitBus);
    hold(`snare:${play.key}`, wires, t + 0.3);
    return;
  }

  if (kind === "tom") {
    const freq = pitchFor("tom", play.diameter, tune);
    const osc = audio.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq * 1.6, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.09);
    const decay = (0.28 + (play.depth || 8) / 80) * spec.decay;
    const gain = env(audio, t, 0.55 * v, 0.003, decay);
    osc.connect(gain);
    gain.connect(kitBus);
    osc.start(t);
    osc.stop(t + decay + 0.05);
    burst(audio, t, 0.08, "highpass", 2000, 0.5, 0.12 * v * head * spec.noise, 0.04, kitBus);
    return;
  }

  if (kind === "hat") {
    choke("hat");
    const open = Boolean(play.open);
    const ratios = [1, 1.4, 1.7, 2.1, 2.7, 3.4];
    const base = 280 * tune * spec.cymbal;
    const decay = (open ? 0.45 : 0.055) * spec.decay;
    const sum = audio.createGain();
    sum.gain.value = 1;
    ratios.forEach((ratio, i) => {
      const osc = audio.createOscillator();
      osc.type = "square";
      osc.frequency.value = base * ratio;
      const g = audio.createGain();
      g.gain.value = 0.04 / (i + 1);
      osc.connect(g);
      g.connect(sum);
      osc.start(t);
      osc.stop(t + decay + 0.05);
    });
    const filter = audio.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 5000 * spec.bright;
    const gain = env(audio, t, 0.35 * v * spec.cymbal, 0.001, decay);
    sum.connect(filter);
    filter.connect(gain);
    gain.connect(kitBus);
    burst(audio, t, 0.2, "highpass", 7000, 0.4, 0.18 * v, decay * 0.8, gain);
    hold("hat", gain, t + decay);
    return;
  }

  if (kind === "crash" || kind === "ride") {
    const bell = kind === "ride" ? 1 : 0;
    const decay = (kind === "ride" ? 1.05 : 1.7) * spec.cymbal * spec.decay;
    const gain = env(audio, t, 0.42 * v, 0.002, decay);
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer(audio, Math.min(2.4, decay));
    const filter = audio.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = (kind === "ride" ? 2800 : 1800) * spec.bright;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(kitBus);
    src.start(t);
    src.stop(t + decay);
    const partials = kind === "ride" ? [1, 2.1, 3.4, 5.2] : [1, 1.6, 2.4, 3.7, 5.1];
    partials.forEach((ratio, i) => {
      tone(
        audio,
        t,
        "triangle",
        (kind === "ride" ? 340 : 240) * ratio * tune,
        decay * (0.35 + bell * 0.2) / (i + 1),
        0.05 * v / (i + 1),
        gain,
      );
    });
    hold(kind, gain, t + decay);
  }
}

export async function trigger(kit, play, velocity = 0.8) {
  await resume();
  const now = performance.now();
  const cymbal = play.kind === "crash" || play.kind === "ride" || play.kind === "hat";
  if (cymbal && lastHit.key === play.key && now - lastHit.at < 220) {
    choke(play.kind === "hat" ? "hat" : play.kind);
    emit({ ...play, choked: true });
    lastHit = { key: "", at: now };
    return;
  }
  lastHit = { key: play.key, at: now };
  if (play.choke) {
    choke(play.choke);
    emit({ ...play, choked: true });
    return;
  }
  playVoice(kit, play, velocity);
  emit(play);
}

export function chokeAll() {
  ["hat", "crash", "ride"].forEach(choke);
}

export function piecesOf(kit) {
  const build = kit.build || { pieces: [], cymbals: null };
  const list = [];
  let tom = 0;
  (build.pieces || []).forEach((piece) => {
    const tomLike = piece.role === "rack" || piece.role === "floor";
    const key = piece.role === "bass" ? "bass" : piece.role === "snare" ? "snare" : `tom-${tom}`;
    if (tomLike) tom += 1;
    const label = piece.role === "bass"
      ? "BASS"
      : piece.role === "snare"
        ? "SNARE"
        : `${piece.role === "rack" ? "RACK" : "FLOOR"} ${piece.diameter}`;
    list.push({
      key,
      kind: tomLike ? "tom" : piece.role,
      diameter: piece.diameter,
      depth: piece.depth,
      label,
      legend: piece.role === "bass" ? "B" : piece.role === "snare" ? "S" : String(tom),
    });
  });
  const cymbals = build.cymbals || {};
  if (cymbals.hat) {
    list.push({ key: "hat", kind: "hat", diameter: cymbals.hat, depth: 0, label: "HAT", legend: "H" });
    list.push({ key: "hat-open", kind: "hat", open: true, diameter: cymbals.hat, depth: 0, label: "HAT OPEN", legend: "O" });
  }
  if (cymbals.crash) list.push({ key: "crash", kind: "crash", diameter: cymbals.crash, depth: 0, label: "CRASH", legend: "C" });
  if (cymbals.ride) list.push({ key: "ride", kind: "ride", diameter: cymbals.ride, depth: 0, label: "RIDE", legend: "R" });
  return list;
}

export function keyForCode(code, pieces) {
  const map = { KeyB: "bass", KeyS: "snare", KeyH: "hat", KeyO: "hat-open", KeyC: "crash", KeyR: "ride" };
  if (code === "KeyX") return { choke: true };
  const digit = { Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4 }[code];
  if (digit) return pieces.find((piece) => piece.legend === String(digit)) || null;
  const key = map[code];
  if (!key) return null;
  return pieces.find((piece) => piece.key === key) || null;
}

export async function loadTrack(file) {
  await resume();
  const type = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();
  const ok = ["audio/mpeg", "audio/mp3", "audio/wav", "audio/wave", "audio/x-wav", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/ogg", "audio/webm"].includes(type)
    || [".mp3", ".wav", ".m4a", ".ogg", ".aac"].some((ext) => name.endsWith(ext));
  if (!ok && type && !type.startsWith("audio/")) {
    const error = new Error("BAD_TYPE");
    error.code = "BAD_TYPE";
    throw error;
  }
  const bytes = await file.arrayBuffer();
  let buffer;
  try {
    buffer = await ctx.decodeAudioData(bytes.slice(0));
  } catch {
    const error = new Error("DECODE");
    error.code = "DECODE";
    throw error;
  }
  stopTrack();
  track = {
    buffer,
    name: file.name || "LOCAL FILE",
    position: 0,
    rate: 1,
    playing: false,
    source: null,
    startedAt: 0,
    offset: 0,
    delay: 0,
    loop: false,
    loopStart: 0,
    loopEnd: buffer.duration,
  };
  return trackInfo();
}

function trackInfo() {
  if (!track) return null;
  return {
    name: track.name,
    duration: track.buffer.duration,
    position: currentPosition(),
    playing: track.playing,
    rate: track.rate,
    loop: track.loop,
    loopStart: track.loopStart,
    loopEnd: track.loopEnd,
    delay: track.delay,
    peaks: peaks(track.buffer),
  };
}

function peaks(buffer) {
  const data = buffer.getChannelData(0);
  const bars = 180;
  const size = Math.floor(data.length / bars) || 1;
  const out = [];
  for (let i = 0; i < bars; i++) {
    let peak = 0;
    const start = i * size;
    for (let j = 0; j < size; j += 8) peak = Math.max(peak, Math.abs(data[start + j] || 0));
    out.push(peak);
  }
  return out;
}

export function currentPosition() {
  if (!track) return 0;
  if (!track.playing || !ctx) return track.position;
  const elapsed = (ctx.currentTime - track.startedAt) * track.rate;
  let pos = track.offset + elapsed;
  if (track.loop && track.loopEnd > track.loopStart) {
    const span = track.loopEnd - track.loopStart;
    if (pos >= track.loopEnd) pos = track.loopStart + ((pos - track.loopStart) % span);
  }
  return Math.min(track.buffer.duration, Math.max(0, pos));
}

function startSource(offset) {
  const src = ctx.createBufferSource();
  src.buffer = track.buffer;
  src.playbackRate.value = track.rate;
  src.loop = Boolean(track.loop && track.loopEnd > track.loopStart + 0.05);
  src.loopStart = track.loopStart;
  src.loopEnd = track.loopEnd;
  src.connect(trackBus);
  const when = ctx.currentTime + Math.max(0, track.delay);
  let from = Math.max(0, offset);
  if (track.delay < 0) from = Math.min(track.buffer.duration, from - track.delay);
  src.start(when, from);
  track.source = src;
  track.startedAt = when;
  track.offset = from;
  track.playing = true;
  src.onended = () => {
    if (track && track.source === src) track.playing = false;
  };
}

export function playTrack() {
  if (!track || !ctx) return trackInfo();
  if (track.playing) return trackInfo();
  startSource(track.position || 0);
  return trackInfo();
}

export function pauseTrack() {
  if (!track || !track.playing) return trackInfo();
  track.position = currentPosition();
  try { track.source.stop(); } catch { /* already stopped */ }
  track.playing = false;
  return trackInfo();
}

export function stopTrack() {
  if (track && track.source) {
    try { track.source.stop(); } catch { /* already stopped */ }
  }
  if (track) {
    track.playing = false;
    track.position = 0;
  }
}

export function seekTrack(seconds) {
  if (!track) return null;
  const was = track.playing;
  if (track.source) {
    try { track.source.stop(); } catch { /* already stopped */ }
  }
  track.playing = false;
  track.position = Math.max(0, Math.min(track.buffer.duration, seconds));
  if (was) startSource(track.position);
  return trackInfo();
}

export function setRate(rate) {
  if (!track) return null;
  const pos = currentPosition();
  const was = track.playing;
  track.rate = Math.max(0.5, Math.min(1.25, rate));
  if (track.source) {
    try { track.source.stop(); } catch { /* already stopped */ }
    track.playing = false;
  }
  track.position = pos;
  if (was) startSource(pos);
  return trackInfo();
}

export function setDelay(ms) {
  if (!track) return null;
  track.delay = Math.max(-0.2, Math.min(0.3, ms / 1000));
  return trackInfo();
}

export function setLoop(on, start, end) {
  if (!track) return null;
  track.loop = Boolean(on);
  if (typeof start === "number") track.loopStart = Math.max(0, start);
  if (typeof end === "number") track.loopEnd = Math.min(track.buffer.duration, end);
  const was = track.playing;
  const pos = currentPosition();
  if (track.source) {
    try { track.source.stop(); } catch { /* already stopped */ }
    track.playing = false;
  }
  track.position = pos;
  if (was) startSource(pos);
  return trackInfo();
}

export function trackState() {
  return trackInfo();
}

export function estimateBpm(buffer) {
  const rate = 200;
  const step = Math.floor(buffer.sampleRate / rate);
  const data = buffer.getChannelData(0);
  const limit = Math.min(data.length, buffer.sampleRate * 30);
  const env = [];
  for (let i = 0; i < limit; i += step) {
    let sum = 0;
    const n = Math.min(step, limit - i);
    for (let j = 0; j < n; j += 4) sum += Math.abs(data[i + j]);
    env.push(sum);
  }
  let best = 0;
  let bpm = 120;
  for (let candidate = 70; candidate <= 160; candidate++) {
    const lag = Math.round(rate * 60 / candidate);
    let score = 0;
    for (let i = 0; i < env.length - lag; i += 2) score += env[i] * env[i + lag];
    if (score > best) {
      best = score;
      bpm = candidate;
    }
  }
  return bpm;
}

export function startMetronome(bpm) {
  stopMetronome();
  if (!ctx) return;
  const interval = 60 / Math.max(40, Math.min(240, bpm));
  let beat = 0;
  const tick = () => {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = beat % 4 === 0 ? 1400 : 900;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(beat % 4 === 0 ? 0.4 : 0.2, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    osc.connect(gain);
    gain.connect(metroBus);
    osc.start(t);
    osc.stop(t + 0.05);
    beat += 1;
  };
  tick();
  metroTimer = setInterval(tick, interval * 1000);
}

export function stopMetronome() {
  if (metroTimer) clearInterval(metroTimer);
  metroTimer = null;
}

export function recorderStream() {
  return recorderDest ? recorderDest.stream : null;
}

export function clearTrack() {
  stopTrack();
  track = null;
}
