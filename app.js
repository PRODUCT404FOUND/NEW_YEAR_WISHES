/* =====================================================================
   PERSONALIZE HERE (or click the pencil icon inside the website!)
   ===================================================================== */
const DEFAULT_CONFIG = {
  to: "AASIYA",
  from: "HAFIZ",
  // Drop your MP3 of "Be Intehaan" named "be-intehaan.mp3" in this folder and it plays automatically!
  // If not found yet, it automatically falls back to the built-in upbeat track.
  musicFile: "be-intehaan.mp3",
  heroSubtitle:
    "I wanted to catch you before 2027 begins — to say sorry properly, make you smile, and maybe bribe you into forgiving me.",
  noteLine1: "Thank you for being one of my favorite people in 2026.",
  noteLine2:
    "I know I messed up and made you upset, and I'm genuinely sorry. You never deserved that.",
  noteLine3:
    "In 2027, I just want more laughs, less drama, and to show up way better for you.",
  ps: "P.S. I made a tiny truce game for us next… and spoiler alert: declining isn't allowed.",
  promises: [
    "Listening better, always",
    "Owning my mistakes faster",
    "Cheering loudest in your corner",
  ],
};

/* =====================================================================
   STATE
   ===================================================================== */
const state = {
  config: { ...DEFAULT_CONFIG },
  step: 0,
  totalSteps: 13,
  soundEnabled: true,
  userMuted: false,
  audioCtx: null,
  dodgeCount: 0,
  treatDodgeCount: 0,
  chosenTreat: "Coffee & Snacks Run ☕",
  cloudsPopped: 0,
  starsCaught: 0,
  rocketsLaunched: new Set(),
  promisesShown: 0,
  toastDone: false,
  lanternReleased: false,
  finaleTimer: null,
  miniGameTimer: null,
  miniGameActive: false,
};

/* =====================================================================
   URL PARAMS & PERSONALIZATION
   ===================================================================== */
function loadConfigFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const to = params.get("to")?.trim();
  const from = params.get("from")?.trim();
  const sub = params.get("sub")?.trim();
  const msg = params.get("msg")?.trim();
  if (to) state.config.to = to.slice(0, 28);
  if (from) state.config.from = from.slice(0, 28);
  if (sub) state.config.heroSubtitle = sub.slice(0, 160);
  if (msg) state.config.noteLine2 = msg.slice(0, 260);
}

function applyConfigToDOM() {
  const { to, from, heroSubtitle, noteLine1, noteLine2, noteLine3, ps, promises } = state.config;
  const hasName = Boolean(to && to.trim());
  const cleanTo = hasName ? to.trim() : "";
  const hasFrom = Boolean(from && from.trim());
  const cleanFrom = hasFrom ? from.trim() : "";

  document.title = hasName
    ? `Happy New Year 2027, ${cleanTo} ✨`
    : "Happy New Year 2027 ✨";

  const heroFrom = document.getElementById("heroFrom");
  heroFrom.textContent = hasFrom ? `FROM ${cleanFrom.toUpperCase()}` : "";
  heroFrom.classList.toggle("hidden", !hasFrom);

  const heroComma = document.getElementById("heroComma");
  const heroBreak = document.getElementById("heroBreak");
  const heroTo = document.getElementById("heroTo");
  heroTo.textContent = cleanTo;
  heroComma.classList.toggle("hidden", !hasName);
  heroBreak.classList.toggle("hidden", !hasName);
  heroTo.classList.toggle("hidden", !hasName);

  document.getElementById("heroSubtitle").textContent = heroSubtitle;

  document.getElementById("noteLine1").textContent = hasName
    ? `${cleanTo}, ${noteLine1.charAt(0).toLowerCase()}${noteLine1.slice(1)}`
    : noteLine1;
  document.getElementById("noteLine2").textContent = noteLine2;
  document.getElementById("noteLine3").textContent = noteLine3;

  const noteSignoffWrap = document.getElementById("noteSignoffWrap");
  document.getElementById("noteSignature").textContent = hasFrom ? `— ${cleanFrom}` : "";
  noteSignoffWrap.classList.toggle("hidden", !hasFrom);
  document.getElementById("notePs").textContent = ps;

  promises.forEach((p, idx) => {
    const el = document.getElementById(`promiseText${idx}`);
    if (el) el.textContent = p;
  });

  const treatyToWrap = document.getElementById("treatyToWrap");
  const treatyFromWrap = document.getElementById("treatyFromWrap");
  document.getElementById("treatyTo").textContent = cleanTo;
  document.getElementById("treatyFrom").textContent = cleanFrom;

  treatyToWrap.classList.toggle("hidden", !hasName);
  treatyFromWrap.classList.toggle("hidden", !hasFrom);
  treatyToWrap.classList.toggle("span-full", hasName && !hasFrom);
  treatyFromWrap.classList.toggle("span-full", !hasName && hasFrom);

  document.getElementById("treatyOffer").textContent = state.chosenTreat;
  document.getElementById("treatyDodges").textContent = String(state.dodgeCount + state.treatDodgeCount);
  document.getElementById("treatyClouds").textContent = String(state.cloudsPopped);
}

/* =====================================================================
   UPBEAT, EXCITING NEW YEAR BACKGROUND MUSIC ENGINE (Web Audio API)
   118 BPM feel-good indie-pop / festival synth groove in G Major
   (Warm kick, crisp snaps, shimmering hats, bouncy bass, bright plucks & hook)
   ===================================================================== */
const music = {
  masterGain: null,
  reverbNode: null,
  delayNode: null,
  noiseBuffer: null,
  timer: null,
  stepIndex: 0,
  playing: false,
  customAudio: null,
  customFailed: false,
};

function createReverbImpulse(ctx, seconds = 1.9, decay = 2.6) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      data[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return impulse;
}

function createNoiseBuffer(ctx) {
  const length = Math.floor(ctx.sampleRate * 0.4);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function setupMusicBus(ctx) {
  if (music.masterGain) return;
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, ctx.currentTime);

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 18;
  comp.ratio.value = 3;
  comp.attack.value = 0.01;
  comp.release.value = 0.14;

  const reverb = ctx.createConvolver();
  reverb.buffer = createReverbImpulse(ctx, 1.9, 2.7);
  const reverbGain = ctx.createGain();
  reverbGain.gain.setValueAtTime(0.24, ctx.currentTime);

  // Synced upbeat 8th-note shimmer delay (~254ms at 118 BPM)
  const delay = ctx.createDelay(1.0);
  delay.delayTime.setValueAtTime(0.254, ctx.currentTime);
  const delayFilter = ctx.createBiquadFilter();
  delayFilter.type = "lowpass";
  delayFilter.frequency.setValueAtTime(2400, ctx.currentTime);
  const delayFeedback = ctx.createGain();
  delayFeedback.gain.setValueAtTime(0.26, ctx.currentTime);
  const delayWet = ctx.createGain();
  delayWet.gain.setValueAtTime(0.14, ctx.currentTime);

  master.connect(comp);
  comp.connect(ctx.destination);
  comp.connect(reverb);
  reverb.connect(reverbGain);
  reverbGain.connect(ctx.destination);
  comp.connect(delay);
  delay.connect(delayFilter);
  delayFilter.connect(delayFeedback);
  delayFeedback.connect(delay);
  delayFilter.connect(delayWet);
  delayWet.connect(ctx.destination);

  music.masterGain = master;
  music.reverbNode = reverb;
  music.delayNode = delay;
  music.noiseBuffer = createNoiseBuffer(ctx);
}

function midiToFreq(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

// Soft punchy kick drum
function playKick(ctx, t, vol = 0.24) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(142, t);
  osc.frequency.exponentialRampToValueAtTime(48, t + 0.11);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
  osc.connect(gain);
  gain.connect(music.masterGain);
  osc.start(t);
  osc.stop(t + 0.28);
}

