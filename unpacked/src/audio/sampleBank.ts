import { SampleDef } from './types';

export const BUILTIN_SAMPLES: SampleDef[] = [
  // Kicks (16)
  { id: 'bd-909', name: '909 Club Kick', shortName: '909 BD', category: 'kick', kit: '909 Club' },
  { id: 'bd-808', name: '808 Sub Boom', shortName: '808 BD', category: 'kick', kit: 'Analog' },
  { id: 'bd-606', name: '606 Punch Kick', shortName: '606 BD', category: 'kick', kit: 'TR-606' },
  { id: 'bd-707', name: '707 Tight Kick', shortName: '707 BD', category: 'kick', kit: 'TR-707' },
  { id: 'bd-djembe', name: 'Djembe Bass Doum', shortName: 'DJM BD', category: 'kick', kit: 'Hand Drum' },
  { id: 'bd-electribe', name: 'Punchy Tech Kick', shortName: 'TCH BD', category: 'kick', kit: 'Analog' },
  { id: 'bd-industrial', name: 'Industrial Rumble', shortName: 'IND BD', category: 'kick', kit: 'Lo-Fi' },
  { id: 'bd-chip', name: '8-Bit Game Kick', shortName: '8BT BD', category: 'kick', kit: 'Chiptune' },
  { id: 'bd-phonk', name: 'Phonk Clip Kick', shortName: 'PHK BD', category: 'kick', kit: 'Phonk' },
  { id: 'bd-hardtech', name: 'Hard Techno Rumble', shortName: 'HTK BD', category: 'kick', kit: 'Hard Tech' },
  { id: 'bd-drill', name: 'UK Drill Heavy 808', shortName: 'DRL BD', category: 'kick', kit: 'Drill' },
  { id: 'bd-afro', name: 'Amapiano Punch Kick', shortName: 'AMP BD', category: 'kick', kit: 'Amapiano' },
  { id: 'bd-hyper', name: 'Hyperpop Smash Kick', shortName: 'HYP BD', category: 'kick', kit: 'Hyperpop' },
  { id: 'bd-dnb', name: 'DnB Tight Punch', shortName: 'DNB BD', category: 'kick', kit: 'DnB' },
  { id: 'bd-house', name: 'Tech House Slap Kick', shortName: 'THS BD', category: 'kick', kit: 'Tech House' },
  { id: 'bd-jersey', name: 'Jersey Bounce Kick', shortName: 'JRS BD', category: 'kick', kit: 'Jersey' },

  // Snares (16)
  { id: 'sd-909', name: '909 Snappy Snare', shortName: '909 SD', category: 'snare', kit: '909 Club' },
  { id: 'sd-analog', name: 'Analog Warm Snare', shortName: 'ANL SD', category: 'snare', kit: 'Analog' },
  { id: 'sd-606', name: '606 Crisp Snare', shortName: '606 SD', category: 'snare', kit: 'TR-606' },
  { id: 'sd-707', name: '707 Gated Snare', shortName: '707 SD', category: 'snare', kit: 'TR-707' },
  { id: 'sd-cajon', name: 'Cajon Slap Snare', shortName: 'CJN SD', category: 'snare', kit: 'Hand Drum' },
  { id: 'sd-rim', name: 'Tight Rimshot', shortName: 'RIM SD', category: 'snare', kit: '909 Club' },
  { id: 'sd-break', name: 'Crunch Break Snare', shortName: 'BRK SD', category: 'snare', kit: 'Lo-Fi' },
  { id: 'sd-vinyl', name: 'Crisp Vinyl Snare', shortName: 'VNL SD', category: 'snare', kit: 'Lo-Fi' },
  { id: 'sd-trap', name: 'Modern Trap Snare', shortName: 'TRP SD', category: 'snare', kit: 'Trap' },
  { id: 'sd-drill', name: 'UK Drill Snap Snare', shortName: 'DRL SD', category: 'snare', kit: 'Drill' },
  { id: 'sd-phonk', name: 'Memphis Phonk Snare', shortName: 'PHK SD', category: 'snare', kit: 'Phonk' },
  { id: 'sd-dnb', name: 'Neuro Crack Snare', shortName: 'DNB SD', category: 'snare', kit: 'DnB' },
  { id: 'sd-hyper', name: 'Hyperpop Clang Snare', shortName: 'HYP SD', category: 'snare', kit: 'Hyperpop' },
  { id: 'sd-techhouse', name: 'Tech House Snappy', shortName: 'THS SD', category: 'snare', kit: 'Tech House' },
  { id: 'sd-reggaeton', name: 'DemBow Crisp Snare', shortName: 'DMB SD', category: 'snare', kit: 'Urbano' },
  { id: 'sd-amapiano', name: 'Amapiano Rim Snare', shortName: 'AMP SD', category: 'snare', kit: 'Amapiano' },

  // Claps (12)
  { id: 'cp-909', name: '909 Hand Clap', shortName: '909 CP', category: 'clap', kit: '909 Club' },
  { id: 'cp-707', name: '707 Crisp Clap', shortName: '707 CP', category: 'clap', kit: 'TR-707' },
  { id: 'cp-electro', name: 'Electro Dry Clap', shortName: 'ELC CP', category: 'clap', kit: 'Analog' },
  { id: 'cp-snap', name: 'Crisp Finger Snap', shortName: 'SNP CP', category: 'clap', kit: 'FM/Glitch' },
  { id: 'cp-noise', name: 'Industrial Clap', shortName: 'IND CP', category: 'clap', kit: 'Lo-Fi' },
  { id: 'cp-wood', name: 'Double Wood Snap', shortName: 'WOD CP', category: 'clap', kit: 'Chiptune' },
  { id: 'cp-trap', name: 'Wide Trap Clap', shortName: 'TRP CP', category: 'clap', kit: 'Trap' },
  { id: 'cp-techhouse', name: 'Tech House Slap', shortName: 'THS CP', category: 'clap', kit: 'Tech House' },
  { id: 'cp-hyper', name: 'Hyperpop Bit Clap', shortName: 'HYP CP', category: 'clap', kit: 'Hyperpop' },
  { id: 'cp-phonk', name: 'Memphis Dusty Clap', shortName: 'PHK CP', category: 'clap', kit: 'Phonk' },
  { id: 'cp-jersey', name: 'Jersey Tight Clap', shortName: 'JRS CP', category: 'clap', kit: 'Jersey' },
  { id: 'cp-reverb', name: 'Melodic Stadium Clap', shortName: 'MLD CP', category: 'clap', kit: 'Melodic' },

  // Closed Hats (13)
  { id: 'ch-909', name: '909 Metallic Hat', shortName: '909 CH', category: 'closedHat', kit: '909 Club' },
  { id: 'ch-808', name: '808 Sizzle Hat', shortName: '808 CH', category: 'closedHat', kit: 'Analog' },
  { id: 'ch-606', name: '606 Brushed Hat', shortName: '606 CH', category: 'closedHat', kit: 'TR-606' },
  { id: 'ch-shaker', name: 'Analog Shaker', shortName: 'SHK CH', category: 'closedHat', kit: 'Analog' },
  { id: 'ch-glitch', name: 'FM Tick Hat', shortName: 'FM  CH', category: 'closedHat', kit: 'FM/Glitch' },
  { id: 'ch-tamb', name: 'Bright Tambourine', shortName: 'TMB CH', category: 'closedHat', kit: '909 Club' },
  { id: 'ch-trap', name: 'Modern Trap Tick', shortName: 'TRP CH', category: 'closedHat', kit: 'Trap' },
  { id: 'ch-drill', name: 'Drill Razor Hat', shortName: 'DRL CH', category: 'closedHat', kit: 'Drill' },
  { id: 'ch-techhouse', name: 'Tech House Crispy', shortName: 'THS CH', category: 'closedHat', kit: 'Tech House' },
  { id: 'ch-amapiano', name: 'Amapiano Shaker Brush', shortName: 'AMP CH', category: 'closedHat', kit: 'Amapiano' },
  { id: 'ch-dnb', name: 'DnB Fast Break Hat', shortName: 'DNB CH', category: 'closedHat', kit: 'DnB' },
  { id: 'ch-phonk', name: 'Memphis Dusty Hat', shortName: 'PHK CH', category: 'closedHat', kit: 'Phonk' },
  { id: 'ch-hyper', name: 'Hyperpop Glass Tick', shortName: 'HYP CH', category: 'closedHat', kit: 'Hyperpop' },

  // Open Hats (10)
  { id: 'oh-909', name: '909 Open Hat', shortName: '909 OH', category: 'openHat', kit: '909 Club' },
  { id: 'oh-808', name: '808 Airy Hat', shortName: '808 OH', category: 'openHat', kit: 'Analog' },
  { id: 'oh-606', name: '606 Sizzle Open', shortName: '606 OH', category: 'openHat', kit: 'TR-606' },
  { id: 'oh-ride', name: 'Ride Bell Ping', shortName: 'RDE OH', category: 'openHat', kit: '909 Club' },
  { id: 'oh-crash', name: 'Electro Crash', shortName: 'CRS OH', category: 'openHat', kit: 'Analog' },
  { id: 'oh-trap', name: 'Trap Short Open', shortName: 'TRP OH', category: 'openHat', kit: 'Trap' },
  { id: 'oh-techhouse', name: 'Tech House Open', shortName: 'THS OH', category: 'openHat', kit: 'Tech House' },
  { id: 'oh-dnb', name: 'DnB Splash Cymbal', shortName: 'DNB OH', category: 'openHat', kit: 'DnB' },
  { id: 'oh-amapiano', name: 'Amapiano Shimmer', shortName: 'AMP OH', category: 'openHat', kit: 'Amapiano' },
  { id: 'oh-hyper', name: 'Hyperpop White Hat', shortName: 'HYP OH', category: 'openHat', kit: 'Hyperpop' },

  // Toms / Log Drums (14)
  { id: 'tm-low', name: 'Analog Low Tom', shortName: 'LOW TM', category: 'tom', kit: 'Analog' },
  { id: 'tm-mid', name: 'Punchy Mid Tom', shortName: 'MID TM', category: 'tom', kit: '909 Club' },
  { id: 'tm-606', name: '606 Analog Tom', shortName: '606 TM', category: 'tom', kit: 'TR-606' },
  { id: 'tm-conga', name: 'Woody Conga', shortName: 'CNG TM', category: 'tom', kit: 'Hand Drum' },
  { id: 'tm-bongo', name: 'Tuned Bongo', shortName: 'BNG TM', category: 'tom', kit: 'Hand Drum' },
  { id: 'tm-darbuka', name: 'Darbuka Tek Slap', shortName: 'DRB TM', category: 'tom', kit: 'Hand Drum' },
  { id: 'tm-chip', name: 'Arcade Tom Drop', shortName: 'ARC TM', category: 'tom', kit: 'Chiptune' },
  { id: 'tm-logdrum', name: 'Amapiano Log Drum', shortName: 'LOG TM', category: 'tom', kit: 'Amapiano' },
  { id: 'tm-loghi', name: 'Amapiano Log Slap', shortName: 'LGH TM', category: 'tom', kit: 'Amapiano' },
  { id: 'tm-timbale', name: 'Urbano Timbale Pop', shortName: 'TMB TM', category: 'tom', kit: 'Urbano' },
  { id: 'tm-808hi', name: '808 High Pitch Tom', shortName: '8HI TM', category: 'tom', kit: 'Trap' },
  { id: 'tm-tabla', name: 'Organic Tabla Tuned', shortName: 'TBL TM', category: 'tom', kit: 'Hand Drum' },
  { id: 'tm-synth', name: 'Retrowave Gate Tom', shortName: 'SYN TM', category: 'tom', kit: 'Melodic' },
  { id: 'tm-subdrop', name: 'Modern Sub Tom Drop', shortName: 'DRP TM', category: 'tom', kit: 'DnB' },

  // Perc (16)
  { id: 'pc-cowbell', name: '808 Cowbell', shortName: 'COW PC', category: 'perc', kit: 'Analog' },
  { id: 'pc-agogo', name: '727 Latin Agogo', shortName: 'AGG PC', category: 'perc', kit: 'TR-707' },
  { id: 'pc-kalimba', name: 'Hand Kalimba Pluck', shortName: 'KLM PC', category: 'perc', kit: 'Hand Drum' },
  { id: 'pc-zap', name: 'Electro Laser Zap', shortName: 'ZAP PC', category: 'perc', kit: 'FM/Glitch' },
  { id: 'pc-fm', name: 'Metallic FM Bell', shortName: 'FMB PC', category: 'perc', kit: 'FM/Glitch' },
  { id: 'pc-clave', name: 'Resonant Clave', shortName: 'CLV PC', category: 'perc', kit: '909 Club' },
  { id: 'pc-robot', name: 'Robot Glitch Blip', shortName: 'RBT PC', category: 'perc', kit: 'Chiptune' },
  { id: 'pc-wood', name: 'Hollow Woodblock', shortName: 'WDB PC', category: 'perc', kit: 'Analog' },
  { id: 'pc-phonk', name: 'Phonk Drift Cowbell', shortName: 'PHK PC', category: 'perc', kit: 'Phonk' },
  { id: 'pc-bed', name: 'Jersey Bed Squeak', shortName: 'SQK PC', category: 'perc', kit: 'Jersey' },
  { id: 'pc-glass', name: 'Hyperpop Glass Bell', shortName: 'GLS PC', category: 'perc', kit: 'Hyperpop' },
  { id: 'pc-shaker8', name: 'House Maraca Accent', shortName: 'MRC PC', category: 'perc', kit: 'Tech House' },
  { id: 'pc-guiro', name: 'Latin Guiro Scrape', shortName: 'GUI PC', category: 'perc', kit: 'Urbano' },
  { id: 'pc-triangle', name: 'Trap Bright Triangle', shortName: 'TRI PC', category: 'perc', kit: 'Trap' },
  { id: 'pc-rimdrill', name: 'Drill Counter Rim', shortName: 'DRM PC', category: 'perc', kit: 'Drill' },
  { id: 'pc-metal', name: 'Hard Tech Clang', shortName: 'CLG PC', category: 'perc', kit: 'Hard Tech' },

  // Synth / Stabs (13)
  { id: 'sy-dub', name: 'Dub Minor Chord', shortName: 'DUB SY', category: 'synth', kit: 'Analog' },
  { id: 'sy-acid', name: '303 Acid Blip', shortName: 'ACD SY', category: 'synth', kit: 'FM/Glitch' },
  { id: 'sy-sub', name: 'Clean Sub Bass', shortName: 'SUB SY', category: 'synth', kit: '909 Club' },
  { id: 'sy-noise', name: 'Noise Sweep Hit', shortName: 'SWP SY', category: 'synth', kit: 'Lo-Fi' },
  { id: 'sy-hoover', name: 'Rave Hoover Stab', shortName: 'HVR SY', category: 'synth', kit: '909 Club' },
  { id: 'sy-arp', name: 'Chiptune Arp Hit', shortName: 'ARP SY', category: 'synth', kit: 'Chiptune' },
  { id: 'sy-808glide', name: 'Drill 808 Glide Bass', shortName: 'GLD SY', category: 'synth', kit: 'Drill' },
  { id: 'sy-reese', name: 'DnB Neuro Reese Bass', shortName: 'RES SY', category: 'synth', kit: 'DnB' },
  { id: 'sy-amapiano', name: 'Amapiano Sub Log', shortName: 'AMP SY', category: 'synth', kit: 'Amapiano' },
  { id: 'sy-hyper', name: 'Hyperpop Supersaw', shortName: 'HYP SY', category: 'synth', kit: 'Hyperpop' },
  { id: 'sy-melodic', name: 'Melodic Techno Pluck', shortName: 'MLD SY', category: 'synth', kit: 'Melodic' },
  { id: 'sy-phonk', name: 'Phonk Dark Brass', shortName: 'PHK SY', category: 'synth', kit: 'Phonk' },
  { id: 'sy-techstab', name: 'Tech House Minor Stab', shortName: 'THS SY', category: 'synth', kit: 'Tech House' },
];

