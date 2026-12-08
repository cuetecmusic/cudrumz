import { buildSampleBank } from './sampleBank';
import { DrumPart, EffectsState, PatternState } from './types';

function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const k = amount * 65;
  const nSamples = 2048;
  const buffer = new ArrayBuffer(nSamples * 4);
  const curve = new Float32Array(buffer);
  const deg = Math.PI / 180;
  for (let i = 0; i < nSamples; ++i) {
    const x = (i * 2) / nSamples - 1;
    if (k <= 0.01) {
      curve[i] = x;
    } else {
      curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
    }
  }
  return curve;
}

function makeBitcrushCurve(amount: number): Float32Array<ArrayBuffer> {
  const nSamples = 2048;
  const buffer = new ArrayBuffer(nSamples * 4);
  const curve = new Float32Array(buffer);
  const steps = Math.max(4, Math.round(64 * Math.pow(1 - amount, 1.8) + 4));
  for (let i = 0; i < nSamples; i++) {
    const x = (i * 2) / nSamples - 1;
    if (amount <= 0.02) {
      curve[i] = x;
    } else {
      const quantized = Math.round(x * steps) / steps;
      curve[i] = x * (1 - amount * 0.85) + quantized * (amount * 0.85);
    }
  }
  return curve;
}

function createReverbImpulse(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sr = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sr * durationSec));
  const impulse = ctx.createBuffer(2, length, sr);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.pow(1 - t, 2.4);
      data[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return impulse;
}

export class ElectribeAudioEngine {
  private ctx: AudioContext | null = null;
  private samples = new Map<string, AudioBuffer>();

  private dryBus!: GainNode;
  private delayInput!: GainNode;
  private delayNode!: DelayNode;
  private delayFeedback!: GainNode;
  private delayDamp!: BiquadFilterNode;
  private delayWet!: GainNode;

  private reverbInput!: GainNode;
  private convolver!: ConvolverNode;
  private reverbWet!: GainNode;

  private chorusInput!: GainNode;
  private chorusDelay!: DelayNode;
  private chorusLfo!: OscillatorNode;
  private chorusLfoGain!: GainNode;
  private chorusWet!: GainNode;

  private bitcrushShaper!: WaveShaperNode;
  private masterDriveShaper!: WaveShaperNode;
  private masterFilter!: BiquadFilterNode;
  private masterCompressor!: DynamicsCompressorNode;
  private masterGain!: GainNode;
  public analyser: AnalyserNode | null = null;

  private isPlaying = false;
  private timerId: number | null = null;
  private currentStep = 0;
  private nextStepTime = 0;
  private patternRef: PatternState | null = null;
  private onStepChange: ((step: number) => void) | null = null;
  private lastReverbDecay = -1;

  public async ensureInitialized(effects: EffectsState): Promise<AudioContext> {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.samples = buildSampleBank(this.ctx);
      this.buildMasterGraph(effects);
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    return this.ctx;
  }

  private buildMasterGraph(effects: EffectsState) {
    if (!this.ctx) return;
    const ctx = this.ctx;

    this.dryBus = ctx.createGain();

    // Delay
    this.delayInput = ctx.createGain();
    this.delayNode = ctx.createDelay(1.5);
    this.delayFeedback = ctx.createGain();
    this.delayDamp = ctx.createBiquadFilter();
    this.delayDamp.type = 'lowpass';
    this.delayDamp.frequency.value = 3400;
    this.delayWet = ctx.createGain();

    this.delayInput.connect(this.delayNode);
    this.delayNode.connect(this.delayDamp);
    this.delayDamp.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delayNode);
    this.delayDamp.connect(this.delayWet);

    // Reverb
    this.reverbInput = ctx.createGain();
    this.convolver = ctx.createConvolver();
    this.convolver.buffer = createReverbImpulse(ctx, effects.reverb.decay);
    this.lastReverbDecay = effects.reverb.decay;
    this.reverbWet = ctx.createGain();

    this.reverbInput.connect(this.convolver);
    this.convolver.connect(this.reverbWet);

    // Chorus
    this.chorusInput = ctx.createGain();
    this.chorusDelay = ctx.createDelay(0.1);
    this.chorusDelay.delayTime.value = 0.018;
    this.chorusLfo = ctx.createOscillator();
    this.chorusLfo.type = 'sine';
    this.chorusLfoGain = ctx.createGain();
    this.chorusWet = ctx.createGain();

    this.chorusLfo.connect(this.chorusLfoGain);
    this.chorusLfoGain.connect(this.chorusDelay.delayTime);
    this.chorusInput.connect(this.chorusDelay);
    this.chorusDelay.connect(this.chorusWet);
    this.chorusLfo.start();

    // Master FX & Filter Bus
    this.bitcrushShaper = ctx.createWaveShaper();
    this.bitcrushShaper.oversample = 'none';
    this.masterDriveShaper = ctx.createWaveShaper();
    this.masterDriveShaper.oversample = '2x';