// Crisp light clap/snap on 2 & 4
function playSnap(ctx, t, vol = 0.085) {
  if (!music.noiseBuffer) return;
  const src = ctx.createBufferSource();
  src.buffer = music.noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.setValueAtTime(1850, t);
  bp.Q.value = 1.4;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
  src.connect(bp);
  bp.connect(gain);
  gain.connect(music.masterGain);
  src.start(t);
  src.stop(t + 0.12);
}

// Crisp light hi-hat tick
function playHat(ctx, t, vol = 0.032, open = false) {
  if (!music.noiseBuffer) return;
  const src = ctx.createBufferSource();
  src.buffer = music.noiseBuffer;
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.setValueAtTime(open ? 6500 : 8200, t);
  const gain = ctx.createGain();
  const dur = open ? 0.13 : 0.045;
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(hp);
  hp.connect(gain);
  gain.connect(music.masterGain);
  src.start(t);
  src.stop(t + dur + 0.01);
}

// Bouncy warm synth bass
function playBass(ctx, midi, t, dur = 0.22, vol = 0.14) {
  const osc = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(midiToFreq(midi), t);
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(640, t);
  lp.frequency.exponentialRampToValueAtTime(210, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(lp);
  lp.connect(gain);
  gain.connect(music.masterGain);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// Bright feel-good chord pluck stab
function playChordStab(ctx, notes, t, dur = 0.34, vol = 0.036) {
  notes.forEach((m, idx) => {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = idx % 2 === 0 ? "triangle" : "sawtooth";
    osc.frequency.setValueAtTime(midiToFreq(m), t);
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(2400, t);
    lp.frequency.exponentialRampToValueAtTime(900, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(music.masterGain);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  });
}

// Catchy sparkling synth lead melody
function playLead(ctx, midi, t, dur = 0.28, vol = 0.072) {
  const f = midiToFreq(midi);
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc1.type = "triangle";
  osc1.frequency.setValueAtTime(f, t);
  osc2.type = "sine";
  osc2.frequency.setValueAtTime(f * 2, t); // bright sparkle harmonic
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(3400, t);
  lp.frequency.exponentialRampToValueAtTime(1400, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc1.connect(lp);
  osc2.connect(lp);
  lp.connect(gain);
  gain.connect(music.masterGain);
  osc1.start(t);
  osc2.start(t);
  osc1.stop(t + dur + 0.05);
  osc2.stop(t + dur + 0.05);
}

// 118 BPM upbeat 8-bar progression in G Major (16 eighth-note steps per 2 bars / 8 per bar)
// Gmaj7 -> Dadd9 -> Em7 -> Cmaj9 (repeats with joyful rising hook!)
const BPM = 118;
const EIGHTH_SEC = 60 / BPM / 2; // ~0.254s per 8th note

const GROOVE_BARS = [
  // Bar 1: Gmaj7
  {
    bass: [43, 0, 55, 43, 0, 43, 55, 0],
    chords: [59, 62, 66, 69],
    stabSteps: [0, 3, 6],
    mel: { 0: 74, 2: 78, 3: 79, 5: 78, 6: 74 },
  },
  // Bar 2: Dadd9
  {
    bass: [38, 0, 50, 38, 0, 38, 50, 0],
    chords: [57, 62, 64, 66],
    stabSteps: [0, 3, 6],
    mel: { 0: 76, 2: 74, 4: 71, 6: 74 },
  },
  // Bar 3: Em7
  {
    bass: [40, 0, 52, 40, 0, 40, 52, 0],
    chords: [59, 62, 64, 67],
    stabSteps: [0, 3, 6],
    mel: { 0: 79, 2: 81, 3: 83, 5: 81, 6: 79 },
  },
  // Bar 4: Cmaj9
  {
    bass: [36, 0, 48, 36, 0, 48, 43, 0],
    chords: [59, 62, 64, 67],
    stabSteps: [0, 3, 6],
    mel: { 0: 76, 2: 74, 4: 72, 6: 74 },
  },
  // Bar 5: Gmaj7 (brighter hook!)
  {
    bass: [43, 0, 55, 43, 0, 43, 55, 43],
    chords: [59, 62, 66, 71],
    stabSteps: [0, 3, 5, 7],
    mel: { 0: 83, 2: 81, 3: 79, 5: 78, 6: 79 },
  },
  // Bar 6: Dadd9
  {
    bass: [38, 0, 50, 38, 0, 50, 38, 0],
    chords: [57, 62, 64, 66],
    stabSteps: [0, 3, 6],
    mel: { 0: 81, 2: 79, 4: 78, 6: 74 },
  },
  // Bar 7: Em7
  {
    bass: [40, 0, 52, 40, 0, 40, 52, 0],
    chords: [59, 62, 64, 67],
    stabSteps: [0, 3, 6],
    mel: { 0: 79, 2: 83, 4: 86, 6: 83 },
  },
  // Bar 8: Cmaj9 -> D pickup shimmer
  {
    bass: [36, 0, 48, 36, 38, 0, 50, 0],
    chords: [59, 62, 64, 67],
    stabSteps: [0, 2, 4, 6],
    mel: { 0: 81, 2: 79, 4: 78, 6: 76, 7: 78 },
  },
];

function scheduleStep() {
  if (!music.playing || !state.audioCtx || state.userMuted) return;
  const ctx = state.audioCtx;
  if (ctx.state !== "running") return;

  const t = ctx.currentTime + 0.03;
  const barIdx = Math.floor(music.stepIndex / 8) % GROOVE_BARS.length;
  const s = music.stepIndex % 8;
  const bar = GROOVE_BARS[barIdx];
  music.stepIndex += 1;

  // Four-on-the-floor warm kick
  if (s === 0 || s === 2 || s === 4 || s === 6) {
    playKick(ctx, t, s === 0 ? 0.25 : 0.2);
  }
  // Crisp upbeat snaps on beats 2 & 4
  if (s === 2 || s === 6) {
    playSnap(ctx, t, 0.09);
  }
  // Shimmering hi-hat groove (offbeats slightly brighter/open)
  if (s % 2 === 1) {
    playHat(ctx, t, 0.038, s === 7);
  } else {
    playHat(ctx, t, 0.02, false);
  }

  // Bouncy bass
  const bassMidi = bar.bass[s];
  if (bassMidi) playBass(ctx, bassMidi, t, EIGHTH_SEC * 0.92, 0.13);

  // Bright chord stabs
  if (bar.stabSteps.includes(s)) {
    const chordsNow = barIdx === 7 && s >= 4 ? [57, 62, 66, 69] : bar.chords;
    playChordStab(ctx, chordsNow, t, EIGHTH_SEC * 1.4, 0.03);
  }

  // Joyful melody hook
  const melMidi = bar.mel[s];
  if (melMidi) {
    playLead(ctx, melMidi, t, EIGHTH_SEC * 1.45, 0.068);
  }
}

function startSynthMusic() {
  const ctx = ensureAudio();
  if (!ctx) return;
  setupMusicBus(ctx);

  const beginPlayback = () => {
    if (state.userMuted || music.playing) return;
    const now = ctx.currentTime;
    music.masterGain.gain.cancelScheduledValues(now);
    music.masterGain.gain.setValueAtTime(Math.max(0.0001, music.masterGain.gain.value), now);
    music.masterGain.gain.linearRampToValueAtTime(0.85, now + 0.55);
    music.playing = true;
    scheduleStep();
    music.timer = setInterval(scheduleStep, EIGHTH_SEC * 1000);
    soundToggle.classList.add("is-on");
    const hint = document.getElementById("musicHint");
    if (hint) hint.textContent = "♪ Playing music — tap top-right icon anytime to mute";
  };

  if (ctx.state === "running") {
    beginPlayback();
  } else {
    ctx.resume().then(beginPlayback).catch(() => {});
  }
}

function startBackgroundMusic() {
  if (state.userMuted) return;

  // Option A: Try custom MP3 ("be-intehaan.mp3") first; fall back smoothly if not uploaded yet
  if (state.config.musicFile && !music.customFailed) {
    if (!music.customAudio) {
      music.customAudio = new Audio(state.config.musicFile);
      music.customAudio.loop = true;
      music.customAudio.volume = 0.65;
      music.customAudio.addEventListener("error", () => {
        music.customFailed = true;
        music.customAudio = null;
        startSynthMusic();
      });
    }
    music.customAudio.play().then(() => {
      music.playing = true;
      soundToggle.classList.add("is-on");
      const hint = document.getElementById("musicHint");
      if (hint) hint.textContent = "♪ Playing Be Intehaan — tap top-right icon anytime to mute";
    }).catch(() => {
      if (music.customFailed) startSynthMusic();
    });
    return;
  }

  // Option B: Built-in upbeat feel-good 118 BPM groove
  startSynthMusic();
}

function stopBackgroundMusic() {
  if (music.customAudio) {
    music.customAudio.pause();
  }
  if (music.masterGain && state.audioCtx) {
    const now = state.audioCtx.currentTime;
    music.masterGain.gain.cancelScheduledValues(now);
    music.masterGain.gain.setValueAtTime(Math.max(0.0001, music.masterGain.gain.value), now);
    music.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
  }
  if (music.timer) {
    clearInterval(music.timer);
    music.timer = null;
  }
  music.playing = false;
}

function ensureAudio() {
  if (!state.soundEnabled) return null;
  if (!state.audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) state.audioCtx = new AudioContext();
  }
  if (state.audioCtx && state.audioCtx.state === "suspended") {
    state.audioCtx.resume().catch(() => {});
  }
  return state.audioCtx;
}

function playTone(freq, duration = 0.25, type = "sine", volume = 0.08, slideTo = null) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function sfxSparkle() {
  playTone(784, 0.22, "sine", 0.05);
  setTimeout(() => playTone(1046, 0.28, "sine", 0.05), 60);
  setTimeout(() => playTone(1318, 0.32, "sine", 0.04), 120);
}

function sfxBoop() {
  playTone(320, 0.14, "triangle", 0.07, 190);
}

function sfxPop() {
  playTone(220, 0.16, "sine", 0.08, 60);
  setTimeout(() => playTone(520, 0.22, "triangle", 0.04, 880), 40);
}

function sfxFirework() {
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const bufferSize = ctx.sampleRate * 0.32;
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2.2);
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(900 + Math.random() * 600, now);
  filter.Q.value = 1.2;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.11, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);
}

function sfxClink() {
  playTone(2093, 0.55, "sine", 0.07);
  playTone(3136, 0.45, "sine", 0.04);
}

function sfxVictory() {
  [523, 659, 784, 1046].forEach((f, i) => {
    setTimeout(() => playTone(f, 0.34, "sine", 0.07), i * 85);
  });
}

/* =====================================================================
   CANVAS: TWINKLING SKY, FIREWORKS, HEART BURSTS & CONFETTI
   ===================================================================== */
const canvas = document.getElementById("skyCanvas");
const ctx = canvas.getContext("2d");

let cw = (canvas.width = window.innerWidth);
let ch = (canvas.height = window.innerHeight);

const stars = [];
const particles = [];
const confetti = [];
const shootingStars = [];

function initStars() {
  stars.length = 0;
  const count = Math.min(130, Math.floor((cw * ch) / 9000));
  for (let i = 0; i < count; i++) {
    stars.push({
      x: Math.random() * cw,
      y: Math.random() * ch,
      r: Math.random() * 1.8 + 0.4,
      phase: Math.random() * Math.PI * 2,
      speed: 0.012 + Math.random() * 0.025,
      hue: Math.random() > 0.72 ? "255, 224, 150" : "245, 238, 255",
    });
  }
}

window.addEventListener("resize", () => {
  cw = canvas.width = window.innerWidth;
  ch = canvas.height = window.innerHeight;
  initStars();
});
initStars();

function spawnFirework(x, y, palette = null, count = 64) {
  sfxFirework();
  const colors = palette || ["#fff4c4", "#f5c76b", "#ff7fa3", "#c084fc", "#ffe28a"];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.2;
    const speed = 1.6 + Math.random() * 4.8;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 1.5 + Math.random() * 2.4,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1,
      decay: 0.011 + Math.random() * 0.012,
      gravity: 0.045,
    });
  }
}