// Deterministic pseudo-random generator for reproducible crisp metallic noise textures
function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function makeBuffer(ctx: BaseAudioContext, durationSec: number, render: (data: Float32Array, sr: number) => void): AudioBuffer {
  const sr = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sr * durationSec));
  const buf = ctx.createBuffer(1, length, sr);
  const data = buf.getChannelData(0);
  render(data, sr);

  // Remove subtle DC offset from asymmetric waveforms
  let sum = 0;
  for (let i = 0; i < length; i++) sum += data[i];
  const dc = sum / length;
  if (Math.abs(dc) > 0.002) {
    for (let i = 0; i < length; i++) data[i] -= dc;
  }

  // Micro fade-in only if initial sample is non-zero (prevents square/noise attack click without dulling kicks)
  if (length > 16 && Math.abs(data[0]) > 0.025) {
    const fadeIn = Math.min(length, Math.floor(sr * 0.001));
    for (let i = 0; i < fadeIn; i++) {
      data[i] *= i / fadeIn;
    }
  }

  // Guaranteed tail fade-out so buffer truncation never produces a pop
  const fadeOut = Math.min(length, Math.floor(sr * 0.006));
  for (let i = 0; i < fadeOut; i++) {
    const idx = length - 1 - i;
    data[idx] *= i / fadeOut;
  }

  // Normalize gently so peak stays safe around 0.92
  let peak = 0;
  for (let i = 0; i < length; i++) {
    const a = Math.abs(data[i]);
    if (a > peak) peak = a;
  }
  if (peak > 0.92) {
    const scale = 0.92 / peak;
    for (let i = 0; i < length; i++) data[i] *= scale;
  }
  return buf;
}