    this.masterFilter = ctx.createBiquadFilter();
    this.masterCompressor = ctx.createDynamicsCompressor();
    this.masterCompressor.threshold.value = -10;
    this.masterCompressor.knee.value = 12;
    this.masterCompressor.ratio.value = 4;
    this.masterCompressor.attack.value = 0.003;
    this.masterCompressor.release.value = 0.12;

    this.masterGain = ctx.createGain();
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.78;

    this.dryBus.connect(this.bitcrushShaper);
    this.delayWet.connect(this.bitcrushShaper);
    this.reverbWet.connect(this.bitcrushShaper);
    this.chorusWet.connect(this.bitcrushShaper);

    this.bitcrushShaper.connect(this.masterDriveShaper);
    this.masterDriveShaper.connect(this.masterFilter);
    this.masterFilter.connect(this.masterCompressor);
    this.masterCompressor.connect(this.masterGain);
    this.masterGain.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    this.updateEffects(effects);
  }

  public updateEffects(effects: EffectsState) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    this.delayNode.delayTime.setTargetAtTime(effects.delay.time, now, 0.02);
    this.delayFeedback.gain.setTargetAtTime(
      effects.delay.enabled ? Math.min(0.86, effects.delay.feedback) : 0,
      now,
      0.02
    );
    this.delayWet.gain.setTargetAtTime(effects.delay.enabled ? effects.delay.mix : 0, now, 0.02);

    if (Math.abs(effects.reverb.decay - this.lastReverbDecay) > 0.15) {
      this.convolver.buffer = createReverbImpulse(this.ctx, effects.reverb.decay);
      this.lastReverbDecay = effects.reverb.decay;
    }
    this.reverbWet.gain.setTargetAtTime(effects.reverb.enabled ? effects.reverb.mix : 0, now, 0.02);

    this.chorusLfo.frequency.setTargetAtTime(effects.chorus.rate, now, 0.02);
    this.chorusLfoGain.gain.setTargetAtTime(
      effects.chorus.enabled ? effects.chorus.depth * 0.008 : 0,
      now,
      0.02
    );
    this.chorusWet.gain.setTargetAtTime(effects.chorus.enabled ? effects.chorus.mix : 0, now, 0.02);

    this.bitcrushShaper.curve = makeBitcrushCurve(
      effects.bitcrush.enabled ? effects.bitcrush.amount : 0
    );
    this.masterDriveShaper.curve = makeDistortionCurve(
      effects.bitcrush.enabled ? effects.bitcrush.drive : 0
    );

    this.masterFilter.type = effects.masterFilter.type;
    this.masterFilter.frequency.setTargetAtTime(
      Math.max(40, Math.min(18500, effects.masterFilter.cutoff)),
      now,
      0.015
    );
    this.masterFilter.Q.setTargetAtTime(
      Math.max(0.5, Math.min(18, effects.masterFilter.resonance)),
      now,
      0.015
    );

    this.masterGain.gain.setTargetAtTime(effects.masterVolume, now, 0.015);
  }

  public async registerCustomSample(id: string, arrayBuffer: ArrayBuffer): Promise<void> {
    if (!this.ctx) {
      throw new Error('Audio engine not initialized yet');
    }
    const decoded = await this.ctx.decodeAudioData(arrayBuffer);
    this.samples.set(id, decoded);
  }

  public triggerPart(
    part: DrumPart,
    time?: number,
    accent = false,
    pitchOffset = 0
  ) {
    if (!this.ctx) return;
    const buffer = this.samples.get(part.sampleId);
    if (!buffer) return;

    const ctx = this.ctx;
    const when = time ?? ctx.currentTime;
    const totalPitch = part.pitch + pitchOffset;
    const rate = Math.pow(2, totalPitch / 12);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.setValueAtTime(rate, when);

    let voiceOut: AudioNode = src;
    if (part.drive > 0.02) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = makeDistortionCurve(part.drive);
      src.connect(shaper);
      voiceOut = shaper;
    }

    // Per-part Multimode Filter + Filter EG Int sweep
    const filter = ctx.createBiquadFilter();
    filter.type = part.filter.type;
    const baseCut = Math.max(60, Math.min(18000, part.filter.cutoff));
    const egInt = part.filter.egInt ?? 0;

    if (Math.abs(egInt) > 0.04) {
      const startFreq = Math.max(
        60,
        Math.min(18500, baseCut * Math.pow(2, egInt * 3.2))
      );
      filter.frequency.setValueAtTime(startFreq, when);
      filter.frequency.exponentialRampToValueAtTime(baseCut, when + 0.04 + part.decay * 0.25);
    } else {
      filter.frequency.setValueAtTime(baseCut, when);
    }
    filter.Q.setValueAtTime(Math.max(0.5, Math.min(20, part.filter.resonance)), when);
    voiceOut.connect(filter);

    // Optional LFO Modulation on Cutoff or Pitch
    let lfo: OscillatorNode | null = null;
    if (part.modulation && part.modulation.depth > 0.03) {
      lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(part.modulation.speed, when);
      const lfoGain = ctx.createGain();
      if (part.modulation.dest === 'pitch') {
        lfoGain.gain.setValueAtTime(part.modulation.depth * 350, when);
        lfo.connect(lfoGain);
        lfoGain.connect(src.detune);
      } else {
        lfoGain.gain.setValueAtTime(part.modulation.depth * baseCut * 0.65, when);
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
      }
      lfo.start(when);
    }

    // Attack + Decay Amp Envelope
    const envGain = ctx.createGain();
    const velBoost = accent ? 1.28 : 0.94;
    const targetGain = Math.max(0.001, part.level * velBoost);
    const maxDur = buffer.duration / rate;
    const attackSec = 0.001 + (part.attack ?? 0) * 0.09;
    const decayTime = Math.max(0.04, maxDur * Math.pow(part.decay, 1.35));

    if ((part.attack ?? 0) > 0.02) {
      envGain.gain.setValueAtTime(0.0005, when);
      envGain.gain.linearRampToValueAtTime(targetGain, when + attackSec);
    } else {
      envGain.gain.setValueAtTime(targetGain, when);
    }

    if (part.decay < 0.96) {
      envGain.gain.exponentialRampToValueAtTime(
        0.0008,
        when + Math.max(attackSec + 0.02, decayTime)
      );
    }

    filter.connect(envGain);

    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(part.pan, when);
    envGain.connect(panner);

    panner.connect(this.dryBus);

    // Per-part IFX / MFX sends
    const fxScale = part.ifxOn ? 1 : 0.25;
    if (part.delaySend * fxScale > 0.01) {
      const dSend = ctx.createGain();
      dSend.gain.setValueAtTime(part.delaySend * fxScale, when);
      panner.connect(dSend);
      dSend.connect(this.delayInput);
    }
    if (part.reverbSend * fxScale > 0.01) {
      const rSend = ctx.createGain();
      rSend.gain.setValueAtTime(part.reverbSend * fxScale, when);
      panner.connect(rSend);
      rSend.connect(this.reverbInput);
    }
    if (part.chorusSend * fxScale > 0.01) {
      const cSend = ctx.createGain();
      cSend.gain.setValueAtTime(part.chorusSend * fxScale, when);
      panner.connect(cSend);
      cSend.connect(this.chorusInput);
    }

    const stopAt = when + Math.min(maxDur + 0.05, Math.max(attackSec + 0.05, decayTime + 0.08));
    src.start(when);
    src.stop(stopAt);
    if (lfo) lfo.stop(stopAt);
  }

  public setPatternRef(pattern: PatternState) {
    this.patternRef = pattern;
    if (this.ctx) {
      this.updateEffects(pattern.effects);
    }
  }

  public jumpToStep(stepIdx: number) {
    if (!this.patternRef) return;
    this.currentStep = Math.max(0, stepIdx % Math.max(1, this.patternRef.stepCount));
  }

  public async start(pattern: PatternState, onStep: (step: number) => void) {
    const ctx = await this.ensureInitialized(pattern.effects);
    this.patternRef = pattern;
    this.onStepChange = onStep;
    if (this.isPlaying) return;

    this.isPlaying = true;
    this.currentStep = 0;
    this.nextStepTime = ctx.currentTime + 0.03;

    this.timerId = window.setInterval(() => this.scheduler(), 25);
  }

  public stop() {
    this.isPlaying = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.currentStep = 0;
    this.onStepChange?.(-1);
  }

  private scheduler() {
    if (!this.ctx || !this.patternRef || !this.isPlaying) return;

    const scheduleAheadTime = 0.1;
    while (this.nextStepTime < this.ctx.currentTime + scheduleAheadTime) {
      const stepIdx = this.currentStep % Math.max(1, this.patternRef.stepCount);
      this.scheduleStep(stepIdx, this.nextStepTime);
      this.advanceStep();
    }
  }

  private scheduleStep(stepIdx: number, time: number) {
    if (!this.patternRef || !this.ctx) return;
    const parts = this.patternRef.parts;
    const anySolo = parts.some((p) => p.solo);

    for (const part of parts) {
      if (anySolo ? !part.solo : part.mute) continue;
      const cell = part.steps[stepIdx];
      if (cell?.active) {
        this.triggerPart(part, time, cell.accent);
      }
    }

    const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000);
    window.setTimeout(() => {
      if (this.isPlaying) {
        this.onStepChange?.(stepIdx);
      }
    }, delayMs);
  }

  private advanceStep() {
    if (!this.patternRef) return;
    const secondsPerBeat = 60.0 / this.patternRef.bpm;
    const sixteenth = secondsPerBeat / 4;
    const isOddStep = this.currentStep % 2 === 1;
    const swingOffset = this.patternRef.swing * sixteenth * 0.55;
    const stepDuration = isOddStep ? sixteenth - swingOffset : sixteenth + swingOffset;

    this.nextStepTime += Math.max(0.03, stepDuration);
    this.currentStep = (this.currentStep + 1) % Math.max(1, this.patternRef.stepCount);
  }
}

export const audioEngine = new ElectribeAudioEngine();