function spawnHeartFirework(cx, cy) {
  sfxFirework();
  const colors = ["#ff9ebc", "#ffd97d", "#fff4c4", "#ff6b9d"];
  const count = 58;
  for (let i = 0; i < count; i++) {
    const t = (i / count) * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    const speed = 0.22 + Math.random() * 0.05;
    particles.push({
      x: cx,
      y: cy,
      vx: hx * speed,
      vy: hy * speed,
      size: 2.2 + Math.random() * 1.4,
      color: colors[i % colors.length],
      alpha: 1,
      decay: 0.009 + Math.random() * 0.006,
      gravity: 0.018,
    });
  }
}

function spawnSparks(x, y, count = 24, color = "#ffd97d") {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 3.8;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.8,
      size: 1.6 + Math.random() * 2.2,
      color: Math.random() > 0.4 ? color : "#fff7dc",
      alpha: 1,
      decay: 0.02 + Math.random() * 0.02,
      gravity: 0.06,
    });
  }
}

function spawnConfettiBurst(originX = cw * 0.5, originY = ch * 0.65, count = 56) {
  sfxPop();
  const colors = ["#f5c76b", "#ff7fa3", "#fff4c4", "#a855f7", "#38bdf8", "#f97316"];
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.35;
    const speed = 5 + Math.random() * 8.5;
    confetti.push({
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      w: 6 + Math.random() * 5,
      h: 4 + Math.random() * 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      alpha: 1,
    });
  }
}