// Simple 1-pole state-variable / biquad-style offline filter helper
function applyHighPass(data: Float32Array, sr: number, cutoffHz: number) {
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / sr;
  const alpha = rc / (rc + dt);
  let prevIn = 0;
  let prevOut = 0;
  for (let i = 0; i < data.length; i++) {
    const x = data[i];
    const y = alpha * (prevOut + x - prevIn);
    prevIn = x;
    prevOut = y;
    data[i] = y;
  }
}

function applyLowPass(data: Float32Array, sr: number, cutoffHz: number) {
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / sr;
  const alpha = dt / (rc + dt);
  let prev = 0;
  for (let i = 0; i < data.length; i++) {
    prev = prev + alpha * (data[i] - prev);
    data[i] = prev;
  }
}

function synthesizeMetallicCluster(t: number, baseFreq: number): number {
  const ratios = [1.0, 1.483, 1.932, 2.546, 3.162, 4.087];
  let sum = 0;
  for (let r = 0; r < ratios.length; r++) {
    const f = baseFreq * ratios[r];
    sum += Math.sin(2 * Math.PI * f * t) > 0 ? 1 : -1;
  }
  return sum / ratios.length;
}

export function buildSampleBank(ctx: BaseAudioContext): Map<string, AudioBuffer> {
  const bank = new Map<string, AudioBuffer>();

  // --- KICKS ---
  bank.set('bd-909', makeBuffer(ctx, 0.52, (data, sr) => {
    const rand = createRng(101);
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const pitchEnv = 47 + 165 * Math.exp(-t * 36);
      phase += (2 * Math.PI * pitchEnv) / sr;
      const body = Math.sin(phase) * Math.exp(-t * 7.2);
      const click = (Math.sin(2 * Math.PI * 1900 * t) * 0.4 + (rand() * 2 - 1) * 0.25) * Math.exp(-t * 280);
      data[i] = Math.tanh((body + click) * 1.35);
    }
  }));

  bank.set('bd-808', makeBuffer(ctx, 0.85, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 38 + 85 * Math.exp(-t * 28);
      phase += (2 * Math.PI * freq) / sr;
      const amp = Math.exp(-t * 3.4);
      const click = Math.sin(2 * Math.PI * 950 * t) * Math.exp(-t * 340) * 0.25;
      data[i] = Math.tanh((Math.sin(phase) * amp + click) * 1.15);
    }
  }));

  bank.set('bd-electribe', makeBuffer(ctx, 0.45, (data, sr) => {
    const rand = createRng(103);
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 52 + 210 * Math.exp(-t * 48);
      phase += (2 * Math.PI * freq) / sr;
      const body = Math.sin(phase) * Math.exp(-t * 9.5);
      const snap = (rand() * 2 - 1) * Math.exp(-t * 240) * 0.45;
      data[i] = Math.tanh((body * 1.4 + snap) * 1.2);
    }
  }));

  bank.set('bd-industrial', makeBuffer(ctx, 0.65, (data, sr) => {
    const rand = createRng(104);
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 44 + 140 * Math.exp(-t * 30);
      phase += (2 * Math.PI * freq) / sr;
      const sub = Math.sin(phase) * Math.exp(-t * 5.2);
      const grit = Math.tanh(sub * 3.2) * 0.75;
      const rumble = (rand() * 2 - 1) * Math.exp(-t * 8) * 0.22;
      data[i] = Math.tanh(grit + rumble);
    }
    applyLowPass(data, sr, 4200);
  }));

  // --- SNARES ---
  bank.set('sd-909', makeBuffer(ctx, 0.34, (data, sr) => {
    const rand = createRng(201);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const tone1 = Math.sin(2 * Math.PI * (182 + 80 * Math.exp(-t * 60)) * t) * Math.exp(-t * 22);
      const tone2 = Math.sin(2 * Math.PI * 338 * t) * Math.exp(-t * 28);
      const noise = (rand() * 2 - 1) * Math.exp(-t * 13.5);
      data[i] = (tone1 * 0.5 + tone2 * 0.3 + noise * 0.75);
    }
    applyHighPass(data, sr, 130);
  }));

  bank.set('sd-analog', makeBuffer(ctx, 0.28, (data, sr) => {
    const rand = createRng(202);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const body = Math.sin(2 * Math.PI * (165 + 90 * Math.exp(-t * 75)) * t) * Math.exp(-t * 20);
      const noise = (rand() * 2 - 1) * Math.exp(-t * 17);
      data[i] = Math.tanh(body * 0.7 + noise * 0.65);
    }
    applyLowPass(data, sr, 8500);
  }));

  bank.set('sd-rim', makeBuffer(ctx, 0.14, (data, sr) => {
    const rand = createRng(203);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const osc1 = Math.sin(2 * Math.PI * 465 * t) * Math.exp(-t * 45);
      const osc2 = Math.sin(2 * Math.PI * 1680 * t) * Math.exp(-t * 65);
      const click = (rand() * 2 - 1) * Math.exp(-t * 140) * 0.35;
      data[i] = Math.tanh((osc1 * 0.75 + osc2 * 0.45 + click) * 1.4);
    }
  }));

  bank.set('sd-break', makeBuffer(ctx, 0.38, (data, sr) => {
    const rand = createRng(204);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const punch = Math.sin(2 * Math.PI * (210 + 130 * Math.exp(-t * 85)) * t) * Math.exp(-t * 19);
      const snare = (rand() * 2 - 1) * Math.exp(-t * 11);
      data[i] = Math.tanh((punch * 0.8 + snare * 0.85) * 1.5);
    }
    applyHighPass(data, sr, 180);
    applyLowPass(data, sr, 7200);
  }));

  // --- CLAPS ---
  bank.set('cp-909', makeBuffer(ctx, 0.36, (data, sr) => {
    const rand = createRng(301);
    const bursts = [0, 0.011, 0.022, 0.034];
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      let env = 0;
      for (const b of bursts) {
        if (t >= b) env += Math.exp(-(t - b) * 180);
      }
      if (t >= 0.034) env += Math.exp(-(t - 0.034) * 13) * 0.8;
      data[i] = (rand() * 2 - 1) * Math.min(1.5, env);
    }
    applyHighPass(data, sr, 650);
    applyLowPass(data, sr, 5200);
  }));

  bank.set('cp-electro', makeBuffer(ctx, 0.22, (data, sr) => {
    const rand = createRng(302);
    const bursts = [0, 0.008, 0.017];
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      let env = 0;
      for (const b of bursts) {
        if (t >= b) env += Math.exp(-(t - b) * 240);
      }
      if (t >= 0.018) env += Math.exp(-(t - 0.018) * 22) * 0.65;
      data[i] = Math.tanh((rand() * 2 - 1) * env * 1.2);
    }
    applyHighPass(data, sr, 850);
    applyLowPass(data, sr, 6500);
  }));

  bank.set('cp-snap', makeBuffer(ctx, 0.12, (data, sr) => {
    const rand = createRng(303);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const body = Math.sin(2 * Math.PI * (1200 + 800 * Math.exp(-t * 150)) * t) * Math.exp(-t * 60);
      const air = (rand() * 2 - 1) * Math.exp(-t * 50) * 0.55;
      data[i] = body * 0.7 + air;
    }
    applyHighPass(data, sr, 500);
  }));

  bank.set('cp-noise', makeBuffer(ctx, 0.45, (data, sr) => {
    const rand = createRng(304);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const env = Math.exp(-t * 9.5) * (t < 0.025 ? (0.5 + 0.5 * Math.sin(t * 900)) : 1);
      data[i] = Math.tanh((rand() * 2 - 1) * env * 1.8);
    }
    applyHighPass(data, sr, 420);
    applyLowPass(data, sr, 4800);
  }));

  // --- CLOSED HATS ---
  bank.set('ch-909', makeBuffer(ctx, 0.11, (data, sr) => {
    const rand = createRng(401);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const metal = synthesizeMetallicCluster(t, 320);
      const hiss = (rand() * 2 - 1) * 0.6;
      data[i] = (metal * 0.55 + hiss * 0.45) * Math.exp(-t * 42);
    }
    applyHighPass(data, sr, 5400);
  }));

  bank.set('ch-808', makeBuffer(ctx, 0.09, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const metal = synthesizeMetallicCluster(t, 415);
      data[i] = metal * Math.exp(-t * 52);
    }
    applyHighPass(data, sr, 6500);
  }));

  bank.set('ch-shaker', makeBuffer(ctx, 0.14, (data, sr) => {
    const rand = createRng(403);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const attack = Math.min(1, t / 0.018);
      const decay = Math.exp(-t * 28);
      data[i] = (rand() * 2 - 1) * attack * decay;
    }
    applyHighPass(data, sr, 4200);
    applyLowPass(data, sr, 11000);
  }));

  bank.set('ch-glitch', makeBuffer(ctx, 0.08, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const mod = Math.sin(2 * Math.PI * 1950 * t) * 4.5 * Math.exp(-t * 70);
      const car = Math.sin(2 * Math.PI * 3800 * t + mod);
      data[i] = car * Math.exp(-t * 58);
    }
    applyHighPass(data, sr, 2800);
  }));

  // --- OPEN HATS ---
  bank.set('oh-909', makeBuffer(ctx, 0.55, (data, sr) => {
    const rand = createRng(501);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const metal = synthesizeMetallicCluster(t, 318);
      const hiss = (rand() * 2 - 1) * 0.55;
      data[i] = (metal * 0.6 + hiss * 0.4) * Math.exp(-t * 7.2);
    }
    applyHighPass(data, sr, 4800);
  }));

  bank.set('oh-808', makeBuffer(ctx, 0.48, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const metal = synthesizeMetallicCluster(t, 410);
      data[i] = metal * Math.exp(-t * 8.5);
    }
    applyHighPass(data, sr, 5800);
  }));

  bank.set('oh-ride', makeBuffer(ctx, 0.72, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const bell = Math.sin(2 * Math.PI * 1140 * t) * 0.5 + Math.sin(2 * Math.PI * 2410 * t) * 0.35;
      const shimmer = synthesizeMetallicCluster(t, 520) * 0.35;
      data[i] = bell * Math.exp(-t * 4.8) + shimmer * Math.exp(-t * 7.5);
    }
    applyHighPass(data, sr, 1800);
  }));

  bank.set('oh-crash', makeBuffer(ctx, 1.1, (data, sr) => {
    const rand = createRng(504);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const metal = synthesizeMetallicCluster(t, 285);
      const noise = (rand() * 2 - 1) * 0.7;
      data[i] = (metal * 0.45 + noise * 0.55) * Math.exp(-t * 3.1);
    }
    applyHighPass(data, sr, 3200);
  }));

  // --- TOMS ---
  bank.set('tm-low', makeBuffer(ctx, 0.42, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 82 + 95 * Math.exp(-t * 22);
      phase += (2 * Math.PI * freq) / sr;
      data[i] = Math.tanh(Math.sin(phase) * Math.exp(-t * 8.2) * 1.25);
    }
  }));

  bank.set('tm-mid', makeBuffer(ctx, 0.35, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 135 + 115 * Math.exp(-t * 26);
      phase += (2 * Math.PI * freq) / sr;
      data[i] = Math.tanh(Math.sin(phase) * Math.exp(-t * 10.5) * 1.2);
    }
  }));

  bank.set('tm-conga', makeBuffer(ctx, 0.28, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 245 + 90 * Math.exp(-t * 45);
      phase += (2 * Math.PI * freq) / sr;
      const slap = Math.sin(2 * Math.PI * 1100 * t) * Math.exp(-t * 150) * 0.25;
      data[i] = Math.sin(phase) * Math.exp(-t * 12) + slap;
    }
  }));

  bank.set('tm-bongo', makeBuffer(ctx, 0.22, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 340 + 130 * Math.exp(-t * 50);
      phase += (2 * Math.PI * freq) / sr;
      data[i] = (Math.sin(phase) + 0.25 * Math.sin(phase * 2)) * Math.exp(-t * 15);
    }
  }));

  // --- PERCUSSION ---
  bank.set('pc-cowbell', makeBuffer(ctx, 0.3, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const sq1 = Math.sin(2 * Math.PI * 540 * t) > 0 ? 1 : -1;
      const sq2 = Math.sin(2 * Math.PI * 800 * t) > 0 ? 1 : -1;
      const env = Math.exp(-t * 18) * 0.7 + Math.exp(-t * 90) * 0.3;
      data[i] = (sq1 + sq2) * 0.45 * env;
    }
    applyHighPass(data, sr, 420);
    applyLowPass(data, sr, 2400);
  }));

  bank.set('pc-zap', makeBuffer(ctx, 0.22, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 140 + 1850 * Math.exp(-t * 32);
      phase += (2 * Math.PI * freq) / sr;
      data[i] = Math.sin(phase) * Math.exp(-t * 14);
    }
  }));

  bank.set('pc-fm', makeBuffer(ctx, 0.38, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const mod = Math.sin(2 * Math.PI * 693 * t) * 3.8 * Math.exp(-t * 16);
      data[i] = Math.sin(2 * Math.PI * 440 * t + mod) * Math.exp(-t * 9.5);
    }
  }));

  bank.set('pc-clave', makeBuffer(ctx, 0.14, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const tone = Math.sin(2 * Math.PI * 2450 * t) * 0.75 + Math.sin(2 * Math.PI * 3680 * t) * 0.25;
      data[i] = tone * Math.exp(-t * 42);
    }
  }));

  // --- SYNTH / STABS ---
  bank.set('sy-dub', makeBuffer(ctx, 0.55, (data, sr) => {
    // C minor 7th chord stab (C3, Eb3, G3, Bb3)
    const freqs = [130.81, 155.56, 196.0, 233.08];
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      let sample = 0;
      for (const f of freqs) {
        // Soft detuned saw approximation (3 harmonics)
        sample +=
          Math.sin(2 * Math.PI * f * t) * 0.55 +
          Math.sin(2 * Math.PI * f * 2 * t) * 0.28 +
          Math.sin(2 * Math.PI * f * 3 * t) * 0.14;
      }
      data[i] = (sample / freqs.length) * Math.exp(-t * 6.5);
    }
    applyLowPass(data, sr, 1800);
  }));

  bank.set('sy-acid', makeBuffer(ctx, 0.3, (data, sr) => {
    const f = 110;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const saw = ((t * f) % 1) * 2 - 1;
      const resPeak = Math.sin(2 * Math.PI * (440 + 1800 * Math.exp(-t * 18)) * t) * 0.55;
      data[i] = Math.tanh((saw * 0.65 + resPeak) * 1.4) * Math.exp(-t * 10);
    }
    applyLowPass(data, sr, 2600);
  }));

  bank.set('sy-sub', makeBuffer(ctx, 0.45, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const s = Math.sin(2 * Math.PI * 55 * t) * 0.8 + Math.sin(2 * Math.PI * 110 * t) * 0.22;
      const attack = Math.min(1, t / 0.006);
      data[i] = s * attack * Math.exp(-t * 6.5);
    }
  }));

  bank.set('sy-noise', makeBuffer(ctx, 0.48, (data, sr) => {
    const rand = createRng(804);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const env = Math.min(1, t / 0.03) * Math.exp(-t * 6.2);
      data[i] = (rand() * 2 - 1) * env;
    }
    applyHighPass(data, sr, 1100);
    applyLowPass(data, sr, 6200);
  }));

  bank.set('bd-chip', makeBuffer(ctx, 0.28, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 48 + 320 * Math.exp(-t * 52);
      phase += (2 * Math.PI * freq) / sr;
      const tri = (2 / Math.PI) * Math.asin(Math.sin(phase));
      const quant = Math.round(tri * 6) / 6;
      data[i] = quant * Math.exp(-t * 11);
    }
  }));

  bank.set('sd-vinyl', makeBuffer(ctx, 0.25, (data, sr) => {
    const rand = createRng(209);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const body = Math.sin(2 * Math.PI * (205 + 70 * Math.exp(-t * 85)) * t) * Math.exp(-t * 24);
      const snap = (rand() * 2 - 1) * Math.exp(-t * 16);
      data[i] = Math.tanh((body * 0.65 + snap * 0.75) * 1.4);
    }
    applyHighPass(data, sr, 240);
    applyLowPass(data, sr, 4600);
  }));

  bank.set('cp-wood', makeBuffer(ctx, 0.19, (data, sr) => {
    const rand = createRng(309);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const hit1 = Math.sin(2 * Math.PI * 980 * t) * Math.exp(-t * 65);
      const hit2 = t > 0.022 ? Math.sin(2 * Math.PI * 1140 * (t - 0.022)) * Math.exp(-(t - 0.022) * 55) : 0;
      const air = (rand() * 2 - 1) * Math.exp(-t * 36) * 0.35;
      data[i] = hit1 * 0.7 + hit2 * 0.65 + air;
    }
  }));

  bank.set('ch-tamb', makeBuffer(ctx, 0.16, (data, sr) => {
    const rand = createRng(409);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const jingle = synthesizeMetallicCluster(t, 610);
      const air = (rand() * 2 - 1) * 0.65;
      data[i] = (jingle * 0.5 + air * 0.5) * Math.exp(-t * 22);
    }
    applyHighPass(data, sr, 5200);
  }));

  bank.set('tm-chip', makeBuffer(ctx, 0.24, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 95 + 280 * Math.exp(-t * 28);
      phase += (2 * Math.PI * freq) / sr;
      const sq = Math.sin(phase) > 0 ? 0.8 : -0.8;
      data[i] = sq * Math.exp(-t * 14);
    }
    applyLowPass(data, sr, 2800);
  }));

  bank.set('pc-robot', makeBuffer(ctx, 0.22, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const stepFreq = t < 0.06 ? 880 : t < 0.12 ? 1320 : 660;
      const mod = Math.sin(2 * Math.PI * 220 * t) * 2.5;
      data[i] = Math.sin(2 * Math.PI * stepFreq * t + mod) * Math.exp(-t * 12);
    }
  }));

  bank.set('pc-wood', makeBuffer(ctx, 0.13, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      data[i] = (Math.sin(2 * Math.PI * 1420 * t) * 0.8 + Math.sin(2 * Math.PI * 2840 * t) * 0.2) * Math.exp(-t * 48);
    }
  }));

  bank.set('sy-hoover', makeBuffer(ctx, 0.45, (data, sr) => {
    const base = 110;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const glide = base * (1 + 0.35 * Math.exp(-t * 12));
      const s1 = ((t * glide) % 1) * 2 - 1;
      const s2 = ((t * glide * 1.012) % 1) * 2 - 1;
      const s3 = ((t * glide * 0.503) % 1) * 2 - 1;
      data[i] = Math.tanh((s1 + s2 + s3) * 0.45) * Math.exp(-t * 5.8);
    }
    applyLowPass(data, sr, 3200);
  }));

  bank.set('sy-arp', makeBuffer(ctx, 0.36, (data, sr) => {
    const notes = [261.63, 311.13, 392.0, 523.25];
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const idx = Math.min(notes.length - 1, Math.floor(t / 0.065));
      const f = notes[idx];
      const sq = Math.sin(2 * Math.PI * f * t) > 0 ? 0.7 : -0.7;
      data[i] = sq * Math.exp(-t * 6.5);
    }
    applyLowPass(data, sr, 3800);
  }));

  // --- TR-606 / TR-707 / HAND DRUM ADDITIONS ---
  bank.set('bd-606', makeBuffer(ctx, 0.32, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 55 + 135 * Math.exp(-t * 42);
      phase += (2 * Math.PI * freq) / sr;
      const body = Math.sin(phase) * Math.exp(-t * 11.5);
      const click = Math.sin(2 * Math.PI * 1450 * t) * Math.exp(-t * 260) * 0.35;
      data[i] = Math.tanh((body + click) * 1.25);
    }
  }));

  bank.set('bd-707', makeBuffer(ctx, 0.36, (data, sr) => {
    const rand = createRng(7071);
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 50 + 185 * Math.exp(-t * 52);
      phase += (2 * Math.PI * freq) / sr;
      const body = Math.sin(phase) * Math.exp(-t * 10);
      const slap = (rand() * 2 - 1) * Math.exp(-t * 210) * 0.42;
      data[i] = Math.tanh((body * 1.3 + slap) * 1.15);
    }
  }));

  bank.set('bd-djembe', makeBuffer(ctx, 0.46, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 72 + 115 * Math.exp(-t * 24);
      phase += (2 * Math.PI * freq) / sr;
      const skin = (Math.sin(phase) * 0.8 + Math.sin(phase * 1.58) * 0.22) * Math.exp(-t * 7.8);
      const palm = Math.sin(2 * Math.PI * 380 * t) * Math.exp(-t * 95) * 0.25;
      data[i] = Math.tanh((skin + palm) * 1.15);
    }
    applyLowPass(data, sr, 2400);
  }));

  bank.set('sd-606', makeBuffer(ctx, 0.24, (data, sr) => {
    const rand = createRng(6062);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const tone = Math.sin(2 * Math.PI * (215 + 65 * Math.exp(-t * 70)) * t) * Math.exp(-t * 26);
      const noise = (rand() * 2 - 1) * Math.exp(-t * 18);
      data[i] = Math.tanh((tone * 0.45 + noise * 0.85) * 1.2);
    }
    applyHighPass(data, sr, 260);
  }));

  bank.set('sd-707', makeBuffer(ctx, 0.29, (data, sr) => {
    const rand = createRng(7072);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const body = Math.sin(2 * Math.PI * (195 + 85 * Math.exp(-t * 65)) * t) * Math.exp(-t * 20);
      const gateNoise = (rand() * 2 - 1) * (t < 0.14 ? Math.exp(-t * 6) : Math.exp(-(t - 0.14) * 45));
      data[i] = Math.tanh((body * 0.65 + gateNoise * 0.78) * 1.3);
    }
    applyHighPass(data, sr, 180);
    applyLowPass(data, sr, 9200);
  }));

  bank.set('sd-cajon', makeBuffer(ctx, 0.22, (data, sr) => {
    const rand = createRng(9093);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const wood = Math.sin(2 * Math.PI * (145 + 95 * Math.exp(-t * 60)) * t) * Math.exp(-t * 18);
      const wires = (rand() * 2 - 1) * Math.exp(-t * 24) * 0.7;
      data[i] = Math.tanh((wood * 0.75 + wires) * 1.25);
    }
    applyLowPass(data, sr, 5600);
  }));

  bank.set('cp-707', makeBuffer(ctx, 0.28, (data, sr) => {
    const rand = createRng(7073);
    const bursts = [0, 0.009, 0.019, 0.03];
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      let env = 0;
      for (const b of bursts) {
        if (t >= b) env += Math.exp(-(t - b) * 210);
      }
      if (t >= 0.03) env += Math.exp(-(t - 0.03) * 17) * 0.75;
      data[i] = (rand() * 2 - 1) * Math.min(1.3, env);
    }
    applyHighPass(data, sr, 780);
    applyLowPass(data, sr, 5800);
  }));

  bank.set('ch-606', makeBuffer(ctx, 0.09, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const metal = synthesizeMetallicCluster(t, 495);
      data[i] = metal * Math.exp(-t * 48);
    }
    applyHighPass(data, sr, 5800);
  }));

  bank.set('oh-606', makeBuffer(ctx, 0.42, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const metal = synthesizeMetallicCluster(t, 490);
      data[i] = metal * Math.exp(-t * 9.2);
    }
    applyHighPass(data, sr, 5200);
  }));

  bank.set('tm-606', makeBuffer(ctx, 0.26, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 115 + 145 * Math.exp(-t * 30);
      phase += (2 * Math.PI * freq) / sr;
      data[i] = Math.tanh(Math.sin(phase) * Math.exp(-t * 13) * 1.2);
    }
  }));

  bank.set('tm-darbuka', makeBuffer(ctx, 0.25, (data, sr) => {
    const rand = createRng(9191);
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 420 + 210 * Math.exp(-t * 75);
      phase += (2 * Math.PI * freq) / sr;
      const rim = (Math.sin(phase) * 0.7 + Math.sin(phase * 2.13) * 0.35) * Math.exp(-t * 19);
      const snap = (rand() * 2 - 1) * Math.exp(-t * 110) * 0.35;
      data[i] = Math.tanh((rim + snap) * 1.2);
    }
  }));

  bank.set('pc-agogo', makeBuffer(ctx, 0.26, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const f1 = Math.sin(2 * Math.PI * 1040 * t) * 0.65;
      const f2 = Math.sin(2 * Math.PI * 1560 * t) * 0.35;
      data[i] = (f1 + f2) * Math.exp(-t * 14);
    }
  }));

  bank.set('pc-kalimba', makeBuffer(ctx, 0.42, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const tone =
        Math.sin(2 * Math.PI * 523.25 * t) * 0.72 +
        Math.sin(2 * Math.PI * 1569.75 * t) * 0.22 * Math.exp(-t * 28);
      const tineClick = Math.sin(2 * Math.PI * 2200 * t) * Math.exp(-t * 180) * 0.22;
      data[i] = (tone * Math.exp(-t * 7.2) + tineClick) * 0.9;
    }
  }));

  // --- CONTEMPORARY / MODERN ADDITIONS (+56 -> 110 SAMPLES TOTAL) ---

  // Modern Kicks
  bank.set('bd-phonk', makeBuffer(ctx, 0.56, (data, sr) => {
    const rand = createRng(1101);
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 43 + 175 * Math.exp(-t * 42);
      phase += (2 * Math.PI * freq) / sr;
      const sub = Math.sin(phase) * Math.exp(-t * 5.2);
      const click = (rand() * 2 - 1) * Math.exp(-t * 220) * 0.35;
      data[i] = Math.tanh((sub * 2.8 + click) * 1.1);
    }
    applyLowPass(data, sr, 3600);
  }));

  bank.set('bd-hardtech', makeBuffer(ctx, 0.62, (data, sr) => {
    const rand = createRng(1102);
    let phase = 0;
    let rumPhase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 48 + 230 * Math.exp(-t * 45);
      phase += (2 * Math.PI * freq) / sr;
      rumPhase += (2 * Math.PI * 52) / sr;
      const transient = Math.sin(phase) * Math.exp(-t * 9.5);
      const rumble = Math.tanh((Math.sin(rumPhase) + (rand() * 2 - 1) * 0.45) * 2.2) * (1 - Math.exp(-t * 32)) * Math.exp(-t * 4.5) * 0.52;
      data[i] = Math.tanh((transient * 1.7 + rumble) * 1.15);
    }
    applyLowPass(data, sr, 5200);
  }));

  bank.set('bd-drill', makeBuffer(ctx, 0.72, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 39 + 115 * Math.exp(-t * 36);
      phase += (2 * Math.PI * freq) / sr;
      const sat = Math.tanh((Math.sin(phase) + Math.sin(phase * 2) * 0.18) * 1.7);
      const click = Math.sin(2 * Math.PI * 1650 * t) * Math.exp(-t * 290) * 0.28;
      data[i] = (sat * Math.exp(-t * 4.1) + click) * 0.92;
    }
  }));

  bank.set('bd-afro', makeBuffer(ctx, 0.36, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 58 + 125 * Math.exp(-t * 38);
      phase += (2 * Math.PI * freq) / sr;
      const body = Math.sin(phase) * Math.exp(-t * 10.5);
      const knock = Math.sin(2 * Math.PI * 420 * t) * Math.exp(-t * 110) * 0.28;
      data[i] = Math.tanh((body + knock) * 1.25);
    }
    applyLowPass(data, sr, 2600);
  }));

  bank.set('bd-hyper', makeBuffer(ctx, 0.4, (data, sr) => {
    const rand = createRng(1105);
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 50 + 360 * Math.exp(-t * 58);
      phase += (2 * Math.PI * freq) / sr;
      const raw = Math.tanh(Math.sin(phase) * 3.8) * Math.exp(-t * 9);
      const quant = Math.round(raw * 7) / 7;
      const zap = (rand() * 2 - 1) * Math.exp(-t * 180) * 0.45;
      data[i] = Math.tanh(quant + zap);
    }
  }));

  bank.set('bd-dnb', makeBuffer(ctx, 0.28, (data, sr) => {
    const rand = createRng(1106);
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 58 + 205 * Math.exp(-t * 56);
      phase += (2 * Math.PI * freq) / sr;
      const body = Math.sin(phase) * Math.exp(-t * 14.5);
      const snap = (rand() * 2 - 1) * Math.exp(-t * 250) * 0.42;
      data[i] = Math.tanh((body * 1.4 + snap) * 1.25);
    }
  }));

  bank.set('bd-house', makeBuffer(ctx, 0.34, (data, sr) => {
    const rand = createRng(1107);
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 52 + 185 * Math.exp(-t * 48);
      phase += (2 * Math.PI * freq) / sr;
      const body = Math.sin(phase) * Math.exp(-t * 11.2);
      const top = (Math.sin(2 * Math.PI * 2400 * t) * 0.3 + (rand() * 2 - 1) * 0.3) * Math.exp(-t * 240);
      data[i] = Math.tanh((body * 1.3 + top) * 1.2);
    }
  }));

  bank.set('bd-jersey', makeBuffer(ctx, 0.31, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 56 + 150 * Math.exp(-t * 44);
      phase += (2 * Math.PI * freq) / sr;
      const bounce = Math.sin(phase) * Math.exp(-t * 12.5);
      const thump = Math.sin(2 * Math.PI * 760 * t) * Math.exp(-t * 190) * 0.32;
      data[i] = Math.tanh((bounce + thump) * 1.35);
    }
  }));

  // Modern Snares
  bank.set('sd-trap', makeBuffer(ctx, 0.24, (data, sr) => {
    const rand = createRng(1201);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const body = Math.sin(2 * Math.PI * (225 + 140 * Math.exp(-t * 95)) * t) * Math.exp(-t * 28);
      const crisp = (rand() * 2 - 1) * Math.exp(-t * 18);
      data[i] = Math.tanh((body * 0.72 + crisp * 0.85) * 1.3);
    }
    applyHighPass(data, sr, 190);
    applyLowPass(data, sr, 9800);
  }));

  bank.set('sd-drill', makeBuffer(ctx, 0.19, (data, sr) => {
    const rand = createRng(1202);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const ping = Math.sin(2 * Math.PI * (275 + 160 * Math.exp(-t * 115)) * t) * Math.exp(-t * 34);
      const snap = (rand() * 2 - 1) * Math.exp(-t * 24);
      data[i] = Math.tanh((ping * 0.78 + snap * 0.78) * 1.4);
    }
    applyHighPass(data, sr, 240);
  }));

  bank.set('sd-phonk', makeBuffer(ctx, 0.26, (data, sr) => {
    const rand = createRng(1203);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const body = Math.sin(2 * Math.PI * (185 + 95 * Math.exp(-t * 80)) * t) * Math.exp(-t * 24);
      const dirt = (rand() * 2 - 1) * Math.exp(-t * 15);
      data[i] = Math.tanh((body * 0.85 + dirt * 0.95) * 1.9);
    }
    applyHighPass(data, sr, 220);
    applyLowPass(data, sr, 4800);
  }));

  bank.set('sd-dnb', makeBuffer(ctx, 0.29, (data, sr) => {
    const rand = createRng(1204);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const f = 215 + 190 * Math.exp(-t * 90);
      const tone = (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * 415 * t)) * Math.exp(-t * 26);
      const hiss = (rand() * 2 - 1) * Math.exp(-t * 14.5);
      data[i] = Math.tanh((tone * 0.85 + hiss * 0.8) * 1.45);
    }
    applyHighPass(data, sr, 165);
  }));

  bank.set('sd-hyper', makeBuffer(ctx, 0.25, (data, sr) => {
    const rand = createRng(1205);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const mod = Math.sin(2 * Math.PI * 1340 * t) * 4.5 * Math.exp(-t * 36);
      const car = Math.sin(2 * Math.PI * 390 * t + mod) * Math.exp(-t * 22);
      const noise = (rand() * 2 - 1) * Math.exp(-t * 19) * 0.65;
      data[i] = Math.tanh((car * 0.85 + noise) * 1.45);
    }
    applyHighPass(data, sr, 240);
  }));

  bank.set('sd-techhouse', makeBuffer(ctx, 0.18, (data, sr) => {
    const rand = createRng(1206);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const wood = Math.sin(2 * Math.PI * (245 + 100 * Math.exp(-t * 90)) * t) * Math.exp(-t * 32);
      const air = (rand() * 2 - 1) * Math.exp(-t * 26) * 0.72;
      data[i] = Math.tanh((wood * 0.75 + air) * 1.3);
    }
    applyHighPass(data, sr, 210);
  }));

  bank.set('sd-reggaeton', makeBuffer(ctx, 0.21, (data, sr) => {
    const rand = createRng(1207);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const pop = Math.sin(2 * Math.PI * (250 + 130 * Math.exp(-t * 95)) * t) * Math.exp(-t * 28);
      const snap = (rand() * 2 - 1) * Math.exp(-t * 21) * 0.78;
      data[i] = Math.tanh((pop * 0.85 + snap) * 1.3);
    }
    applyHighPass(data, sr, 200);
    applyLowPass(data, sr, 8400);
  }));

  bank.set('sd-amapiano', makeBuffer(ctx, 0.17, (data, sr) => {
    const rand = createRng(1208);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const rim = Math.sin(2 * Math.PI * 520 * t) * Math.exp(-t * 44) + Math.sin(2 * Math.PI * 1180 * t) * Math.exp(-t * 68) * 0.4;
      const brush = (rand() * 2 - 1) * Math.exp(-t * 28) * 0.45;
      data[i] = Math.tanh((rim * 0.8 + brush) * 1.2);
    }
  }));

  // Modern Claps
  bank.set('cp-trap', makeBuffer(ctx, 0.28, (data, sr) => {
    const rand = createRng(1301);
    const bursts = [0, 0.007, 0.015, 0.024];
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      let env = 0;
      for (const b of bursts) {
        if (t >= b) env += Math.exp(-(t - b) * 230);
      }
      if (t >= 0.024) env += Math.exp(-(t - 0.024) * 18) * 0.85;
      data[i] = Math.tanh((rand() * 2 - 1) * env * 1.3);
    }
    applyHighPass(data, sr, 920);
    applyLowPass(data, sr, 7800);
  }));

  bank.set('cp-techhouse', makeBuffer(ctx, 0.24, (data, sr) => {
    const rand = createRng(1302);
    const bursts = [0, 0.01, 0.02];
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      let env = 0;
      for (const b of bursts) {
        if (t >= b) env += Math.exp(-(t - b) * 240);
      }
      if (t >= 0.02) env += Math.exp(-(t - 0.02) * 20) * 0.72;
      const body = Math.sin(2 * Math.PI * 280 * t) * Math.exp(-t * 40) * 0.35;
      data[i] = Math.tanh((rand() * 2 - 1) * env * 1.2 + body);
    }
    applyHighPass(data, sr, 540);
    applyLowPass(data, sr, 6200);
  }));

  bank.set('cp-hyper', makeBuffer(ctx, 0.26, (data, sr) => {
    const rand = createRng(1303);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const env = Math.exp(-t * 16) * (t < 0.028 ? 0.5 + 0.5 * Math.sin(t * 1200) : 1);
      const raw = (rand() * 2 - 1) * env;
      data[i] = Math.round(raw * 5) / 5;
    }
    applyHighPass(data, sr, 720);
  }));

  bank.set('cp-phonk', makeBuffer(ctx, 0.31, (data, sr) => {
    const rand = createRng(1304);
    const bursts = [0, 0.012, 0.024];
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      let env = 0;
      for (const b of bursts) {
        if (t >= b) env += Math.exp(-(t - b) * 190);
      }
      if (t >= 0.024) env += Math.exp(-(t - 0.024) * 15) * 0.75;
      data[i] = Math.tanh((rand() * 2 - 1) * env * 1.75);
    }
    applyHighPass(data, sr, 520);
    applyLowPass(data, sr, 4100);
  }));

  bank.set('cp-jersey', makeBuffer(ctx, 0.16, (data, sr) => {
    const rand = createRng(1305);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const punch = Math.sin(2 * Math.PI * 1050 * t) * Math.exp(-t * 58) * 0.4;
      const clap = (rand() * 2 - 1) * Math.exp(-t * 28);
      data[i] = Math.tanh((clap + punch) * 1.35);
    }
    applyHighPass(data, sr, 650);
  }));

  bank.set('cp-reverb', makeBuffer(ctx, 0.52, (data, sr) => {
    const rand = createRng(1306);
    const bursts = [0, 0.01, 0.022, 0.036];
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      let env = 0;
      for (const b of bursts) {
        if (t >= b) env += Math.exp(-(t - b) * 170);
      }
      if (t >= 0.036) env += Math.exp(-(t - 0.036) * 6.5) * 0.55;
      data[i] = (rand() * 2 - 1) * Math.min(1.4, env);
    }
    applyHighPass(data, sr, 600);
    applyLowPass(data, sr, 6400);
  }));

  // Modern Closed Hats
  bank.set('ch-trap', makeBuffer(ctx, 0.075, (data, sr) => {
    const rand = createRng(1401);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const metal = synthesizeMetallicCluster(t, 640);
      const air = (rand() * 2 - 1) * 0.55;
      data[i] = (metal * 0.5 + air * 0.5) * Math.exp(-t * 68);
    }
    applyHighPass(data, sr, 7200);
  }));

  bank.set('ch-drill', makeBuffer(ctx, 0.065, (data, sr) => {
    const rand = createRng(1402);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const metal = synthesizeMetallicCluster(t, 780);
      const tick = (rand() * 2 - 1) * 0.65;
      data[i] = (metal * 0.45 + tick * 0.55) * Math.exp(-t * 78);
    }
    applyHighPass(data, sr, 7800);
  }));

  bank.set('ch-techhouse', makeBuffer(ctx, 0.095, (data, sr) => {
    const rand = createRng(1403);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const metal = synthesizeMetallicCluster(t, 455);
      const hiss = (rand() * 2 - 1) * 0.6;
      data[i] = (metal * 0.45 + hiss * 0.55) * Math.exp(-t * 48);
    }
    applyHighPass(data, sr, 6000);
  }));

  bank.set('ch-amapiano', makeBuffer(ctx, 0.16, (data, sr) => {
    const rand = createRng(1404);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const attack = Math.min(1, t / 0.025);
      const decay = Math.exp(-t * 24);
      data[i] = (rand() * 2 - 1) * attack * decay;
    }
    applyHighPass(data, sr, 4600);
    applyLowPass(data, sr, 9500);
  }));

  bank.set('ch-dnb', makeBuffer(ctx, 0.08, (data, sr) => {
    const rand = createRng(1405);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const metal = synthesizeMetallicCluster(t, 520);
      const hiss = (rand() * 2 - 1) * 0.72;
      data[i] = Math.tanh((metal * 0.4 + hiss * 0.6) * 1.4) * Math.exp(-t * 54);
    }
    applyHighPass(data, sr, 5000);
  }));

  bank.set('ch-phonk', makeBuffer(ctx, 0.09, (data, sr) => {
    const rand = createRng(1406);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const metal = synthesizeMetallicCluster(t, 360);
      const hiss = (rand() * 2 - 1) * 0.6;
      data[i] = Math.tanh((metal * 0.5 + hiss * 0.5) * 1.5) * Math.exp(-t * 46);
    }
    applyHighPass(data, sr, 4800);
    applyLowPass(data, sr, 8500);
  }));

  bank.set('ch-hyper', makeBuffer(ctx, 0.085, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const mod = Math.sin(2 * Math.PI * 2650 * t) * 5.2 * Math.exp(-t * 55);
      const car = Math.sin(2 * Math.PI * 5400 * t + mod);
      data[i] = car * Math.exp(-t * 52);
    }
    applyHighPass(data, sr, 3600);
  }));

  // Modern Open Hats
  bank.set('oh-trap', makeBuffer(ctx, 0.32, (data, sr) => {
    const rand = createRng(1501);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const metal = synthesizeMetallicCluster(t, 560);
      const air = (rand() * 2 - 1) * 0.55;
      data[i] = (metal * 0.5 + air * 0.5) * Math.exp(-t * 13);
    }
    applyHighPass(data, sr, 6200);
  }));

  bank.set('oh-techhouse', makeBuffer(ctx, 0.44, (data, sr) => {
    const rand = createRng(1502);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const metal = synthesizeMetallicCluster(t, 390);
      const air = (rand() * 2 - 1) * 0.6;
      data[i] = (metal * 0.45 + air * 0.55) * Math.exp(-t * 9.5);
    }
    applyHighPass(data, sr, 5200);
  }));

  bank.set('oh-dnb', makeBuffer(ctx, 0.58, (data, sr) => {
    const rand = createRng(1503);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const metal = synthesizeMetallicCluster(t, 440);
      const wash = (rand() * 2 - 1) * 0.65;
      data[i] = (metal * 0.42 + wash * 0.58) * Math.exp(-t * 6.5);
    }
    applyHighPass(data, sr, 4200);
  }));

  bank.set('oh-amapiano', makeBuffer(ctx, 0.38, (data, sr) => {
    const rand = createRng(1504);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const attack = Math.min(1, t / 0.03);
      const sh = (rand() * 2 - 1) * 0.65 + synthesizeMetallicCluster(t, 620) * 0.35;
      data[i] = sh * attack * Math.exp(-t * 9.8);
    }
    applyHighPass(data, sr, 4800);
    applyLowPass(data, sr, 10500);
  }));

  bank.set('oh-hyper', makeBuffer(ctx, 0.42, (data, sr) => {
    const rand = createRng(1505);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const mod = Math.sin(2 * Math.PI * 1450 * t) * 3.8;
      const tone = Math.sin(2 * Math.PI * 4600 * t + mod) * 0.45 + (rand() * 2 - 1) * 0.55;
      data[i] = tone * Math.exp(-t * 9.2);
    }
    applyHighPass(data, sr, 4500);
  }));

  // Modern Toms / Log Drums
  bank.set('tm-logdrum', makeBuffer(ctx, 0.44, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 92 + 160 * Math.exp(-t * 58);
      phase += (2 * Math.PI * freq) / sr;
      const logTone = Math.sin(phase) * 0.8 + Math.sin(phase * 2.02) * 0.25 * Math.exp(-t * 14);
      const knock = Math.sin(2 * Math.PI * 340 * t) * Math.exp(-t * 75) * 0.35;
      data[i] = Math.tanh((logTone * Math.exp(-t * 7.2) + knock) * 1.4);
    }
    applyLowPass(data, sr, 1900);
  }));

  bank.set('tm-loghi', makeBuffer(ctx, 0.28, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 148 + 185 * Math.exp(-t * 64);
      phase += (2 * Math.PI * freq) / sr;
      const logTone = Math.sin(phase) * 0.8 + Math.sin(phase * 2) * 0.22;
      const knock = Math.sin(2 * Math.PI * 520 * t) * Math.exp(-t * 95) * 0.3;
      data[i] = Math.tanh((logTone * Math.exp(-t * 11.5) + knock) * 1.35);
    }
    applyLowPass(data, sr, 2400);
  }));

  bank.set('tm-timbale', makeBuffer(ctx, 0.32, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 310 + 190 * Math.exp(-t * 55);
      phase += (2 * Math.PI * freq) / sr;
      const shell = (Math.sin(phase) * 0.7 + Math.sin(phase * 1.62) * 0.32) * Math.exp(-t * 13);
      data[i] = Math.tanh(shell * 1.25);
    }
  }));

  bank.set('tm-808hi', makeBuffer(ctx, 0.28, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 185 + 125 * Math.exp(-t * 36);
      phase += (2 * Math.PI * freq) / sr;
      data[i] = Math.tanh(Math.sin(phase) * Math.exp(-t * 12) * 1.25);
    }
  }));

  bank.set('tm-tabla', makeBuffer(ctx, 0.36, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const bend = 1 + 0.28 * Math.sin(Math.min(Math.PI, t * 22));
      const freq = 220 * bend;
      phase += (2 * Math.PI * freq) / sr;
      const overtone = Math.sin(phase * 2) * 0.32 * Math.exp(-t * 14);
      data[i] = (Math.sin(phase) * 0.78 + overtone) * Math.exp(-t * 8.8);
    }
  }));

  bank.set('tm-synth', makeBuffer(ctx, 0.4, (data, sr) => {
    const rand = createRng(1606);
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 95 + 210 * Math.exp(-t * 24);
      phase += (2 * Math.PI * freq) / sr;
      const gatedNoise = (rand() * 2 - 1) * (t < 0.16 ? 0.32 : 0.05);
      data[i] = Math.tanh((Math.sin(phase) * 0.85 + gatedNoise) * Math.exp(-t * 6.8) * 1.3);
    }
    applyLowPass(data, sr, 4200);
  }));

  bank.set('tm-subdrop', makeBuffer(ctx, 0.75, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 36 + 110 * Math.exp(-t * 8.5);
      phase += (2 * Math.PI * freq) / sr;
      data[i] = Math.tanh(Math.sin(phase) * Math.exp(-t * 3.8) * 1.2);
    }
  }));

  // Modern Percussion
  bank.set('pc-phonk', makeBuffer(ctx, 0.34, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const s1 = Math.sin(2 * Math.PI * 587.33 * t) > 0 ? 1 : -1;
      const s2 = Math.sin(2 * Math.PI * 830.61 * t) > 0 ? 1 : -1;
      const env = Math.exp(-t * 14.5) * 0.72 + Math.exp(-t * 85) * 0.28;
      data[i] = Math.tanh((s1 + s2) * 0.65 * env * 1.5);
    }
    applyHighPass(data, sr, 460);
    applyLowPass(data, sr, 2800);
  }));

  bank.set('pc-bed', makeBuffer(ctx, 0.2, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 1480 - 520 * Math.min(1, t / 0.14);
      phase += (2 * Math.PI * freq) / sr;
      const saw = ((phase / (2 * Math.PI)) % 1) * 2 - 1;
      data[i] = (saw * 0.55 + Math.sin(phase) * 0.45) * Math.exp(-t * 16);
    }
    applyHighPass(data, sr, 650);
    applyLowPass(data, sr, 4200);
  }));

  bank.set('pc-glass', makeBuffer(ctx, 0.32, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const mod = Math.sin(2 * Math.PI * 2240 * t) * 2.4 * Math.exp(-t * 24);
      const car = Math.sin(2 * Math.PI * 1568 * t + mod);
      data[i] = car * Math.exp(-t * 12);
    }
  }));

  bank.set('pc-shaker8', makeBuffer(ctx, 0.11, (data, sr) => {
    const rand = createRng(1704);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const env = Math.min(1, t / 0.012) * Math.exp(-t * 36);
      data[i] = (rand() * 2 - 1) * env;
    }
    applyHighPass(data, sr, 5600);
  }));

  bank.set('pc-guiro', makeBuffer(ctx, 0.24, (data, sr) => {
    const rand = createRng(1705);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const teeth = 0.5 + 0.5 * Math.sin(2 * Math.PI * 68 * t);
      const scrape = (rand() * 2 - 1) * teeth * Math.exp(-t * 9.5);
      data[i] = scrape;
    }
    applyHighPass(data, sr, 1800);
    applyLowPass(data, sr, 6400);
  }));

  bank.set('pc-triangle', makeBuffer(ctx, 0.42, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const p1 = Math.sin(2 * Math.PI * 3136 * t) * 0.55;
      const p2 = Math.sin(2 * Math.PI * 4698 * t) * 0.35;
      const p3 = Math.sin(2 * Math.PI * 6272 * t) * 0.2;
      data[i] = (p1 + p2 + p3) * Math.exp(-t * 8.5);
    }
  }));

  bank.set('pc-rimdrill', makeBuffer(ctx, 0.1, (data, sr) => {
    const rand = createRng(1707);
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const ping = Math.sin(2 * Math.PI * 820 * t) * Math.exp(-t * 58);
      const snap = (rand() * 2 - 1) * Math.exp(-t * 160) * 0.45;
      data[i] = Math.tanh((ping + snap) * 1.4);
    }
  }));

  bank.set('pc-metal', makeBuffer(ctx, 0.36, (data, sr) => {
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const mod = Math.sin(2 * Math.PI * 987 * t) * 6.2 * Math.exp(-t * 14);
      const car = Math.sin(2 * Math.PI * 622 * t + mod);
      data[i] = Math.tanh(car * 1.6) * Math.exp(-t * 9.5);
    }
    applyHighPass(data, sr, 320);
  }));

  // Modern Synths / Basses / Stabs
  bank.set('sy-808glide', makeBuffer(ctx, 0.68, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = t < 0.18 ? 49 + (t / 0.18) * 49 : 98 - Math.min(1, (t - 0.18) / 0.28) * 49;
      phase += (2 * Math.PI * freq) / sr;
      const tone = Math.tanh((Math.sin(phase) + 0.22 * Math.sin(phase * 2)) * 1.55);
      const att = Math.min(1, t / 0.008);
      data[i] = tone * att * Math.exp(-t * 3.8);
    }
  }));

  bank.set('sy-reese', makeBuffer(ctx, 0.64, (data, sr) => {
    const base = 55;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const s1 = ((t * base) % 1) * 2 - 1;
      const s2 = ((t * base * 1.016) % 1) * 2 - 1;
      const s3 = ((t * base * 0.985) % 1) * 2 - 1;
      const sub = Math.sin(2 * Math.PI * base * t) * 0.65;
      data[i] = Math.tanh((s1 + s2 + s3 + sub) * 0.65) * Math.exp(-t * 3.6);
    }
    applyLowPass(data, sr, 1450);
  }));

  bank.set('sy-amapiano', makeBuffer(ctx, 0.56, (data, sr) => {
    let phase = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const freq = 65.41 + 95 * Math.exp(-t * 62);
      phase += (2 * Math.PI * freq) / sr;
      const sub = Math.sin(phase) * 0.82 + Math.sin(phase * 2) * 0.28 * Math.exp(-t * 16);
      data[i] = Math.tanh(sub * 1.35) * Math.exp(-t * 5.2);
    }
    applyLowPass(data, sr, 1200);
  }));

  bank.set('sy-hyper', makeBuffer(ctx, 0.42, (data, sr) => {
    const chord = [261.63, 329.63, 392.0, 493.88];
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      let sum = 0;
      for (const f of chord) {
        const s1 = ((t * f) % 1) * 2 - 1;
        const s2 = ((t * f * 1.011) % 1) * 2 - 1;
        sum += (s1 + s2) * 0.5;
      }
      data[i] = Math.tanh((sum / chord.length) * 1.45) * Math.exp(-t * 6.5);
    }
    applyLowPass(data, sr, 5400);
  }));

  bank.set('sy-melodic', makeBuffer(ctx, 0.46, (data, sr) => {
    const f = 220;
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      const mod = Math.sin(2 * Math.PI * f * 2 * t) * 2.2 * Math.exp(-t * 14);
      const car = Math.sin(2 * Math.PI * f * t + mod) + 0.35 * Math.sin(2 * Math.PI * f * 1.5 * t);
      data[i] = car * 0.65 * Math.exp(-t * 7.4);
    }
    applyLowPass(data, sr, 3400);
  }));

  bank.set('sy-phonk', makeBuffer(ctx, 0.48, (data, sr) => {
    const chord = [110, 130.81, 164.81];
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      let sum = 0;
      for (const f of chord) {
        const saw = ((t * f) % 1) * 2 - 1;
        sum += saw;
      }
      data[i] = Math.tanh((sum / chord.length) * 1.8) * Math.exp(-t * 5.6);
    }
    applyLowPass(data, sr, 1850);
  }));

  bank.set('sy-techstab', makeBuffer(ctx, 0.38, (data, sr) => {
    const chord = [146.83, 174.61, 220.0, 261.63];
    for (let i = 0; i < data.length; i++) {
      const t = i / sr;
      let sum = 0;
      for (const f of chord) {
        const sq = Math.sin(2 * Math.PI * f * t) > 0 ? 0.55 : -0.55;
        sum += sq + Math.sin(2 * Math.PI * f * t) * 0.45;
      }
      data[i] = (sum / chord.length) * Math.exp(-t * 9.5);
    }
    applyLowPass(data, sr, 2400);
  }));

  return bank;
}