function animateSky() {
  ctx.clearRect(0, 0, cw, ch);

  // Twinkling stars
  for (const s of stars) {
    s.phase += s.speed;
    const alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(s.phase));
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${s.hue}, ${alpha.toFixed(2)})`;
    ctx.fill();
  }

  // Occasional shooting star
  if (Math.random() < 0.0045 && shootingStars.length < 2) {
    shootingStars.push({
      x: Math.random() * cw * 0.7,
      y: Math.random() * ch * 0.35,
      vx: 7 + Math.random() * 4,
      vy: 3.5 + Math.random() * 2,
      life: 1,
    });
  }
  for (let i = shootingStars.length - 1; i >= 0; i--) {
    const ss = shootingStars[i];
    ss.x += ss.vx;
    ss.y += ss.vy;
    ss.life -= 0.025;
    if (ss.life <= 0) {
      shootingStars.splice(i, 1);
      continue;
    }
    const grad = ctx.createLinearGradient(ss.x, ss.y, ss.x - ss.vx * 8, ss.y - ss.vy * 8);
    grad.addColorStop(0, `rgba(255, 240, 190, ${ss.life})`);
    grad.addColorStop(1, "rgba(255, 240, 190, 0)");
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ss.x, ss.y);
    ctx.lineTo(ss.x - ss.vx * 8, ss.y - ss.vy * 8);
    ctx.stroke();
  }

  // Firework / Spark Particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += p.gravity;
    p.vx *= 0.985;
    p.alpha -= p.decay;
    if (p.alpha <= 0) {
      particles.splice(i, 1);
      continue;
    }
    ctx.globalAlpha = p.alpha;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
  }

  // Confetti
  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i];
    c.x += c.vx;
    c.y += c.vy;
    c.vy += 0.22;
    c.vx *= 0.985;
    c.rot += c.vrot;
    if (c.y > ch + 20) c.alpha -= 0.08;
    if (c.alpha <= 0) {
      confetti.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.globalAlpha = c.alpha;
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
  }

  ctx.globalAlpha = 1;
  requestAnimationFrame(animateSky);
}
animateSky();

/* =====================================================================
   NAVIGATION & PROGRESS DOTS
   ===================================================================== */
const chapters = Array.from(document.querySelectorAll(".chapter"));
const progressDots = document.getElementById("progressDots");
const prevStepBtn = document.getElementById("prevStepBtn");

function buildProgressDots() {
  progressDots.innerHTML = "";
  for (let i = 0; i < state.totalSteps; i++) {
    const dot = document.createElement("button");
    dot.className = "dot";
    dot.type = "button";
    dot.setAttribute("aria-label", `Go to step ${i + 1}`);
    dot.addEventListener("click", () => goToStep(i));
    progressDots.appendChild(dot);
  }
}

function goToStep(index) {
  const clamped = Math.max(0, Math.min(state.totalSteps - 1, index));
  state.step = clamped;

  chapters.forEach((ch, idx) => {
    ch.classList.toggle("active", idx === clamped);
  });

  Array.from(progressDots.children).forEach((dot, idx) => {
    dot.classList.toggle("active", idx === clamped);
    dot.classList.toggle("done", idx < clamped);
  });

  prevStepBtn.classList.toggle("invisible", clamped === 0);

  // Stop background loops when leaving chapters
  if (clamped !== 12 && state.finaleTimer) {
    clearInterval(state.finaleTimer);
    state.finaleTimer = null;
  }
  if (clamped !== 6) stopMiniGame();

  // Trigger chapter entry effects
  if (clamped === 0) {
    spawnSparks(cw * 0.5, ch * 0.35, 16);
  }
  if (clamped === 5 && !quizBuilt) {
    renderQuizQuestion();
    quizBuilt = true;
  }
  if (clamped === 7 && !matchBuilt) {
    initMatchGame();
  }
  if (clamped === 11) {
    document.querySelectorAll(".memories-grid video").forEach((vid) => {
      vid.play().catch(() => {});
    });
  }
  if (clamped === 12) {
    applyConfigToDOM();
    sfxVictory();
    spawnFirework(cw * 0.25, ch * 0.25, null, 72);
    setTimeout(() => spawnFirework(cw * 0.75, ch * 0.22, null, 72), 280);
    setTimeout(() => spawnHeartFirework(cw * 0.5, ch * 0.3), 650);
    if (!state.finaleTimer) {
      state.finaleTimer = setInterval(() => {
        if (Math.random() > 0.72) {
          spawnHeartFirework(cw * (0.25 + Math.random() * 0.5), ch * (0.18 + Math.random() * 0.22));
        } else {
          spawnFirework(cw * (0.15 + Math.random() * 0.7), ch * (0.15 + Math.random() * 0.32), null, 58);
        }
      }, 1500);
    }
  }
}

document.querySelectorAll("[data-next]").forEach((btn) => {
  btn.addEventListener("click", () => {
    sfxSparkle();
    goToStep(state.step + 1);
  });
});

prevStepBtn.addEventListener("click", () => goToStep(state.step - 1));

/* =====================================================================
   SOUND / MUSIC TOGGLE & FIRST-GESTURE AUTO-PLAY
   ===================================================================== */
const soundToggle = document.getElementById("soundToggle");
soundToggle.addEventListener("click", (e) => {
  e.stopPropagation();
  if (state.soundEnabled && !state.userMuted) {
    state.userMuted = true;
    state.soundEnabled = false;
    soundToggle.classList.remove("is-on");
    stopBackgroundMusic();
  } else {
    state.userMuted = false;
    state.soundEnabled = true;
    soundToggle.classList.add("is-on");
    startBackgroundMusic();
    sfxSparkle();
  }
});

// Start sweet music automatically on first tap/click anywhere (browser autoplay rule)
function unlockMusicOnFirstInteraction(e) {
  if (e && e.target && e.target.closest && e.target.closest("#soundToggle")) return;
  if (state.userMuted || music.playing) return;
  state.soundEnabled = true;
  startBackgroundMusic();
  document.removeEventListener("pointerdown", unlockMusicOnFirstInteraction);
  document.removeEventListener("keydown", unlockMusicOnFirstInteraction);
}
document.addEventListener("pointerdown", unlockMusicOnFirstInteraction);
document.addEventListener("keydown", unlockMusicOnFirstInteraction);

/* =====================================================================
   CHAPTER 1: SKY LANTERN
   ===================================================================== */
const lanternBtn = document.getElementById("lanternBtn");
const lanternHint = document.getElementById("lanternHint");
const lanternNextWrap = document.getElementById("lanternNextWrap");

lanternBtn.addEventListener("click", () => {
  if (state.lanternReleased) return;
  state.lanternReleased = true;
  lanternBtn.classList.add("released");
  lanternHint.textContent = "Watch it carry every good wish up into 2027…";
  sfxSparkle();

  const rect = lanternBtn.getBoundingClientRect();
  spawnSparks(rect.left + rect.width / 2, rect.top + rect.height / 2, 34, "#ffd56b");

  const emberBurst = setInterval(() => {
    spawnSparks(cw * 0.5 + (Math.random() - 0.5) * 40, ch * (0.45 - Math.random() * 0.2), 6, "#ffb84d");
  }, 180);

  setTimeout(() => {
    clearInterval(emberBurst);
    spawnHeartFirework(cw * 0.5, ch * 0.25);
    setTimeout(() => spawnFirework(cw * 0.28, ch * 0.3, null, 52), 260);
    setTimeout(() => spawnFirework(cw * 0.72, ch * 0.28, null, 52), 450);
    lanternHint.textContent = "Wish sent ✨";
    lanternNextWrap.classList.remove("hidden");
  }, 1600);
});

/* =====================================================================
   CHAPTER 3: TRICKY "NO" BUTTON GAME (Desktop + Mobile!)
   ===================================================================== */
const trickyArena = document.getElementById("trickyArena");
const btnYes = document.getElementById("btnYes");
const btnNo = document.getElementById("btnNo");
const dodgeCountNum = document.getElementById("dodgeCountNum");
const trickyCommentary = document.getElementById("trickyCommentary");
const mascotSvg = document.getElementById("mascotSvg");
const mascotMouth = document.getElementById("mascotMouth");
const mascotSweat = document.getElementById("mascotSweat");

const noLabels = [
  "No, still mad",
  "Oops, missed!",
  "Wrong button!",
  "Nice try 😄",
  "Nope, too slow!",
  "Are you sure??",
  "Psych! Still no!",
  "Come onnn 🥺",
  "Button retired 🏃",
  "Fine… click YES",
];

const commentaries = [
  "Be honest… I promise I'm really trying here 🥺",
  "Whoa! Why did the button jump?! Weird glitch…",
  "My bad, the 'No' button gets nervous around you!",
  "Okay impressive reflexes, not gonna lie 😅",
  "It literally refuses to let us stay mad in 2027.",
  "Meanwhile the YES button is glowing right there 👉",
  "You know you're smiling a little bit right now.",
  "The button is applying for overtime pay at this point.",
  "Plot twist: declining has been legally banned.",
  "Okay it officially surrendered. Your move! ✨",
];

function dodgeNoButton(e) {
  if (state.dodgeCount >= 9) return;
  if (e && e.cancelable) e.preventDefault();

  state.dodgeCount += 1;
  dodgeCountNum.textContent = String(state.dodgeCount);
  sfxBoop();

  const arenaRect = trickyArena.getBoundingClientRect();
  const yesRect = btnYes.getBoundingClientRect();
  const btnW = btnNo.offsetWidth || 130;
  const btnH = btnNo.offsetHeight || 44;

  // Switch to absolute positioned escaping
  btnNo.classList.add("is-escaping");

  // Update label & commentary
  const idx = Math.min(state.dodgeCount, noLabels.length - 1);
  btnNo.textContent = noLabels[idx];
  trickyCommentary.textContent = commentaries[idx];

  // Mascot nervous reaction
  mascotSvg.classList.remove("nervous", "happy");
  void mascotSvg.offsetWidth;
  mascotSvg.classList.add("nervous");
  mascotSweat.setAttribute("opacity", "1");
  mascotMouth.setAttribute("d", state.dodgeCount > 4 ? "M52 71 Q60 66 68 71" : "M52 69 Q60 69 68 69");

  // Grow YES button slightly every dodge (max 1.32x so it never crowds arena)
  const yesScale = Math.min(1.32, 1 + state.dodgeCount * 0.042);
  btnYes.style.transform = `scale(${yesScale})`;

  // Shrink NO button slightly
  const noScale = state.dodgeCount >= 9 ? 0.96 : Math.max(0.76, 1 - state.dodgeCount * 0.03);
  btnNo.style.transform = `scale(${noScale}) rotate(${(Math.random() - 0.5) * 14}deg)`;

  // Find safe position inside arena avoiding YES button
  const pad = 12;
  const maxX = Math.max(pad, arenaRect.width - btnW - pad);
  const maxY = Math.max(pad, arenaRect.height - btnH - pad);

  const yesLocal = {
    left: yesRect.left - arenaRect.left - 14,
    right: yesRect.right - arenaRect.left + 14,
    top: yesRect.top - arenaRect.top - 14,
    bottom: yesRect.bottom - arenaRect.top + 14,
  };

  let rx = pad;
  let ry = pad;
  for (let tries = 0; tries < 28; tries++) {
    const tx = pad + Math.random() * (maxX - pad);
    const ty = pad + Math.random() * (maxY - pad);
    const overlapsYes =
      tx < yesLocal.right &&
      tx + btnW > yesLocal.left &&
      ty < yesLocal.bottom &&
      ty + btnH > yesLocal.top;
    if (!overlapsYes) {
      rx = tx;
      ry = ty;
      break;
    }
  }

  btnNo.style.left = `${rx}px`;
  btnNo.style.top = `${ry}px`;

  // Puff of sparkles where it fled from
  const btnRect = btnNo.getBoundingClientRect();
  spawnSparks(btnRect.left + btnRect.width / 2, btnRect.top + btnRect.height / 2, 10, "#ff7fa3");

  // After 9 attempts, surrender into a second secret YES!
  if (state.dodgeCount >= 9) {
    btnNo.style.background = "linear-gradient(135deg, #fff6d1, #f5c76b)";
    btnNo.style.color = "#21102f";
    btnNo.style.borderColor = "#fff6d1";
    btnNo.style.transform = "scale(1) rotate(0deg)";
  }
}

btnNo.addEventListener("pointerenter", (e) => {
  if (e.pointerType === "mouse") dodgeNoButton(e);
});
btnNo.addEventListener("touchstart", (e) => {
  if (state.dodgeCount < 9) dodgeNoButton(e);
}, { passive: false });
btnNo.addEventListener("click", (e) => {
  if (state.dodgeCount < 9) {
    dodgeNoButton(e);
  } else {
    acceptTruce();
  }
});

function acceptTruce() {
  sfxVictory();
  mascotSvg.classList.remove("nervous");
  mascotSvg.classList.add("happy");
  mascotSweat.setAttribute("opacity", "0");
  mascotMouth.setAttribute("d", "M49 65 Q60 77 71 65");
  trickyCommentary.textContent = "YESS!! Best decision of 2026 & 2027 🎉";
  const rect = btnYes.getBoundingClientRect();
  spawnConfettiBurst(rect.left + rect.width / 2, rect.top, 60);
  setTimeout(() => goToStep(4), 900);
}

btnYes.addEventListener("click", acceptTruce);

/* =====================================================================
   CHAPTER 4: TRICKY PEACE OFFERING PICKER
   ===================================================================== */
const treatCards = Array.from(document.querySelectorAll(".treat-card"));
const treatNote = document.getElementById("treatNote");
const btnNoTreat = document.getElementById("btnNoTreat");
const treatDeclineArena = document.getElementById("treatDeclineArena");

const miniNoLabels = [
  "Nothing, I'm still salty",
  "Free snacks though?",
  "Nope, pick a card!",
  "Okay fine, extra snacks!",
];

treatCards.forEach((card) => {
  card.addEventListener("click", () => {
    treatCards.forEach((c) => c.classList.remove("selected"));
    card.classList.add("selected");
    state.chosenTreat = card.dataset.treat;
    treatNote.textContent = `Locked in: ${state.chosenTreat} — screenshot-worthy promise!`;
    const rect = card.getBoundingClientRect();
    spawnSparks(rect.left + rect.width / 2, rect.top + rect.height / 2, 26, "#f5c76b");
    sfxSparkle();
    setTimeout(() => goToStep(5), 850);
  });
});

function dodgeMiniTreatBtn(e) {
  if (state.treatDodgeCount >= 3) {
    // Surrender by picking Coffee & Snacks!
    state.chosenTreat = "Extra Snacks & Coffee Run ☕";
    treatNote.textContent = "Ha! You unlocked the secret Extra Snacks voucher!";
    spawnConfettiBurst(cw * 0.5, ch * 0.65, 42);
    setTimeout(() => goToStep(5), 850);
    return;
  }
  if (e && e.cancelable) e.preventDefault();
  state.treatDodgeCount += 1;
  sfxBoop();
  btnNoTreat.classList.add("is-escaping");
  btnNoTreat.textContent = miniNoLabels[state.treatDodgeCount];

  const arenaRect = treatDeclineArena.getBoundingClientRect();
  const maxX = Math.max(8, arenaRect.width - btnNoTreat.offsetWidth - 8);
  const rx = 8 + Math.random() * (maxX - 8);
  btnNoTreat.style.left = `${rx}px`;
  btnNoTreat.style.top = `${Math.random() > 0.5 ? 6 : 16}px`;
}

btnNoTreat.addEventListener("pointerenter", (e) => {
  if (e.pointerType === "mouse" && state.treatDodgeCount < 3) dodgeMiniTreatBtn(e);
});
btnNoTreat.addEventListener("click", dodgeMiniTreatBtn);

/* =====================================================================
   CHAPTER 5: MINI-GAME — CATCH 5 WISHING STARS
   ===================================================================== */
const minigameBox = document.getElementById("minigameBox");
const minigameOverlay = document.getElementById("minigameOverlay");
const minigameMsg = document.getElementById("minigameMsg");
const startMiniGameBtn = document.getElementById("startMiniGameBtn");
const starProgressBar = document.getElementById("starProgressBar");
const starScore = document.getElementById("starScore");
const minigameFeedback = document.getElementById("minigameFeedback");

function stopMiniGame() {
  state.miniGameActive = false;
  if (state.miniGameTimer) {
    clearInterval(state.miniGameTimer);
    state.miniGameTimer = null;
  }
  minigameBox.querySelectorAll(".game-item").forEach((el) => el.remove());
}

function spawnGameItem() {
  if (!state.miniGameActive) return;
  const isCloud = Math.random() < 0.34;
  const el = document.createElement("button");
  el.type = "button";
  el.className = `game-item${isCloud ? " cloud" : ""}`;
  el.textContent = isCloud ? "⛈️" : Math.random() > 0.3 ? "⭐" : "✨";

  const boxW = minigameBox.clientWidth || 320;
  const boxH = minigameBox.clientHeight || 290;
  let x = 20 + Math.random() * (boxW - 64);
  let y = boxH - 12;
  const vy = 1.2 + Math.random() * 1.1;
  const driftPhase = Math.random() * Math.PI * 2;

  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  minigameBox.appendChild(el);

  let alive = true;
  const move = () => {
    if (!alive || !state.miniGameActive) return;
    y -= vy;
    const dx = Math.sin(y * 0.04 + driftPhase) * 0.7;
    x = Math.max(8, Math.min(boxW - 48, x + dx));
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    if (y < -48) {
      alive = false;
      el.remove();
      return;
    }
    requestAnimationFrame(move);
  };
  requestAnimationFrame(move);

  const handleTap = (ev) => {
    ev.preventDefault();
    if (!alive) return;
    alive = false;
    const r = el.getBoundingClientRect();
    el.remove();

    if (isCloud) {
      state.cloudsPopped += 1;
      sfxPop();
      spawnSparks(r.left + r.width / 2, r.top + r.height / 2, 18, "#c084fc");
      minigameFeedback.textContent = "Poof! Bye bye 2026 drama cloud 💨";
    } else {
      state.starsCaught = Math.min(5, state.starsCaught + 1);
      sfxSparkle();
      spawnSparks(r.left + r.width / 2, r.top + r.height / 2, 24, "#ffd97d");
      starScore.textContent = `${state.starsCaught} / 5`;
      starProgressBar.style.width = `${(state.starsCaught / 5) * 100}%`;
      const praises = [
        "Nice catch! ✨",
        "Ooh good energy!",
        "Keep going!",
        "One more star!!",
        "ALL 5 CAUGHT! Unlocking fireworks…",
      ];
      minigameFeedback.textContent = praises[state.starsCaught - 1];

      if (state.starsCaught >= 5) {
        stopMiniGame();
        sfxVictory();
        spawnFirework(cw * 0.5, ch * 0.35, null, 70);
        minigameMsg.textContent = "2027 wishes unlocked! 🎆";
        startMiniGameBtn.textContent = "Next mini-game →";
        minigameOverlay.classList.remove("hidden");
      }
    }
  };

  el.addEventListener("pointerdown", handleTap);
}

startMiniGameBtn.addEventListener("click", () => {
  if (state.starsCaught >= 5) {
    goToStep(7);
    return;
  }
  minigameOverlay.classList.add("hidden");
  state.miniGameActive = true;
  minigameFeedback.textContent = "Tap the glowing stars!";
  spawnGameItem();
  state.miniGameTimer = setInterval(spawnGameItem, 680);
});

/* =====================================================================
   CHAPTER 6: THREE FIREWORK ROCKETS
   ===================================================================== */
const rocketBtns = Array.from(document.querySelectorAll(".rocket-btn"));
const wishBanners = Array.from(document.querySelectorAll(".wish-banner"));
const rocketsHint = document.getElementById("rocketsHint");
const rocketsNextWrap = document.getElementById("rocketsNextWrap");

rocketBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    const idx = Number(btn.dataset.rocket);
    if (state.rocketsLaunched.has(idx)) return;
    state.rocketsLaunched.add(idx);
    btn.classList.add("launched");
    sfxPop();

    const rect = btn.getBoundingClientRect();
    const targetX = rect.left + rect.width / 2;
    const targetY = Math.max(ch * 0.16, rect.top - 220);

    setTimeout(() => {
      const palettes = [
        ["#fff6d1", "#f5c76b", "#fbbf24", "#e879f9"],
        ["#ffd1dc", "#ff7fa3", "#f5c76b", "#fff"],
        ["#fde68a", "#c084fc", "#f5c76b", "#fff6d1"],
      ];
      spawnFirework(targetX, targetY, palettes[idx], 74);
      wishBanners[idx].classList.add("revealed");
    }, 620);

    if (state.rocketsLaunched.size === 3) {
      rocketsHint.textContent = "All three wishes lit up the sky ✨";
      setTimeout(() => rocketsNextWrap.classList.remove("hidden"), 850);
    } else {
      rocketsHint.textContent = `${3 - state.rocketsLaunched.size} rocket${3 - state.rocketsLaunched.size > 1 ? "s" : ""} left — tap to launch!`;
    }
  });
});

/* =====================================================================
   CHAPTER 7: CONFETTI POPPER & PROMISES
   ===================================================================== */
const popperBtn = document.getElementById("popperBtn");
const popperHint = document.getElementById("popperHint");
const popperNextWrap = document.getElementById("popperNextWrap");
const promiseCards = Array.from(document.querySelectorAll(".promise-card"));

popperBtn.addEventListener("click", () => {
  const rect = popperBtn.getBoundingClientRect();
  popperBtn.classList.remove("pop");
  void popperBtn.offsetWidth;
  popperBtn.classList.add("pop");
  spawnConfettiBurst(rect.left + rect.width / 2, rect.top + 16, 62);

  if (state.promisesShown < 3) {
    state.promisesShown += 1;
    promiseCards.forEach((card, i) => {
      card.classList.remove("shown", "behind-1", "behind-2");
      const diff = state.promisesShown - 1 - i;
      if (diff === 0) card.classList.add("shown");
      else if (diff === 1) card.classList.add("behind-1");
      else if (diff === 2) card.classList.add("behind-2");
    });
  }

  if (state.promisesShown < 3) {
    popperHint.textContent = `Tap again for promise ${state.promisesShown + 1} of 3`;
  } else {
    popperHint.textContent = "Every single one — locked in for 2027 💛";
    popperNextWrap.classList.remove("hidden");
  }
});

/* =====================================================================
   CHAPTER 8: TOAST
   ===================================================================== */
const toastBtn = document.getElementById("toastBtn");
const toastSubtitle = document.getElementById("toastSubtitle");
const toastNextWrap = document.getElementById("toastNextWrap");

toastBtn.addEventListener("click", () => {
  toastBtn.classList.remove("clinked");
  void toastBtn.offsetWidth;
  toastBtn.classList.add("clinked");
  sfxClink();

  const rect = toastBtn.getBoundingClientRect();
  spawnSparks(rect.left + rect.width / 2, rect.top + 38, 34, "#ffe699");

  if (!state.toastDone) {
    state.toastDone = true;
    const who = state.config.to.trim();
    toastSubtitle.textContent = who
      ? `Cheers to 2027, ${who}! May it be our best year yet ✨`
      : "Cheers to 2027! May it be our best year yet ✨";
    setTimeout(() => toastNextWrap.classList.remove("hidden"), 450);
  }
});

/* =====================================================================
   CHAPTER 9: MEMORIES GALLERY & LIGHTBOX (with Next/Prev navigation)
   ===================================================================== */
const lightbox = document.getElementById("lightbox");
const lightboxClose = document.getElementById("lightboxClose");
const lightboxPrev = document.getElementById("lightboxPrev");
const lightboxNext = document.getElementById("lightboxNext");
const lightboxImg = document.getElementById("lightboxImg");
const lightboxVideo = document.getElementById("lightboxVideo");
const lightboxCaption = document.getElementById("lightboxCaption");
const lightboxCount = document.getElementById("lightboxCount");
const memoryCards = Array.from(document.querySelectorAll(".memory-card"));
let currentMediaIdx = 0;
let pausedMusicForVideo = false;

function showLightboxItem(idx) {
  currentMediaIdx = (idx + memoryCards.length) % memoryCards.length;
  const card = memoryCards[currentMediaIdx];
  const type = card.dataset.mediaType;
  const src = card.dataset.mediaSrc;
  const caption = card.dataset.mediaCaption || "";

  lightboxCaption.textContent = caption;
  lightboxCount.textContent = `${currentMediaIdx + 1} / ${memoryCards.length}`;

  if (type === "video") {
    lightboxImg.classList.add("hidden");
    lightboxVideo.classList.toggle("video-bright", src === "memory.mp4");
    lightboxVideo.src = src;
    lightboxVideo.classList.remove("hidden");
    if (music.customAudio && !music.customAudio.paused) {
      music.customAudio.pause();
      pausedMusicForVideo = true;
    }
    lightboxVideo.play().catch(() => {});
  } else {
    lightboxVideo.pause();
    lightboxVideo.removeAttribute("src");
    lightboxVideo.load();
    lightboxVideo.classList.add("hidden");
    if (pausedMusicForVideo && !state.userMuted && music.customAudio) {
      music.customAudio.play().catch(() => {});
      pausedMusicForVideo = false;
    }
    lightboxImg.src = src;
    lightboxImg.classList.remove("hidden");
    sfxSparkle();
  }
  lightbox.classList.remove("hidden");
}

memoryCards.forEach((card, idx) => {
  card.addEventListener("click", () => showLightboxItem(idx));
});

function closeLightbox() {
  lightbox.classList.add("hidden");
  lightboxVideo.pause();
  lightboxVideo.removeAttribute("src");
  lightboxVideo.load();
  if (pausedMusicForVideo && !state.userMuted && music.customAudio) {
    music.customAudio.play().catch(() => {});
    pausedMusicForVideo = false;
  }
}

lightboxPrev.addEventListener("click", (e) => {
  e.stopPropagation();
  showLightboxItem(currentMediaIdx - 1);
});
lightboxNext.addEventListener("click", (e) => {
  e.stopPropagation();
  showLightboxItem(currentMediaIdx + 1);
});
lightboxClose.addEventListener("click", closeLightbox);
lightbox.addEventListener("click", (e) => {
  if (e.target === lightbox) closeLightbox();
});
document.addEventListener("keydown", (e) => {
  if (lightbox.classList.contains("hidden")) return;
  if (e.key === "Escape") closeLightbox();
  if (e.key === "ArrowLeft") showLightboxItem(currentMediaIdx - 1);
  if (e.key === "ArrowRight") showLightboxItem(currentMediaIdx + 1);
});

/* =====================================================================
   CHAPTER 9: FINALE ACTIONS & DOWNLOADABLE TREATY PNG
   ===================================================================== */
document.getElementById("boomBtn").addEventListener("click", () => {
  spawnFirework(cw * (0.2 + Math.random() * 0.6), ch * (0.18 + Math.random() * 0.25), null, 80);
  spawnHeartFirework(cw * 0.5, ch * 0.28);
});

document.getElementById("replayBtn").addEventListener("click", () => {
  // Reset interactive chapters cleanly
  state.lanternReleased = false;
  lanternBtn.classList.remove("released");
  lanternHint.textContent = "Tap the lantern to release it into the sky";
  lanternNextWrap.classList.add("hidden");

  state.dodgeCount = 0;
  dodgeCountNum.textContent = "0";
  btnNo.classList.remove("is-escaping");
  btnNo.removeAttribute("style");
  btnNo.textContent = noLabels[0];
  btnYes.removeAttribute("style");
  trickyCommentary.textContent = commentaries[0];
  mascotSweat.setAttribute("opacity", "0");
  mascotMouth.setAttribute("d", "M51 67 Q60 72 69 67");
  mascotSvg.classList.remove("happy", "nervous");

  state.treatDodgeCount = 0;
  btnNoTreat.classList.remove("is-escaping");
  btnNoTreat.removeAttribute("style");
  btnNoTreat.textContent = miniNoLabels[0];
  treatCards.forEach((c) => c.classList.remove("selected"));

  state.starsCaught = 0;
  state.cloudsPopped = 0;
  starScore.textContent = "0 / 5";
  starProgressBar.style.width = "0%";
  minigameMsg.textContent = "Ready to clear out 2026's bad vibes?";
  startMiniGameBtn.textContent = "Start catching ✨";
  minigameOverlay.classList.remove("hidden");

  state.rocketsLaunched.clear();
  rocketBtns.forEach((b) => b.classList.remove("launched"));
  wishBanners.forEach((w) => w.classList.remove("revealed"));
  rocketsHint.textContent = "Tap each rocket to launch it into the sky";
  rocketsNextWrap.classList.add("hidden");

  state.promisesShown = 0;
  promiseCards.forEach((c) => c.classList.remove("shown", "behind-1", "behind-2"));
  popperHint.textContent = "Tap the popper to reveal promise 1 of 3";
  popperNextWrap.classList.add("hidden");

  state.toastDone = false;
  toastBtn.classList.remove("clinked");
  toastNextWrap.classList.add("hidden");

  quizIdx = 0;
  quizBuilt = false;
  quizNextWrap.classList.add("hidden");
  renderQuizQuestion();

  matchBuilt = false;
  matchPairsFound = 0;
  matchMoves = 0;
  matchNextWrap.classList.add("hidden");
  initMatchGame();

  secretNoteBox.classList.add("hidden");
  document.querySelectorAll(".open-pill").forEach((p) => p.classList.remove("active"));

  goToStep(0);
});

document.getElementById("downloadCardBtn").addEventListener("click", () => {
  const c = document.createElement("canvas");
  c.width = 900;
  c.height = 560;
  const g = c.getContext("2d");

  // Background gradient
  const bg = g.createLinearGradient(0, 0, 900, 560);
  bg.addColorStop(0, "#1d0c38");
  bg.addColorStop(0.55, "#2f1457");
  bg.addColorStop(1, "#120624");
  g.fillStyle = bg;
  g.fillRect(0, 0, 900, 560);

  // Subtle stars
  for (let i = 0; i < 65; i++) {
    g.fillStyle = `rgba(255, 232, 165, ${0.18 + Math.random() * 0.5})`;
    g.beginPath();
    g.arc(Math.random() * 900, Math.random() * 560, 1 + Math.random() * 2, 0, Math.PI * 2);
    g.fill();
  }

  // Gold border
  g.strokeStyle = "#f5c76b";
  g.lineWidth = 3;
  g.strokeRect(28, 28, 844, 504);
  g.strokeStyle = "rgba(245,199,107,0.35)";
  g.lineWidth = 1;
  g.strokeRect(40, 40, 820, 480);

  // Header
  g.textAlign = "center";
  g.fillStyle = "#f5c76b";
  g.font = "bold 18px sans-serif";
  g.fillText("✦  HAPPY NEW YEAR 2027  ✦", 450, 96);

  g.fillStyle = "#fff6d1";
  g.font = "italic bold 44px Georgia, serif";
  g.fillText("Official Peace Treaty", 450, 156);

  // Rows
  const drawField = (label, value, x, y, color = "#ffffff") => {
    g.textAlign = "center";
    g.fillStyle = "rgba(242,232,255,0.6)";
    g.font = "bold 14px sans-serif";
    g.fillText(label.toUpperCase(), x, y);
    g.fillStyle = color;
    g.font = "bold 26px sans-serif";
    g.fillText(value, x, y + 34);
  };

  const hasTo = Boolean(state.config.to.trim());
  const hasFrom = Boolean(state.config.from.trim());
  const offerY = hasTo || hasFrom ? 300 : 225;

  if (hasTo && hasFrom) {
    drawField("Forgiven By", state.config.to.trim(), 260, 230);
    drawField("Owed By", state.config.from.trim(), 640, 230);
  } else if (hasTo) {
    drawField("Forgiven By", state.config.to.trim(), 450, 230);
  } else if (hasFrom) {
    drawField("Owed By", state.config.from.trim(), 450, 230);
  }

  g.fillStyle = "rgba(245,199,107,0.14)";
  g.fillRect(140, offerY, 620, 86);
  g.strokeStyle = "rgba(245,199,107,0.45)";
  g.strokeRect(140, offerY, 620, 86);
  drawField("Peace Offering Locked In", state.chosenTreat, 450, offerY + 30, "#fff4c4");

  drawField('Times "No" Ran Away', String(state.dodgeCount + state.treatDodgeCount), 260, offerY + 125);
  drawField("Drama Clouds Popped", String(state.cloudsPopped), 640, offerY + 125);

  g.fillStyle = "#f5c76b";
  g.font = "italic 18px Georgia, serif";
  g.fillText("Status: Officially Cool Again ✨", 450, 498);

  const link = document.createElement("a");
  const slug = state.config.to.toLowerCase().replace(/[^a-z0-9]/g, "");
  link.download = slug ? `2027-peace-treaty-${slug}.png` : "2027-peace-treaty.png";
  link.href = c.toDataURL("image/png");
  link.click();
  sfxSparkle();
});

/* =====================================================================
   LIVE 2027 COUNTDOWN
   ===================================================================== */
const countdownTimeEl = document.getElementById("countdownTime");
function updateCountdown() {
  const target = new Date("2027-01-01T00:00:00").getTime();
  const diff = target - Date.now();
  if (diff <= 0) {
    countdownTimeEl.textContent = "HAPPY 2027! ✨";
    return;
  }
  const hrs = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  const pad = (n) => String(n).padStart(2, "0");
  countdownTimeEl.textContent = `${pad(hrs)}h : ${pad(mins)}m : ${pad(secs)}s`;
}
updateCountdown();
setInterval(updateCountdown, 1000);

/* =====================================================================
   CHAPTER 5: FUN QUICK QUIZ
   ===================================================================== */
const QUIZ_QUESTIONS = [
  {
    q: "Who actually has the better filter coffee taste?",
    options: [
      { text: "Aasiya (obviously)", ok: true, msg: "Correct!! Zero arguing with the coffee expert ☕" },
      { text: "Hafiz", ok: false, msg: "Bold guess… try the obvious one 😂" },
      { text: "The white cat", ok: false, msg: "The cat only approves forced cuddles 🐾" },
      { text: "Neither", ok: false, msg: "Blasphemy! Pick again!" },
    ],
  },
  {
    q: "Official caption of that heart-filter video of us?",
    options: [
      { text: "Do bhai dono tabahi!! 😂", ok: true, msg: "10/10 memory unlocked! Iconic clip 🔥" },
      { text: "Two serious adults", ok: false, msg: "Literally zero evidence of that." },
      { text: "Cooking tutorial", ok: false, msg: "Nope, only lip gloss was involved 💄" },
      { text: "Quiet study session", ok: false, msg: "Nice try — pick the chaotic one!" },
    ],
  },
  {
    q: "Who's banned from staying mad in 2027?",
    options: [
      { text: "Both of us (mostly Hafiz)", ok: true, msg: "Deal sealed! Good vibes only in 2027 ✨" },
      { text: "Just the cat", ok: false, msg: "The cat didn't even start it! 🐾" },
      { text: "Staying mad forever", ok: false, msg: "Declined! That option is illegal here 😌" },
      { text: "Ask me in 2028", ok: false, msg: "Way too long — pick the first one!" },
    ],
  },
];

const quizProgress = document.getElementById("quizProgress");
const quizQuestion = document.getElementById("quizQuestion");
const quizOptions = document.getElementById("quizOptions");
const quizFeedback = document.getElementById("quizFeedback");
const quizNextWrap = document.getElementById("quizNextWrap");
let quizIdx = 0;
let quizBuilt = false;

function renderQuizQuestion() {
  const item = QUIZ_QUESTIONS[quizIdx];
  quizProgress.textContent = `Question ${quizIdx + 1} of ${QUIZ_QUESTIONS.length}`;
  quizQuestion.textContent = item.q;
  quizFeedback.textContent = "Pick the right one ✨";
  quizOptions.innerHTML = "";

  item.options.forEach((opt) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "quiz-opt";
    btn.textContent = opt.text;
    btn.addEventListener("click", () => {
      if (opt.ok) {
        btn.classList.add("correct");
        quizFeedback.textContent = opt.msg;
        sfxSparkle();
        const r = btn.getBoundingClientRect();
        spawnSparks(r.left + r.width / 2, r.top + r.height / 2, 24, "#ffd97d");
        Array.from(quizOptions.children).forEach((b) => (b.disabled = true));

        setTimeout(() => {
          if (quizIdx < QUIZ_QUESTIONS.length - 1) {
            quizIdx += 1;
            renderQuizQuestion();
          } else {
            quizProgress.textContent = "3 / 3 · Nailed it! 🏆";
            quizFeedback.textContent = "100% certified icon behavior ✨";
            spawnConfettiBurst(cw * 0.5, ch * 0.45, 50);
            quizNextWrap.classList.remove("hidden");
          }
        }, 900);
      } else {
        btn.classList.remove("wrong");
        void btn.offsetWidth;
        btn.classList.add("wrong");
        quizFeedback.textContent = opt.msg;
        sfxBoop();
      }
    });
    quizOptions.appendChild(btn);
  });
}

/* =====================================================================
   CHAPTER 7: MINI-GAME 2 — MEMORY MATCH (4 PAIRS)
   ===================================================================== */
const matchGrid = document.getElementById("matchGrid");
const matchPairsEl = document.getElementById("matchPairs");
const matchMovesEl = document.getElementById("matchMoves");
const matchFeedback = document.getElementById("matchFeedback");
const matchNextWrap = document.getElementById("matchNextWrap");

const MATCH_SYMBOLS = [
  { id: "coffee", emoji: "☕", label: "Coffee" },
  { id: "cat", emoji: "🐾", label: "Fluffy" },
  { id: "gloss", emoji: "💄", label: "Gloss" },
  { id: "spark", emoji: "✨", label: "2027" },
];

let matchBuilt = false;
let flippedCards = [];
let matchLock = false;
let matchPairsFound = 0;
let matchMoves = 0;

function initMatchGame() {
  matchBuilt = true;
  flippedCards = [];
  matchLock = false;
  matchPairsFound = 0;
  matchMoves = 0;
  matchPairsEl.textContent = "0 / 4";
  matchMovesEl.textContent = "0";
  matchFeedback.textContent = "Tap any card to start flipping ✨";
  matchNextWrap.classList.add("hidden");

  const deck = [...MATCH_SYMBOLS, ...MATCH_SYMBOLS]
    .sort(() => Math.random() - 0.5);

  matchGrid.innerHTML = "";
  deck.forEach((sym) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "match-card";
    card.dataset.sym = sym.id;
    card.innerHTML = `
      <span class="match-face match-front">✦</span>
      <span class="match-face match-back">
        <span class="match-emoji">${sym.emoji}</span>
        <span class="match-lbl">${sym.label}</span>
      </span>
    `;
    card.addEventListener("click", () => handleMatchFlip(card));
    matchGrid.appendChild(card);
  });
}

function handleMatchFlip(card) {
  if (matchLock || card.classList.contains("flipped") || card.classList.contains("matched")) return;
  card.classList.add("flipped");
  sfxBoop();
  flippedCards.push(card);

  if (flippedCards.length < 2) return;
  matchMoves += 1;
  matchMovesEl.textContent = String(matchMoves);
  const [a, b] = flippedCards;
  matchLock = true;

  if (a.dataset.sym === b.dataset.sym) {
    a.classList.add("matched");
    b.classList.add("matched");
    flippedCards = [];
    matchLock = false;
    matchPairsFound += 1;
    matchPairsEl.textContent = `${matchPairsFound} / 4`;
    sfxSparkle();
    const r = b.getBoundingClientRect();
    spawnSparks(r.left + r.width / 2, r.top + r.height / 2, 20, "#f5c76b");

    if (matchPairsFound === 4) {
      matchFeedback.textContent = `ALL MATCHED in ${matchMoves} moves!! 🎉`;
      spawnConfettiBurst(cw * 0.5, ch * 0.5, 58);
      matchNextWrap.classList.remove("hidden");
    } else {
      matchFeedback.textContent = "Matched! Keep going ✨";
    }
  } else {
    matchFeedback.textContent = "Nope — try again! 😄";
    setTimeout(() => {
      a.classList.remove("flipped");
      b.classList.remove("flipped");
      flippedCards = [];
      matchLock = false;
    }, 680);
  }
}

/* =====================================================================
   CHAPTER 12: SECRET "OPEN WHEN…" NOTES
   ===================================================================== */
const SECRET_NOTES = {
  upset:
    "Stop scrolling and text or call me right away. Zero ego, zero excuses — I care way too much to leave things weird.",
  rough:
    "Take a deep breath. Remember the cat, good filter coffee, and that golden sunset glow. You've got way brighter days ahead in 2027.",
  laugh:
    "Just picture me sitting completely still in the car letting you put lip gloss on me. Instant mood lift 😂",
};
const secretNoteBox = document.getElementById("secretNoteBox");
const secretNoteText = document.getElementById("secretNoteText");

document.querySelectorAll(".open-pill").forEach((pill) => {
  pill.addEventListener("click", () => {
    document.querySelectorAll(".open-pill").forEach((p) => p.classList.remove("active"));
    pill.classList.add("active");
    secretNoteText.textContent = SECRET_NOTES[pill.dataset.note] || "";
    secretNoteBox.classList.remove("hidden");
    sfxSparkle();
    const r = pill.getBoundingClientRect();
    spawnSparks(r.left + r.width / 2, r.top + r.height / 2, 16, "#ffd97d");
  });
});

/* =====================================================================
   INIT
   ===================================================================== */
loadConfigFromUrl();
buildProgressDots();
applyConfigToDOM();
goToStep(0);
