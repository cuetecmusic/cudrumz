import { buildSampleBank } from './sampleBank';
import { DrumPart, EffectsState, LoopFxState, PatternState, RecordedTake } from './types';
import { encodeStereoPcmWav } from './wavEncode';

const RECORDER_PROCESSOR_CODE = `
class MasterRecorderProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.recording = false;
    this.startFrame = 0;
    this.stopFrame = Infinity;
    this.chunksL = [];
    this.chunksR = [];
    this.port.onmessage = (e) => {
      const msg = e.data;
      if (!msg) return;
      if (msg.cmd === 'arm') {
        this.recording = true;
        this.startFrame = msg.startFrame;
        this.stopFrame = Infinity;
        this.chunksL = [];
        this.chunksR = [];
      } else if (msg.cmd === 'stopAt') {
        this.stopFrame = msg.stopFrame;
      } else if (msg.cmd === 'cancel') {
        this.recording = false;
        this.stopFrame = Infinity;
        this.chunksL = [];
        this.chunksR = [];
      }
    };
  }
  process(inputs) {
    if (!this.recording) return true;
    const input = inputs[0];
    if (!input || input.length === 0) return true;
    const inL = input[0];
    if (!inL) return true;
    const inR = input[1] || inL;
    const blockLen = inL.length;
    const blockStart = currentFrame;
    const blockEnd = blockStart + blockLen;
    if (blockEnd <= this.startFrame) {
      return true;
    }
    const sliceFrom = Math.max(0, this.startFrame - blockStart);
    const sliceTo = Math.min(blockLen, this.stopFrame - blockStart);
    if (sliceTo > sliceFrom) {
      this.chunksL.push(inL.slice(sliceFrom, sliceTo));
      this.chunksR.push(inR.slice(sliceFrom, sliceTo));
    }
    if (blockEnd >= this.stopFrame) {
      this.recording = false;
      this.stopFrame = Infinity;
      const chunksL = this.chunksL;
      const chunksR = this.chunksR;
      this.chunksL = [];
      this.chunksR = [];
      this.port.postMessage({ type: 'complete', chunksL, chunksR });
    }
    return true;
  }
}
registerProcessor('cudrumz-master-recorder', MasterRecorderProcessor);
`;

function mergeFloatChunks(chunks: Float32Array[]): Float32Array {
  let total = 0;
  for (let i = 0; i < chunks.length; i++) {
    total += chunks[i].length;
  }
  const out = new Float32Array(total);
  let offset = 0;
  for (let i = 0; i < chunks.length; i++) {
    out.set(chunks[i], offset);
    offset += chunks[i].length;
  }
  return out;
}

const DEFAULT_LOOP_FX: LoopFxState = {
  hpFilter: false,
  lpFilter: false,
  hpCutoff: 480,
  lpCutoff: 1100,
  filterResonance: 2.8,
  stutter: 'none',
  delay: false,
  flanger: false,
  reverb: false,
};

const MAX_ACTIVE_VOICES = 24;

function finiteOr(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function seededUnit(a: number, b: number, c: number): number {
  let x = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  x = x ^ (x >>> 16);
  return (x >>> 0) / 4294967296;
}

function makeDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
  const k = amount * 65;
  const nSamples = 1024;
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

function createReverbImpulse(ctx: BaseAudioContext, durationSec: number): AudioBuffer {
  const sr = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sr * durationSec));
  const impulse = ctx.createBuffer(2, length, sr);
  const fadeInSamples = Math.min(length, Math.floor(sr * 0.008));
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.pow(1 - t, 2.5);
      const fadeIn = i < fadeInSamples ? i / fadeInSamples : 1;
      data[i] = (Math.random() * 2 - 1) * env * fadeIn;
    }
  }
  return impulse;
}

interface ActiveVoice {
  partId: number;
  src: AudioBufferSourceNode;
  envGain: GainNode;
  lfo: OscillatorNode | null;
  baseRate: number;
  cleanup: () => void;
}

export class ElectribeAudioEngine {
  private ctx: AudioContext | null = null;
  private samples = new Map<string, AudioBuffer>();

  // Cached curves & impulses to avoid GC churn and audio clicks
  private driveCurveCache = new Map<number, Float32Array<ArrayBuffer>>();
  private reverbImpulseCache = new Map<number, AudioBuffer>();

  private dryBus!: GainNode;
  private dryMixGain!: GainNode;
  private perfReverbSend!: GainNode;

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

  private masterFilter!: BiquadFilterNode;

  // Live Master Flanger (pre-allocated, zero runtime allocation)
  private flangerInput!: GainNode;
  private flangerDry!: GainNode;
  private flangerDelay!: DelayNode;
  private flangerFeedback!: GainNode;
  private flangerWet!: GainNode;
  private flangerLfo!: OscillatorNode;
  private flangerLfoGain!: GainNode;

  // Live Master Loop HP & LP Filters (pre-allocated, zero runtime allocation)
  private loopHpInput!: GainNode;
  private loopHpDry!: GainNode;
  private loopHpNode!: BiquadFilterNode;
  private loopHpWet!: GainNode;

  private loopLpInput!: GainNode;
  private loopLpDry!: GainNode;
  private loopLpNode!: BiquadFilterNode;
  private loopLpWet!: GainNode;

  // Live Master Loop Delay (pre-allocated, artifact-free slew & bandpass-damped feedback)
  private loopDelayInput!: GainNode;
  private loopDelayDry!: GainNode;
  private loopDelayNode!: DelayNode;
  private loopDelayHp!: BiquadFilterNode;
  private loopDelayDamp!: BiquadFilterNode;
  private loopDelayFeedback!: GainNode;
  private loopDelayWet!: GainNode;

  private masterCompressor!: DynamicsCompressorNode;
  private masterGain!: GainNode;
  public analyser: AnalyserNode | null = null;

  private isPlaying = false;
  private timerId: number | null = null;
  private playSessionId = 0;
  private pendingStepTimers = new Set<number>();

  private currentStep = 0;
  private barStep = 0;
  private nextStepTime = 0;
  private patternRef: PatternState | null = null;
  private lastEffectsRef: EffectsState | null = null;
  private onStepChange: ((step: number) => void) | null = null;

  private lastReverbDecayBucket = -1;
  private reverbSwapTimer: number | null = null;

  private activeVoices = new Set<ActiveVoice>();

  // Live Loop FX state
  private loopFx: LoopFxState = { ...DEFAULT_LOOP_FX };
  private loopFxXy = { x: 0.5, y: 0.65 };
  private stutterAnchorStep = 0;
  private stutterTick = 0;

  // Live Master Resampling Recorder state
  private recorderNode: AudioWorkletNode | null = null;
  private recorderFallbackNode: ScriptProcessorNode | null = null;
  private recorderInitPromise: Promise<void> | null = null;
  private recordSessionId = 0;
  private recordActive = false;
  private recordStopping = false;
  private recordStartFrame = 0;
  private recordStopFrame = Infinity;
  private recordTargetSteps = 16;
  private recordStepsDone = 0;
  private recordMeta: { patternName: string; bpm: number; stepCount: number } | null = null;
  private recordTimers = new Set<number>();
  private recordCallbacks: {
    onStep: (step: number) => void;
    onCountInBeat: (beat: number) => void;
    onRecordStart: () => void;
    onComplete: (take: RecordedTake) => void;
    onCancel: () => void;
  } | null = null;
  private fallbackChunksL: Float32Array[] = [];
  private fallbackChunksR: Float32Array[] = [];

  private getDriveCurve(amount: number): Float32Array<ArrayBuffer> {
    const bucket = Math.max(0, Math.min(50, Math.round(amount * 50)));
    let curve = this.driveCurveCache.get(bucket);
    if (!curve) {
      curve = makeDistortionCurve(bucket / 50);
      this.driveCurveCache.set(bucket, curve);
    }
    return curve;
  }

  public async ensureInitialized(effects: EffectsState): Promise<AudioContext> {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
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
    this.dryMixGain = ctx.createGain();
    this.dryMixGain.gain.value = 1;
    this.perfReverbSend = ctx.createGain();
    this.perfReverbSend.gain.value = 0;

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

    // Reverb (quantized impulse cache to avoid buffer-swap clicks & memory churn)
    this.reverbInput = ctx.createGain();
    this.convolver = ctx.createConvolver();
    const initialBucket = Math.max(1, Math.min(14, Math.round(effects.reverb.decay * 4)));
    const initBuf = createReverbImpulse(ctx, initialBucket / 4);
    this.reverbImpulseCache.set(initialBucket, initBuf);
    this.convolver.buffer = initBuf;
    this.lastReverbDecayBucket = initialBucket;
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

    // Master Filter, Flanger & Loop HP/LP Filter Bus
    this.masterFilter = ctx.createBiquadFilter();

    // Live Master Flanger
    this.flangerInput = ctx.createGain();
    this.flangerDry = ctx.createGain();
    this.flangerDry.gain.value = 1;
    this.flangerDelay = ctx.createDelay(0.05);
    this.flangerDelay.delayTime.value = 0.0045;
    this.flangerFeedback = ctx.createGain();
    this.flangerFeedback.gain.value = 0;
    this.flangerWet = ctx.createGain();
    this.flangerWet.gain.value = 0;
    this.flangerLfo = ctx.createOscillator();
    this.flangerLfo.type = 'sine';
    this.flangerLfo.frequency.value = 1.1;
    this.flangerLfoGain = ctx.createGain();
    this.flangerLfoGain.gain.value = 0;
    this.flangerLfo.connect(this.flangerLfoGain);
    this.flangerLfoGain.connect(this.flangerDelay.delayTime);
    this.flangerLfo.start();

    // Live Master Loop HP & LP Filters (parallel crossfades for click-free bypass)
    this.loopHpInput = ctx.createGain();
    this.loopHpDry = ctx.createGain();
    this.loopHpDry.gain.value = 1;
    this.loopHpNode = ctx.createBiquadFilter();
    this.loopHpNode.type = 'highpass';
    this.loopHpNode.frequency.value = this.loopFx.hpCutoff;
    this.loopHpNode.Q.value = this.loopFx.filterResonance;
    this.loopHpWet = ctx.createGain();
    this.loopHpWet.gain.value = 0;

    this.loopLpInput = ctx.createGain();
    this.loopLpDry = ctx.createGain();
    this.loopLpDry.gain.value = 1;
    this.loopLpNode = ctx.createBiquadFilter();
    this.loopLpNode.type = 'lowpass';
    this.loopLpNode.frequency.value = this.loopFx.lpCutoff;
    this.loopLpNode.Q.value = this.loopFx.filterResonance;
    this.loopLpWet = ctx.createGain();
    this.loopLpWet.gain.value = 0;

    // Live Master Loop Delay (warm bandpass feedback loop + slew-limited time for zero artifacts)
    this.loopDelayInput = ctx.createGain();
    this.loopDelayDry = ctx.createGain();
    this.loopDelayDry.gain.value = 1;
    this.loopDelayNode = ctx.createDelay(1.0);
    this.loopDelayNode.delayTime.value = 0.28;
    this.loopDelayHp = ctx.createBiquadFilter();
    this.loopDelayHp.type = 'highpass';
    this.loopDelayHp.frequency.value = 140;
    this.loopDelayDamp = ctx.createBiquadFilter();
    this.loopDelayDamp.type = 'lowpass';
    this.loopDelayDamp.frequency.value = 3600;
    this.loopDelayFeedback = ctx.createGain();
    this.loopDelayFeedback.gain.value = 0;
    this.loopDelayWet = ctx.createGain();
    this.loopDelayWet.gain.value = 0;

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

    this.dryBus.connect(this.dryMixGain);
    this.dryBus.connect(this.perfReverbSend);
    this.perfReverbSend.connect(this.reverbInput);

    this.dryMixGain.connect(this.masterFilter);
    this.delayWet.connect(this.masterFilter);
    this.reverbWet.connect(this.masterFilter);
    this.chorusWet.connect(this.masterFilter);

    this.masterFilter.connect(this.flangerInput);

    this.flangerInput.connect(this.flangerDry);
    this.flangerInput.connect(this.flangerDelay);
    this.flangerDelay.connect(this.flangerFeedback);
    this.flangerFeedback.connect(this.flangerDelay);
    this.flangerDelay.connect(this.flangerWet);

    this.flangerDry.connect(this.loopHpInput);
    this.flangerWet.connect(this.loopHpInput);

    this.loopHpInput.connect(this.loopHpDry);
    this.loopHpInput.connect(this.loopHpNode);
    this.loopHpNode.connect(this.loopHpWet);

    this.loopHpDry.connect(this.loopLpInput);
    this.loopHpWet.connect(this.loopLpInput);

    this.loopLpInput.connect(this.loopLpDry);
    this.loopLpInput.connect(this.loopLpNode);
    this.loopLpNode.connect(this.loopLpWet);

    this.loopLpDry.connect(this.loopDelayInput);
    this.loopLpWet.connect(this.loopDelayInput);

    this.loopDelayInput.connect(this.loopDelayDry);
    this.loopDelayInput.connect(this.loopDelayNode);
    this.loopDelayNode.connect(this.loopDelayHp);
    this.loopDelayHp.connect(this.loopDelayDamp);
    this.loopDelayDamp.connect(this.loopDelayFeedback);
    this.loopDelayFeedback.connect(this.loopDelayNode);
    this.loopDelayDamp.connect(this.loopDelayWet);

    this.loopDelayDry.connect(this.masterCompressor);
    this.loopDelayWet.connect(this.masterCompressor);
    this.masterCompressor.connect(this.masterGain);
    this.masterGain.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    this.updateEffects(effects);
  }

  public updateEffects(effects: EffectsState) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const safeTime = Math.max(0.02, Math.min(1.4, finiteOr(effects.delay.time, 0.28)));
    const safeFeedback = Math.max(0, Math.min(0.84, finiteOr(effects.delay.feedback, 0.3)));
    const safeDelayMix = Math.max(0, Math.min(1, finiteOr(effects.delay.mix, 0)));

    this.delayNode.delayTime.setTargetAtTime(safeTime, now, 0.025);
    this.delayFeedback.gain.setTargetAtTime(effects.delay.enabled ? safeFeedback : 0, now, 0.025);
    this.delayWet.gain.setTargetAtTime(effects.delay.enabled ? safeDelayMix : 0, now, 0.025);

    this.applyReverbParams(effects);

    this.chorusLfo.frequency.setTargetAtTime(
      Math.max(0.1, Math.min(10, finiteOr(effects.chorus.rate, 1.4))),
      now,
      0.025
    );
    this.chorusLfoGain.gain.setTargetAtTime(
      effects.chorus.enabled ? Math.max(0, Math.min(1, finiteOr(effects.chorus.depth, 0.45))) * 0.008 : 0,
      now,
      0.025
    );
    this.chorusWet.gain.setTargetAtTime(
      effects.chorus.enabled ? Math.max(0, Math.min(1, finiteOr(effects.chorus.mix, 0))) : 0,
      now,
      0.025
    );

    this.masterFilter.type = effects.masterFilter.type === 'highpass' ? 'highpass' : 'lowpass';
    this.masterFilter.frequency.setTargetAtTime(
      Math.max(40, Math.min(18500, finiteOr(effects.masterFilter.cutoff, 17500))),
      now,
      0.018
    );
    this.masterFilter.Q.setTargetAtTime(
      Math.max(0.5, Math.min(14, finiteOr(effects.masterFilter.resonance, 1))),
      now,
      0.018
    );

    this.masterGain.gain.setTargetAtTime(
      Math.max(0, Math.min(1.1, finiteOr(effects.masterVolume, 0.85))),
      now,
      0.018
    );
  }

  private applyReverbParams(effects: EffectsState) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const x = this.loopFxXy.x;
    const y = this.loopFxXy.y;
    const liveRevActive = this.loopFx.reverb;

    const effectiveDecay = liveRevActive ? 0.45 + y * 2.95 : effects.reverb.decay;
    const decayBucket = Math.max(1, Math.min(14, Math.round(effectiveDecay * 4)));

    const patternMix = effects.reverb.enabled ? Math.max(0, Math.min(1, effects.reverb.mix)) : 0;
    const targetRevMix = liveRevActive ? Math.max(patternMix, 0.38 + x * 0.58) : patternMix;
    const targetPerfSend = liveRevActive ? 0.35 + x * 0.72 : 0;
    const targetDryMix = liveRevActive ? 1 - Math.max(0, x - 0.55) * 0.85 : 1;

    this.perfReverbSend.gain.setTargetAtTime(targetPerfSend, now, 0.02);
    this.dryMixGain.gain.setTargetAtTime(targetDryMix, now, 0.02);

    if (decayBucket !== this.lastReverbDecayBucket) {
      this.lastReverbDecayBucket = decayBucket;
      if (this.reverbSwapTimer !== null) {
        clearTimeout(this.reverbSwapTimer);
        this.reverbSwapTimer = null;
      }

      const loadCachedBuffer = () => {
        if (!this.ctx) return null;
        let buf = this.reverbImpulseCache.get(decayBucket);
        if (!buf) {
          buf = createReverbImpulse(this.ctx, decayBucket / 4);
          if (this.reverbImpulseCache.size >= 10) {
            const firstKey = this.reverbImpulseCache.keys().next().value;
            if (firstKey !== undefined) this.reverbImpulseCache.delete(firstKey);
          }
          this.reverbImpulseCache.set(decayBucket, buf);
        }
        return buf;
      };

      // Instant swap with zero timer overhead when reverb wet output is silent
      if (targetRevMix <= 0.005) {
        this.reverbWet.gain.setTargetAtTime(0, now, 0.008);
        const buf = loadCachedBuffer();
        if (buf) this.convolver.buffer = buf;
      } else {
        this.reverbWet.gain.setTargetAtTime(0, now, 0.008);
        this.reverbSwapTimer = window.setTimeout(() => {
          this.reverbSwapTimer = null;
          if (!this.ctx) return;
          const buf = loadCachedBuffer();
          if (buf) this.convolver.buffer = buf;
          const latestFx = this.patternRef?.effects ?? effects;
          const pMix = latestFx.reverb.enabled ? Math.max(0, Math.min(1, latestFx.reverb.mix)) : 0;
          const mixOut = this.loopFx.reverb ? Math.max(pMix, 0.38 + this.loopFxXy.x * 0.58) : pMix;
          this.reverbWet.gain.setTargetAtTime(mixOut, this.ctx.currentTime, 0.02);
        }, 24);
      }
    } else if (this.reverbSwapTimer === null) {
      this.reverbWet.gain.setTargetAtTime(targetRevMix, now, 0.02);
    }
  }

  private applyFlangerParams() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const x = this.loopFxXy.x;
    const y = this.loopFxXy.y;

    if (this.loopFx.flanger) {
      const rateHz = 0.16 + Math.pow(x, 1.45) * 6.0;
      const baseDelay = 0.0038 + x * 0.0038;
      const lfoDepth = 0.0025 + y * 0.0008;
      const feedback = 0.22 + y * 0.62;
      const wet = 0.55 + y * 0.28;

      this.flangerLfo.frequency.setTargetAtTime(rateHz, now, 0.02);
      this.flangerDelay.delayTime.setTargetAtTime(baseDelay, now, 0.02);
      this.flangerLfoGain.gain.setTargetAtTime(lfoDepth, now, 0.02);
      this.flangerFeedback.gain.setTargetAtTime(Math.min(0.84, feedback), now, 0.02);
      this.flangerDry.gain.setTargetAtTime(0.65, now, 0.02);
      this.flangerWet.gain.setTargetAtTime(wet, now, 0.02);
    } else {
      this.flangerLfoGain.gain.setTargetAtTime(0, now, 0.015);
      this.flangerFeedback.gain.setTargetAtTime(0, now, 0.015);
      this.flangerWet.gain.setTargetAtTime(0, now, 0.018);
      this.flangerDry.gain.setTargetAtTime(1, now, 0.018);
    }
  }

  private applyLoopFilterParams() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const hpCutoff = Math.max(60, Math.min(6500, this.loopFx.hpCutoff));
    const lpCutoff = Math.max(120, Math.min(16500, this.loopFx.lpCutoff));
    const resonance = Math.max(0.5, Math.min(11, this.loopFx.filterResonance));

    this.loopHpNode.frequency.setTargetAtTime(hpCutoff, now, 0.014);
    this.loopHpNode.Q.setTargetAtTime(resonance, now, 0.014);
    if (this.loopFx.hpFilter) {
      this.loopHpDry.gain.setTargetAtTime(0, now, 0.012);
      this.loopHpWet.gain.setTargetAtTime(1, now, 0.012);
    } else {
      this.loopHpWet.gain.setTargetAtTime(0, now, 0.012);
      this.loopHpDry.gain.setTargetAtTime(1, now, 0.012);
    }

    this.loopLpNode.frequency.setTargetAtTime(lpCutoff, now, 0.014);
    this.loopLpNode.Q.setTargetAtTime(resonance, now, 0.014);
    if (this.loopFx.lpFilter) {
      this.loopLpDry.gain.setTargetAtTime(0, now, 0.012);
      this.loopLpWet.gain.setTargetAtTime(1, now, 0.012);
    } else {
      this.loopLpWet.gain.setTargetAtTime(0, now, 0.012);
      this.loopLpDry.gain.setTargetAtTime(1, now, 0.012);
    }
  }

  private applyLoopDelayParams(engaging = false) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const x = Math.max(0, Math.min(1, finiteOr(this.loopFxXy.x, 0.5)));
    const y = Math.max(0, Math.min(1, finiteOr(this.loopFxXy.y, 0.5)));

    // Safe musical delay range (90ms - 580ms) prevents short comb artifacts;
    // capped feedback (<= 0.72) and 95ms delay-time slew prevent zipper clicks & self-oscillation.
    const targetDelayTime = 0.09 + x * 0.49;
    const targetFeedback = Math.min(0.72, 0.14 + y * 0.58);
    const targetWet = Math.min(0.68, 0.24 + y * 0.44);

    if (this.loopFx.delay) {
      this.loopDelayNode.delayTime.setTargetAtTime(targetDelayTime, now, engaging ? 0.02 : 0.095);
      this.loopDelayFeedback.gain.setTargetAtTime(targetFeedback, now, 0.024);
      this.loopDelayDry.gain.setTargetAtTime(1, now, 0.02);
      this.loopDelayWet.gain.setTargetAtTime(targetWet, now, 0.022);
    } else {
      this.loopDelayFeedback.gain.setTargetAtTime(0, now, 0.022);
      this.loopDelayWet.gain.setTargetAtTime(0, now, 0.022);
      this.loopDelayDry.gain.setTargetAtTime(1, now, 0.02);
    }
  }

  public setLoopFxXy(x: number, y: number) {
    this.loopFxXy = {
      x: Math.max(0, Math.min(1, finiteOr(x, 0.5))),
      y: Math.max(0, Math.min(1, finiteOr(y, 0.5))),
    };
    if (this.loopFx.hpFilter) {
      this.loopFx.hpCutoff = Math.round(60 * Math.pow(6500 / 60, this.loopFxXy.x));
      this.loopFx.filterResonance = Number((0.7 + this.loopFxXy.y * 9.5).toFixed(1));
    }
    if (this.loopFx.lpFilter) {
      this.loopFx.lpCutoff = Math.round(120 * Math.pow(16000 / 120, this.loopFxXy.x));
      this.loopFx.filterResonance = Number((0.7 + this.loopFxXy.y * 9.5).toFixed(1));
    }
    if (!this.ctx) return;
    if (this.loopFx.hpFilter || this.loopFx.lpFilter) {
      this.applyLoopFilterParams();
    }
    if (this.loopFx.delay) {
      this.applyLoopDelayParams(false);
    }
    if (this.loopFx.flanger) {
      this.applyFlangerParams();
    }
    if (this.loopFx.reverb && this.patternRef) {
      this.applyReverbParams(this.patternRef.effects);
    }
  }

  public setLoopFx(next: LoopFxState) {
    const prev = this.loopFx;
    this.loopFx = { ...next };

    if (prev.stutter === 'none' && next.stutter !== 'none') {
      const stepCount = Math.max(1, this.patternRef?.stepCount ?? 16);
      this.stutterAnchorStep = this.currentStep % stepCount;
      this.stutterTick = 0;
    } else if (prev.stutter !== 'none' && next.stutter === 'none') {
      const stepCount = Math.max(1, this.patternRef?.stepCount ?? 16);
      this.currentStep = this.barStep % stepCount;
    }

    if (!this.ctx) return;

    if (
      prev.hpFilter !== next.hpFilter ||
      prev.lpFilter !== next.lpFilter ||
      prev.hpCutoff !== next.hpCutoff ||
      prev.lpCutoff !== next.lpCutoff ||
      prev.filterResonance !== next.filterResonance
    ) {
      this.applyLoopFilterParams();
    }
    if (prev.delay !== next.delay) {
      this.applyLoopDelayParams(!prev.delay && next.delay);
    }
    if (prev.flanger !== next.flanger) {
      this.applyFlangerParams();
    }
    if (prev.reverb !== next.reverb && this.patternRef) {
      this.applyReverbParams(this.patternRef.effects);
    }
  }

  public isContextRunning(): boolean {
    return this.ctx?.state === 'running';
  }

  public async registerCustomSample(
    id: string,
    arrayBuffer: ArrayBuffer,
    effects?: EffectsState
  ): Promise<void> {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      this.samples = buildSampleBank(this.ctx);
      if (effects) {
        this.buildMasterGraph(effects);
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    const decoded = await this.ctx.decodeAudioData(arrayBuffer.slice(0));
    this.samples.set(id, decoded);
  }

  public getSampleDuration(sampleId: string): number | null {
    return this.samples.get(sampleId)?.duration ?? null;
  }

  private chokeVoicesForPart(partId: number, when: number) {
    // Closed Hat (3) chokes ringing Open Hat (4) for clean hardware groove
    if (partId === 3) {
      for (const v of this.activeVoices) {
        if (v.partId === 4) {
          try {
            v.envGain.gain.cancelScheduledValues(when);
            v.envGain.gain.setTargetAtTime(0.0001, when, 0.003);
            v.src.stop(when + 0.018);
          } catch {
            // ignore already-stopped voice
          }
        }
      }
    }

    // Hard polyphony cap to protect mobile CPU
    if (this.activeVoices.size >= MAX_ACTIVE_VOICES) {
      const oldest = this.activeVoices.values().next().value as ActiveVoice | undefined;
      if (oldest) {
        try {
          oldest.envGain.gain.cancelScheduledValues(when);
          oldest.envGain.gain.setTargetAtTime(0.0001, when, 0.002);
          oldest.src.stop(when + 0.012);
        } catch {
          // ignore
        }
        this.activeVoices.delete(oldest);
      }
    }
  }

  public triggerPart(
    part: DrumPart,
    time?: number,
    accent = false,
    pitchOffset = 0,
    velocityScale = 1
  ) {
    if (!this.ctx) return;
    const buffer = this.samples.get(part.sampleId);
    if (!buffer) return;

    const ctx = this.ctx;
    const when = Math.max(ctx.currentTime, time ?? ctx.currentTime);
    const totalPitch = Math.max(-24, Math.min(24, finiteOr(part.pitch, 0) + finiteOr(pitchOffset, 0)));
    const rate = Math.pow(2, totalPitch / 12);

    this.chokeVoicesForPart(part.id, when);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.setValueAtTime(rate, when);

    let shaper: WaveShaperNode | null = null;
    let voiceOut: AudioNode = src;
    const safeDrive = Math.max(0, Math.min(1, finiteOr(part.drive, 0)));
    if (safeDrive > 0.02) {
      shaper = ctx.createWaveShaper();
      shaper.curve = this.getDriveCurve(safeDrive);
      src.connect(shaper);
      voiceOut = shaper;
    }

    // Per-part Lowpass Filter + Filter EG Int sweep
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const baseCut = Math.max(60, Math.min(18000, finiteOr(part.filter?.cutoff, 14000)));
    const egInt = Math.max(-1, Math.min(1, finiteOr(part.filter?.egInt, 0)));
    const safeDecay = Math.max(0.05, Math.min(1, finiteOr(part.decay, 0.85)));

    const startFreq =
      Math.abs(egInt) > 0.04
        ? Math.max(60, Math.min(18500, baseCut * Math.pow(2, egInt * 3.0)))
        : baseCut;

    if (Math.abs(egInt) > 0.04) {
      filter.frequency.setValueAtTime(startFreq, when);
      filter.frequency.exponentialRampToValueAtTime(baseCut, when + 0.04 + safeDecay * 0.25);
    } else {
      filter.frequency.setValueAtTime(baseCut, when);
    }
    filter.Q.setValueAtTime(Math.max(0.5, Math.min(14, finiteOr(part.filter?.resonance, 1))), when);
    voiceOut.connect(filter);

    // Optional LFO Modulation on Cutoff or Pitch (bounded to prevent negative frequency pops)
    let lfo: OscillatorNode | null = null;
    let lfoGain: GainNode | null = null;
    const modDepth = Math.max(0, Math.min(1, finiteOr(part.modulation?.depth, 0)));
    const modSpeed = Math.max(0.2, Math.min(20, finiteOr(part.modulation?.speed, 4)));
    if (part.modulation && modDepth > 0.03) {
      lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(modSpeed, when);
      lfoGain = ctx.createGain();
      if (part.modulation.dest === 'pitch') {
        lfoGain.gain.setValueAtTime(modDepth * 320, when);
        lfo.connect(lfoGain);
        lfoGain.connect(src.detune);
      } else {
        const safeModBase = Math.min(startFreq, baseCut);
        lfoGain.gain.setValueAtTime(modDepth * safeModBase * 0.42, when);
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
      }
      lfo.start(when);
    }

    // Click-free Attack + Decay + Trim Amp Envelope (strictly monotonic timestamps)
    const startNorm = Math.max(0, Math.min(0.95, finiteOr(part.sampleStart, 0)));
    const endNorm = Math.max(startNorm + 0.04, Math.min(1, finiteOr(part.sampleEnd, 1)));
    const trimOffsetSec = buffer.duration * startNorm;
    const safeSpanSec = Math.max(
      0.02,
      Math.min(buffer.duration - trimOffsetSec, buffer.duration * (endNorm - startNorm))
    );

    const envGain = ctx.createGain();
    const safeVelScale = Math.max(0.1, Math.min(2, finiteOr(velocityScale, 1)));
    const velBoost = (accent ? 1.18 : 0.92) * safeVelScale;
    const safeLevel = Math.max(0, Math.min(1.2, finiteOr(part.level, 0.8)));
    const targetGain = Math.max(0.001, Math.min(1.3, safeLevel * velBoost));
    const maxDur = Math.max(0.02, safeSpanSec / Math.max(0.2, rate));
    const minAttack = startNorm > 0.005 ? 0.0035 : 0.0015;
    const safeAttack = Math.max(0, Math.min(1, finiteOr(part.attack, 0)));
    const attackSec = Math.min(maxDur * 0.4, Math.max(minAttack, safeAttack * 0.09));
    const decayTime = Math.max(0.03, maxDur * Math.pow(safeDecay, 1.35));
    const voiceLen = Math.max(attackSec + 0.015, Math.min(maxDur, decayTime + 0.02));
    const stopAt = when + voiceLen;
    const peakAt = when + attackSec;
    const fadeOutStart = Math.max(peakAt + 0.005, stopAt - 0.007);

    envGain.gain.setValueAtTime(0.0001, when);
    envGain.gain.linearRampToValueAtTime(targetGain, peakAt);

    if (safeDecay < 0.96 && fadeOutStart > peakAt + 0.012) {
      const expEnd = Math.max(peakAt + 0.01, Math.min(fadeOutStart, when + decayTime));
      envGain.gain.exponentialRampToValueAtTime(0.0015, expEnd);
    } else if (endNorm < 0.999 && fadeOutStart > peakAt + 0.004) {
      envGain.gain.setValueAtTime(targetGain, fadeOutStart);
    }
    envGain.gain.linearRampToValueAtTime(0.0001, stopAt - 0.001);

    filter.connect(envGain);

    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, finiteOr(part.pan, 0))), when);
    envGain.connect(panner);
    panner.connect(this.dryBus);

    // Per-part IFX / MFX sends (reuse a single send only when non-zero)
    const sendNodes: GainNode[] = [];
    const fxScale = part.ifxOn ? 1 : 0.25;
    const dSendAmt = Math.max(0, Math.min(1, finiteOr(part.delaySend, 0))) * fxScale;
    const rSendAmt = Math.max(0, Math.min(1, finiteOr(part.reverbSend, 0))) * fxScale;
    const cBaseAmt = Math.max(Math.max(0, Math.min(1, finiteOr(part.chorusSend, 0))), part.ifxOn ? 0.55 : 0);
    if (dSendAmt > 0.01) {
      const dSend = ctx.createGain();
      dSend.gain.setValueAtTime(dSendAmt, when);
      panner.connect(dSend);
      dSend.connect(this.delayInput);
      sendNodes.push(dSend);
    }
    if (rSendAmt > 0.01) {
      const rSend = ctx.createGain();
      rSend.gain.setValueAtTime(rSendAmt, when);
      panner.connect(rSend);
      rSend.connect(this.reverbInput);
      sendNodes.push(rSend);
    }
    if (cBaseAmt * fxScale > 0.01) {
      const cSend = ctx.createGain();
      cSend.gain.setValueAtTime(cBaseAmt * fxScale, when);
      panner.connect(cSend);
      cSend.connect(this.chorusInput);
      sendNodes.push(cSend);
    }

    const cleanup = () => {
      try {
        src.disconnect();
        shaper?.disconnect();
        filter.disconnect();
        lfo?.disconnect();
        lfoGain?.disconnect();
        envGain.disconnect();
        panner.disconnect();
        for (const sn of sendNodes) sn.disconnect();
      } catch {
        // ignore cleanup disconnect errors
      }
    };

    const voice: ActiveVoice = {
      partId: part.id,
      src,
      envGain,
      lfo,
      baseRate: rate,
      cleanup,
    };
    this.activeVoices.add(voice);

    src.onended = () => {
      this.activeVoices.delete(voice);
      cleanup();
    };

    src.start(when, trimOffsetSec);
    src.stop(stopAt);
    if (lfo) lfo.stop(stopAt);
  }

  public setPatternRef(pattern: PatternState) {
    this.patternRef = pattern;
    if (this.ctx && this.lastEffectsRef !== pattern.effects) {
      this.lastEffectsRef = pattern.effects;
      this.updateEffects(pattern.effects);
    }
  }

  private clearRecordTimers() {
    for (const tid of this.recordTimers) {
      clearTimeout(tid);
    }
    this.recordTimers.clear();
  }

  private triggerCountInClick(when: number, isDownbeat: boolean) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isDownbeat ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isDownbeat ? 1320 : 880, when);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(isDownbeat ? 0.26 : 0.18, when + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, when + (isDownbeat ? 0.065 : 0.048));
    osc.connect(g);
    // Route directly to ctx.destination so Count-In metronome is never captured by master recorder
    g.connect(ctx.destination);
    osc.start(when);
    osc.stop(when + 0.075);
    osc.onended = () => {
      try {
        osc.disconnect();
        g.disconnect();
      } catch {
        // ignore
      }
    };
  }

  private async ensureRecorderTap(): Promise<void> {
    if (!this.ctx || !this.analyser) return;
    if (this.recorderNode || this.recorderFallbackNode) return;
    if (this.recorderInitPromise) return this.recorderInitPromise;

    this.recorderInitPromise = (async () => {
      if (!this.ctx || !this.analyser) return;
      const ctx = this.ctx;

      const sink = ctx.createGain();
      sink.gain.value = 0;
      sink.connect(ctx.destination);

      if (typeof AudioWorkletNode !== 'undefined' && ctx.audioWorklet) {
        try {
          const blob = new Blob([RECORDER_PROCESSOR_CODE], { type: 'application/javascript' });
          const url = URL.createObjectURL(blob);
          try {
            await ctx.audioWorklet.addModule(url);
          } finally {
            URL.revokeObjectURL(url);
          }
          const node = new AudioWorkletNode(ctx, 'cudrumz-master-recorder', {
            numberOfInputs: 1,
            numberOfOutputs: 1,
            outputChannelCount: [2],
            channelCount: 2,
            channelCountMode: 'explicit',
          });
          node.port.onmessage = (
            e: MessageEvent<{ type?: string; chunksL?: Float32Array[]; chunksR?: Float32Array[] }>
          ) => {
            if (e.data?.type === 'complete') {
              this.finalizeRecordedChunks(e.data.chunksL ?? [], e.data.chunksR ?? []);
            }
          };
          this.analyser.connect(node);
          node.connect(sink);
          this.recorderNode = node;
          return;
        } catch {
          // Fall through cleanly to ScriptProcessorNode fallback
        }
      }

      const sp = ctx.createScriptProcessor(1024, 2, 2);
      sp.onaudioprocess = (ev: AudioProcessingEvent) => {
        if (!this.recordActive || !this.ctx) return;
        const sr = this.ctx.sampleRate;
        const inL = ev.inputBuffer.getChannelData(0);
        const inR = ev.inputBuffer.numberOfChannels > 1 ? ev.inputBuffer.getChannelData(1) : inL;
        const len = inL.length;
        const endSec =
          ev.playbackTime && ev.playbackTime > 0 ? ev.playbackTime : this.ctx.currentTime + len / sr;
        const blockStart = Math.round(endSec * sr) - len;
        const blockEnd = blockStart + len;
        if (blockEnd <= this.recordStartFrame) return;

        const sliceFrom = Math.max(0, this.recordStartFrame - blockStart);
        const sliceTo = Math.min(len, this.recordStopFrame - blockStart);
        if (sliceTo > sliceFrom) {
          this.fallbackChunksL.push(inL.slice(sliceFrom, sliceTo));
          this.fallbackChunksR.push(inR.slice(sliceFrom, sliceTo));
        }
        if (blockEnd >= this.recordStopFrame) {
          const chunksL = this.fallbackChunksL;
          const chunksR = this.fallbackChunksR;
          this.fallbackChunksL = [];
          this.fallbackChunksR = [];
          this.finalizeRecordedChunks(chunksL, chunksR);
        }
      };
      this.analyser.connect(sp);
      sp.connect(sink);
      this.recorderFallbackNode = sp;
    })();

    try {
      await this.recorderInitPromise;
    } finally {
      this.recorderInitPromise = null;
    }
  }

  private finalizeRecordedChunks(chunksL: Float32Array[], chunksR: Float32Array[]) {
    if (!this.recordActive || !this.ctx) return;
    const sr = this.ctx.sampleRate;
    const callbacks = this.recordCallbacks;
    const meta = this.recordMeta;

    this.recordActive = false;
    this.recordStopping = false;
    this.recordCallbacks = null;
    this.recordMeta = null;
    this.recordStopFrame = Infinity;
    this.clearRecordTimers();

    this.stopInternal(false);

    if (!meta || !callbacks) return;

    const mergedL = mergeFloatChunks(chunksL);
    const mergedR = mergeFloatChunks(chunksR);
    const totalFrames = Math.min(mergedL.length, mergedR.length);
    if (totalFrames <= 0) {
      callbacks.onCancel();
      return;
    }

    const blob = encodeStereoPcmWav(mergedL, mergedR, sr, 0, totalFrames);
    callbacks.onComplete({
      blob,
      patternName: meta.patternName,
      bpm: meta.bpm,
      stepCount: meta.stepCount,
      durationSec: totalFrames / sr,
      createdAt: Date.now(),
    });
  }

  public async startLiveRecording(
    pattern: PatternState,
    callbacks: {
      onStep: (step: number) => void;
      onCountInBeat: (beat: number) => void;
      onRecordStart: () => void;
      onComplete: (take: RecordedTake) => void;
      onCancel: () => void;
    }
  ) {
    this.stop();
    const sessionId = ++this.recordSessionId;
    const ctx = await this.ensureInitialized(pattern.effects);
    await this.ensureRecorderTap();
    if (this.recordSessionId !== sessionId) return;

    this.patternRef = pattern;
    this.lastEffectsRef = pattern.effects;
    this.onStepChange = callbacks.onStep;

    const sr = ctx.sampleRate;
    const stepCount = Math.max(1, Math.min(64, Math.round(pattern.stepCount)));
    const bpm = Math.max(40, Math.min(240, pattern.bpm));
    const beatSec = 60.0 / bpm;

    const countInStart = ctx.currentTime + 0.06;
    const recordStartTime = countInStart + 4 * beatSec;
    const startFrame = Math.round(recordStartTime * sr);

    this.recordActive = true;
    this.recordStopping = false;
    this.recordStartFrame = startFrame;
    this.recordStopFrame = Infinity;
    this.recordTargetSteps = stepCount;
    this.recordStepsDone = 0;
    this.recordMeta = { patternName: pattern.name, bpm, stepCount };
    this.recordCallbacks = callbacks;
    this.fallbackChunksL = [];
    this.fallbackChunksR = [];

    this.recorderNode?.port.postMessage({ cmd: 'arm', startFrame });

    // Schedule 4 audible count-in clicks directly to ctx.destination
    for (let i = 0; i < 4; i++) {
      const clickTime = countInStart + i * beatSec;
      this.triggerCountInClick(clickTime, i === 0);
      const beatMs = Math.max(0, (clickTime - ctx.currentTime) * 1000);
      const tid = window.setTimeout(() => {
        this.recordTimers.delete(tid);
        if (this.recordActive && this.recordSessionId === sessionId) {
          callbacks.onCountInBeat(i + 1);
        }
      }, beatMs);
      this.recordTimers.add(tid);
    }

    // Arm sequencer slightly before Beat 5 so Step 0 schedules precisely at recordStartTime
    const armDelayMs = Math.max(0, (recordStartTime - ctx.currentTime - 0.085) * 1000);
    const startTid = window.setTimeout(() => {
      this.recordTimers.delete(startTid);
      if (!this.recordActive || this.recordSessionId !== sessionId || !this.ctx) return;

      this.playSessionId++;
      this.isPlaying = true;
      this.currentStep = 0;
      this.barStep = 0;
      this.stutterAnchorStep = 0;
      this.stutterTick = 0;
      this.nextStepTime = recordStartTime;

      callbacks.onRecordStart();
      this.timerId = window.setInterval(() => this.scheduler(), 22);
      this.scheduler();
    }, armDelayMs);
    this.recordTimers.add(startTid);
  }

  public cancelRecording() {
    this.stop();
  }

  public async start(pattern: PatternState, onStep: (step: number) => void) {
    const ctx = await this.ensureInitialized(pattern.effects);
    this.patternRef = pattern;
    this.lastEffectsRef = pattern.effects;
    this.onStepChange = onStep;
    if (this.isPlaying) return;

    this.playSessionId++;
    this.isPlaying = true;
    this.currentStep = 0;
    this.barStep = 0;
    this.stutterAnchorStep = 0;
    this.stutterTick = 0;
    this.nextStepTime = ctx.currentTime + 0.03;

    this.timerId = window.setInterval(() => this.scheduler(), 22);
  }

  public stop() {
    this.stopInternal(true);
  }

  private stopInternal(notifyCancelRecord: boolean) {
    this.recordSessionId++;
    if (this.recordActive) {
      const cbs = this.recordCallbacks;
      this.recordActive = false;
      this.recordStopping = false;
      this.recordStopFrame = Infinity;
      this.recordCallbacks = null;
      this.recordMeta = null;
      this.fallbackChunksL = [];
      this.fallbackChunksR = [];
      this.clearRecordTimers();
      this.recorderNode?.port.postMessage({ cmd: 'cancel' });
      if (notifyCancelRecord) {
        cbs?.onCancel();
      }
    }

    this.isPlaying = false;
    this.playSessionId++;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    for (const tid of this.pendingStepTimers) {
      clearTimeout(tid);
    }
    this.pendingStepTimers.clear();

    if (this.ctx) {
      const now = this.ctx.currentTime;
      for (const v of this.activeVoices) {
        try {
          v.envGain.gain.cancelScheduledValues(now);
          v.envGain.gain.setTargetAtTime(0.0001, now, 0.004);
          v.src.stop(now + 0.02);
        } catch {
          // ignore
        }
      }
    }

    this.currentStep = 0;
    this.barStep = 0;
    this.stutterTick = 0;
    this.onStepChange?.(-1);
  }

  private scheduler() {
    if (!this.ctx || !this.patternRef || !this.isPlaying) return;
    if (this.recordActive && this.recordStopping) return;

    // Protect against browser tab backgrounding / JS pause bursts
    if (this.ctx.currentTime - this.nextStepTime > 0.14) {
      this.nextStepTime = this.ctx.currentTime + 0.025;
    }

    const scheduleAheadTime = 0.095;
    let guard = 0;
    while (this.nextStepTime < this.ctx.currentTime + scheduleAheadTime && guard < 8) {
      guard++;
      const stepCount = Math.max(1, Math.min(64, finiteOr(this.patternRef.stepCount, 16)));
      const stepDuration = this.computeStepDuration();

      const playStep = this.resolvePlayStep(stepCount);
      const isSubRollGhost = this.loopFx.stutter === '1/32' && this.stutterTick % 2 === 1;

      this.scheduleStep(playStep, this.nextStepTime, stepDuration, isSubRollGhost ? 0.72 : 1.0);
      this.advanceStep(stepDuration, stepCount);

      if (this.recordActive && !this.recordStopping && this.recordStepsDone >= this.recordTargetSteps) {
        this.recordStopping = true;
        const stopFrame = Math.max(
          this.recordStartFrame + 1,
          Math.round(this.nextStepTime * this.ctx.sampleRate)
        );
        this.recordStopFrame = stopFrame;
        this.recorderNode?.port.postMessage({ cmd: 'stopAt', stopFrame });

        if (this.timerId !== null) {
          clearInterval(this.timerId);
          this.timerId = null;
        }

        const capturedSession = this.recordSessionId;
        const msUntilEnd = Math.max(80, (this.nextStepTime - this.ctx.currentTime) * 1000 + 500);
        const safetyTid = window.setTimeout(() => {
          this.recordTimers.delete(safetyTid);
          if (this.recordActive && this.recordSessionId === capturedSession) {
            if (this.recorderFallbackNode) {
              const chunksL = this.fallbackChunksL;
              const chunksR = this.fallbackChunksR;
              this.fallbackChunksL = [];
              this.fallbackChunksR = [];
              this.finalizeRecordedChunks(chunksL, chunksR);
            } else {
              this.cancelRecording();
            }
          }
        }, msUntilEnd);
        this.recordTimers.add(safetyTid);
        break;
      }
    }
  }

  private resolvePlayStep(stepCount: number): number {
    const stut = this.loopFx.stutter;
    if (stut === '1/8') {
      const offset = this.stutterTick % 2;
      return (((this.stutterAnchorStep + offset) % stepCount) + stepCount) % stepCount;
    }
    if (stut === '1/16' || stut === '1/32') {
      return ((this.stutterAnchorStep % stepCount) + stepCount) % stepCount;
    }
    return ((this.currentStep % stepCount) + stepCount) % stepCount;
  }

  private computeStepDuration(): number {
    if (!this.patternRef) return 0.125;
    const safeBpm = Math.max(40, Math.min(240, finiteOr(this.patternRef.bpm, 126)));
    const safeSwing = Math.max(0, Math.min(0.55, finiteOr(this.patternRef.swing, 0)));
    const secondsPerBeat = 60.0 / safeBpm;
    const sixteenth = secondsPerBeat / 4;
    const isOddStep = this.barStep % 2 === 1;
    const swingOffset = safeSwing * sixteenth * 0.55;
    let stepDuration = isOddStep ? sixteenth - swingOffset : sixteenth + swingOffset;

    if (this.loopFx.stutter === '1/32') {
      stepDuration *= 0.5;
    }

    return Math.max(0.025, stepDuration);
  }

  private scheduleStep(stepIdx: number, time: number, stepDuration: number, velocityScale: number) {
    if (!this.patternRef || !this.ctx) return;
    const parts = this.patternRef.parts;
    const anySolo = parts.some((p) => p.solo);
    const humanize = Math.max(0, Math.min(1, this.patternRef.humanize ?? 0));

    for (const part of parts) {
      if (anySolo ? !part.solo : part.mute) continue;
      const cell = part.steps[stepIdx];
      if (!cell?.active) continue;

      const prob = cell.probability ?? 1;
      if (prob < 0.999 && Math.random() > prob) continue;

      let triggerTime = time;
      let vel = velocityScale;
      let humanPitch = 0;

      if (humanize > 0.005) {
        const timingScale = part.id === 0 ? 0.35 : 1.0;
        const maxJitter = Math.min(0.014, stepDuration * 0.22) * humanize * timingScale;
        triggerTime = time + Math.random() * maxJitter;

        const velSpread = (part.id === 0 ? 0.1 : 0.22) * humanize;
        const velJitter = 1 + (Math.random() * 2 - 1) * velSpread;
        vel = Math.max(0.5, Math.min(1.3, velocityScale * velJitter));

        if (part.id !== 0) {
          humanPitch = (Math.random() * 2 - 1) * 0.18 * humanize;
        }
      }

      this.triggerPart(part, triggerTime, cell.accent && velocityScale > 0.9, humanPitch, vel);
    }

    const sessionId = this.playSessionId;
    const delayMs = Math.max(0, (time - this.ctx.currentTime) * 1000);
    const tid = window.setTimeout(() => {
      this.pendingStepTimers.delete(tid);
      if (this.isPlaying && this.playSessionId === sessionId) {
        this.onStepChange?.(stepIdx);
      }
    }, delayMs);
    this.pendingStepTimers.add(tid);
  }

  private advanceStep(stepDuration: number, stepCount: number) {
    this.nextStepTime += stepDuration;

    if (this.loopFx.stutter !== 'none') {
      this.stutterTick++;
      // Keep barStep aligned in background so releasing stutter stays in pocket
      if (this.loopFx.stutter !== '1/32' || this.stutterTick % 2 === 0) {
        this.barStep = (this.barStep + 1) % stepCount;
        if (this.recordActive) this.recordStepsDone++;
      }
    } else {
      this.currentStep = (this.currentStep + 1) % stepCount;
      this.barStep = this.currentStep;
      if (this.recordActive) this.recordStepsDone++;
    }
  }

  public async renderSequenceToWav(
    pattern: PatternState,
    loopFx: LoopFxState,
    loopFxXy: { x: number; y: number }
  ): Promise<Blob> {
    await this.ensureInitialized(pattern.effects);
    const sr = this.ctx?.sampleRate ?? 44100;

    const stepCount = Math.max(1, Math.min(64, Math.round(finiteOr(pattern.stepCount, 16))));
    const secondsPerBeat = 60.0 / Math.max(40, Math.min(240, finiteOr(pattern.bpm, 120)));
    const sixteenth = secondsPerBeat / 4;
    const safeSwing = Math.max(0, Math.min(0.65, finiteOr(pattern.swing, 0)));

    // Exact per-step durations matching live swing timing
    const durations: number[] = [];
    let loopDurationSec = 0;

    for (let stepIdx = 0; stepIdx < stepCount; stepIdx++) {
      const isOdd = stepIdx % 2 === 1;
      const swingOffset = safeSwing * sixteenth * 0.55;
      const dur = Math.max(0.025, isOdd ? sixteenth - swingOffset : sixteenth + swingOffset);
      durations.push(dur);
      loopDurationSec += dur;
    }

    const loopFrames = Math.max(1, Math.round(loopDurationSec * sr));
    // Warm up FX tails cleanly so the sliced final pass wraps seamlessly without clicks or cutoff
    const warmupPasses = loopDurationSec < 1.8 ? 2 : 1;
    const totalPasses = warmupPasses + 1;
    const totalFrames = loopFrames * totalPasses + Math.round(sr * 0.05);

    const offline = new OfflineAudioContext(2, totalFrames, sr);
    const fx = pattern.effects;
    const x = Math.max(0, Math.min(1, finiteOr(loopFxXy.x, 0.5)));
    const y = Math.max(0, Math.min(1, finiteOr(loopFxXy.y, 0.5)));

    // Offline Master Bus matching live architecture
    const dryBus = offline.createGain();
    const dryMixGain = offline.createGain();
    const perfReverbSend = offline.createGain();
    dryMixGain.gain.value = loopFx.reverb ? 1 - Math.max(0, x - 0.55) * 0.85 : 1;
    perfReverbSend.gain.value = loopFx.reverb ? 0.35 + x * 0.72 : 0;

    // Delay
    const delayInput = offline.createGain();
    const delayNode = offline.createDelay(1.5);
    delayNode.delayTime.value = Math.max(0.02, Math.min(1.4, Number.isFinite(fx.delay.time) ? fx.delay.time : 0.28));
    const delayDamp = offline.createBiquadFilter();
    delayDamp.type = 'lowpass';
    delayDamp.frequency.value = 3400;
    const delayFeedback = offline.createGain();
    delayFeedback.gain.value = fx.delay.enabled
      ? Math.max(0, Math.min(0.84, Number.isFinite(fx.delay.feedback) ? fx.delay.feedback : 0.3))
      : 0;
    const delayWet = offline.createGain();
    delayWet.gain.value = fx.delay.enabled ? Math.max(0, Math.min(1, fx.delay.mix)) : 0;

    delayInput.connect(delayNode);
    delayNode.connect(delayDamp);
    delayDamp.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayDamp.connect(delayWet);

    // Reverb
    const reverbInput = offline.createGain();
    const convolver = offline.createConvolver();
    const effectiveDecay = loopFx.reverb ? 0.45 + y * 2.95 : fx.reverb.decay;
    const decayBucket = Math.max(1, Math.min(14, Math.round(effectiveDecay * 4)));
    convolver.buffer = createReverbImpulse(offline, decayBucket / 4);
    const reverbWet = offline.createGain();
    const patternRevMix = fx.reverb.enabled ? Math.max(0, Math.min(1, fx.reverb.mix)) : 0;
    reverbWet.gain.value = loopFx.reverb ? Math.max(patternRevMix, 0.38 + x * 0.58) : patternRevMix;

    reverbInput.connect(convolver);
    convolver.connect(reverbWet);

    // Chorus
    const chorusInput = offline.createGain();
    const chorusDelay = offline.createDelay(0.1);
    chorusDelay.delayTime.value = 0.018;
    const chorusLfo = offline.createOscillator();
    chorusLfo.type = 'sine';
    chorusLfo.frequency.value = Math.max(0.1, Math.min(10, fx.chorus.rate));
    const chorusLfoGain = offline.createGain();
    chorusLfoGain.gain.value = fx.chorus.enabled ? Math.max(0, Math.min(1, fx.chorus.depth)) * 0.008 : 0;
    const chorusWet = offline.createGain();
    chorusWet.gain.value = fx.chorus.enabled ? Math.max(0, Math.min(1, fx.chorus.mix)) : 0;

    chorusLfo.connect(chorusLfoGain);
    chorusLfoGain.connect(chorusDelay.delayTime);
    chorusInput.connect(chorusDelay);
    chorusDelay.connect(chorusWet);
    chorusLfo.start(0);

    // Master Filter / Flanger / Loop HP-LP Filter / Compressor / Gain
    const masterFilter = offline.createBiquadFilter();
    masterFilter.type = fx.masterFilter.type;
    masterFilter.frequency.value = Math.max(40, Math.min(18500, fx.masterFilter.cutoff));
    masterFilter.Q.value = Math.max(0.5, Math.min(14, fx.masterFilter.resonance));

    const flangerInput = offline.createGain();
    const flangerDry = offline.createGain();
    const flangerDelay = offline.createDelay(0.05);
    const flangerFeedback = offline.createGain();
    const flangerWet = offline.createGain();
    const flangerLfo = offline.createOscillator();
    flangerLfo.type = 'sine';
    const flangerLfoGain = offline.createGain();

    if (loopFx.flanger) {
      flangerLfo.frequency.value = 0.16 + Math.pow(x, 1.45) * 6.0;
      flangerDelay.delayTime.value = 0.0038 + x * 0.0038;
      flangerLfoGain.gain.value = 0.0025 + y * 0.0008;
      flangerFeedback.gain.value = Math.min(0.84, 0.22 + y * 0.62);
      flangerDry.gain.value = 0.65;
      flangerWet.gain.value = 0.55 + y * 0.28;
    } else {
      flangerLfo.frequency.value = 1.1;
      flangerDelay.delayTime.value = 0.0045;
      flangerLfoGain.gain.value = 0;
      flangerFeedback.gain.value = 0;
      flangerDry.gain.value = 1;
      flangerWet.gain.value = 0;
    }

    flangerLfo.connect(flangerLfoGain);
    flangerLfoGain.connect(flangerDelay.delayTime);
    flangerLfo.start(0);

    // Offline Master Loop HP & LP Filters
    const loopHpInput = offline.createGain();
    const loopHpDry = offline.createGain();
    const loopHpNode = offline.createBiquadFilter();
    loopHpNode.type = 'highpass';
    loopHpNode.frequency.value = Math.max(60, Math.min(6500, loopFx.hpCutoff));
    loopHpNode.Q.value = Math.max(0.5, Math.min(11, loopFx.filterResonance));
    const loopHpWet = offline.createGain();
    loopHpDry.gain.value = loopFx.hpFilter ? 0 : 1;
    loopHpWet.gain.value = loopFx.hpFilter ? 1 : 0;

    const loopLpInput = offline.createGain();
    const loopLpDry = offline.createGain();
    const loopLpNode = offline.createBiquadFilter();
    loopLpNode.type = 'lowpass';
    loopLpNode.frequency.value = Math.max(120, Math.min(16500, loopFx.lpCutoff));
    loopLpNode.Q.value = Math.max(0.5, Math.min(11, loopFx.filterResonance));
    const loopLpWet = offline.createGain();
    loopLpDry.gain.value = loopFx.lpFilter ? 0 : 1;
    loopLpWet.gain.value = loopFx.lpFilter ? 1 : 0;

    // Offline Master Loop Delay (mirrors live artifact-free XY loop delay)
    const loopDelayInput = offline.createGain();
    const loopDelayDry = offline.createGain();
    loopDelayDry.gain.value = 1;
    const loopDelayNode = offline.createDelay(1.0);
    loopDelayNode.delayTime.value = 0.09 + x * 0.49;
    const loopDelayHp = offline.createBiquadFilter();
    loopDelayHp.type = 'highpass';
    loopDelayHp.frequency.value = 140;
    const loopDelayDamp = offline.createBiquadFilter();
    loopDelayDamp.type = 'lowpass';
    loopDelayDamp.frequency.value = 3600;
    const loopDelayFeedback = offline.createGain();
    loopDelayFeedback.gain.value = loopFx.delay ? Math.min(0.72, 0.14 + y * 0.58) : 0;
    const loopDelayWet = offline.createGain();
    loopDelayWet.gain.value = loopFx.delay ? Math.min(0.68, 0.24 + y * 0.44) : 0;

    const masterCompressor = offline.createDynamicsCompressor();
    masterCompressor.threshold.value = -10;
    masterCompressor.knee.value = 12;
    masterCompressor.ratio.value = 4;
    masterCompressor.attack.value = 0.003;
    masterCompressor.release.value = 0.12;

    const masterGain = offline.createGain();
    masterGain.gain.value = Math.max(0, Math.min(1.1, finiteOr(fx.masterVolume, 0.85)));

    dryBus.connect(dryMixGain);
    dryBus.connect(perfReverbSend);
    perfReverbSend.connect(reverbInput);

    dryMixGain.connect(masterFilter);
    delayWet.connect(masterFilter);
    reverbWet.connect(masterFilter);
    chorusWet.connect(masterFilter);

    masterFilter.connect(flangerInput);

    flangerInput.connect(flangerDry);
    flangerInput.connect(flangerDelay);
    flangerDelay.connect(flangerFeedback);
    flangerFeedback.connect(flangerDelay);
    flangerDelay.connect(flangerWet);

    flangerDry.connect(loopHpInput);
    flangerWet.connect(loopHpInput);

    loopHpInput.connect(loopHpDry);
    loopHpInput.connect(loopHpNode);
    loopHpNode.connect(loopHpWet);

    loopHpDry.connect(loopLpInput);
    loopHpWet.connect(loopLpInput);

    loopLpInput.connect(loopLpDry);
    loopLpInput.connect(loopLpNode);
    loopLpNode.connect(loopLpWet);

    loopLpDry.connect(loopDelayInput);
    loopLpWet.connect(loopDelayInput);

    loopDelayInput.connect(loopDelayDry);
    loopDelayInput.connect(loopDelayNode);
    loopDelayNode.connect(loopDelayHp);
    loopDelayHp.connect(loopDelayDamp);
    loopDelayDamp.connect(loopDelayFeedback);
    loopDelayFeedback.connect(loopDelayNode);
    loopDelayDamp.connect(loopDelayWet);

    loopDelayDry.connect(masterCompressor);
    loopDelayWet.connect(masterCompressor);
    masterCompressor.connect(masterGain);
    masterGain.connect(offline.destination);

    const anySolo = pattern.parts.some((p) => p.solo);
    const humanize = Math.max(0, Math.min(1, pattern.humanize ?? 0));
    let lastOpenHat: { env: GainNode; src: AudioBufferSourceNode } | null = null;

    for (let pass = 0; pass < totalPasses; pass++) {
      let stepTime = pass * loopDurationSec;
      for (let stepIdx = 0; stepIdx < stepCount; stepIdx++) {
        const stepDur = durations[stepIdx];

        for (const part of pattern.parts) {
          if (anySolo ? !part.solo : part.mute) continue;
          const cell = part.steps[stepIdx];
          if (!cell?.active) continue;

          const prob = cell.probability ?? 1;
          if (prob < 0.999 && seededUnit(pass + 1, stepIdx + 1, part.id + 1) > prob) continue;

          const buffer = this.samples.get(part.sampleId);
          if (!buffer) continue;

          let when = stepTime;
          let velScale = 1;
          let humanPitch = 0;

          if (humanize > 0.005) {
            const rTime = seededUnit(pass + 7, stepIdx + 13, part.id + 101);
            const rVel = seededUnit(pass + 19, stepIdx + 29, part.id + 211);
            const rPitch = seededUnit(pass + 31, stepIdx + 43, part.id + 307);
            const timingScale = part.id === 0 ? 0.35 : 1.0;
            const maxJitter = Math.min(0.014, stepDur * 0.22) * humanize * timingScale;
            when = stepTime + rTime * maxJitter;

            const velSpread = (part.id === 0 ? 0.1 : 0.22) * humanize;
            velScale = Math.max(0.5, Math.min(1.3, 1 + (rVel * 2 - 1) * velSpread));

            if (part.id !== 0) {
              humanPitch = (rPitch * 2 - 1) * 0.18 * humanize;
            }
          }

          if (part.id === 3 && lastOpenHat) {
            try {
              lastOpenHat.env.gain.cancelScheduledValues(when);
              lastOpenHat.env.gain.setTargetAtTime(0.0001, when, 0.003);
              lastOpenHat.src.stop(when + 0.018);
            } catch {
              // ignore already stopped
            }
            lastOpenHat = null;
          }

          const totalPitch = Math.max(-24, Math.min(24, finiteOr(part.pitch, 0) + humanPitch));
          const rate = Math.pow(2, totalPitch / 12);

          const src = offline.createBufferSource();
          src.buffer = buffer;
          src.playbackRate.setValueAtTime(rate, when);

          let voiceOut: AudioNode = src;
          const safeDrive = Math.max(0, Math.min(1, finiteOr(part.drive, 0)));
          if (safeDrive > 0.02) {
            const shaper = offline.createWaveShaper();
            shaper.curve = this.getDriveCurve(safeDrive);
            src.connect(shaper);
            voiceOut = shaper;
          }

          const filter = offline.createBiquadFilter();
          filter.type = 'lowpass';
          const baseCut = Math.max(60, Math.min(18000, finiteOr(part.filter?.cutoff, 14000)));
          const egInt = Math.max(-1, Math.min(1, finiteOr(part.filter?.egInt, 0)));
          const safeDecay = Math.max(0.05, Math.min(1, finiteOr(part.decay, 0.85)));

          const startFreq =
            Math.abs(egInt) > 0.04
              ? Math.max(60, Math.min(18500, baseCut * Math.pow(2, egInt * 3.0)))
              : baseCut;

          if (Math.abs(egInt) > 0.04) {
            filter.frequency.setValueAtTime(startFreq, when);
            filter.frequency.exponentialRampToValueAtTime(baseCut, when + 0.04 + safeDecay * 0.25);
          } else {
            filter.frequency.setValueAtTime(baseCut, when);
          }
          filter.Q.setValueAtTime(Math.max(0.5, Math.min(14, finiteOr(part.filter?.resonance, 1))), when);
          voiceOut.connect(filter);

          let lfo: OscillatorNode | null = null;
          const modDepth = Math.max(0, Math.min(1, finiteOr(part.modulation?.depth, 0)));
          const modSpeed = Math.max(0.2, Math.min(20, finiteOr(part.modulation?.speed, 4)));
          if (part.modulation && modDepth > 0.03) {
            lfo = offline.createOscillator();
            lfo.type = 'sine';
            lfo.frequency.setValueAtTime(modSpeed, when);
            const lfoGain = offline.createGain();
            if (part.modulation.dest === 'pitch') {
              lfoGain.gain.setValueAtTime(modDepth * 320, when);
              lfo.connect(lfoGain);
              lfoGain.connect(src.detune);
            } else {
              const safeModBase = Math.min(startFreq, baseCut);
              lfoGain.gain.setValueAtTime(modDepth * safeModBase * 0.42, when);
              lfo.connect(lfoGain);
              lfoGain.connect(filter.frequency);
            }
            lfo.start(when);
          }

          const startNorm = Math.max(0, Math.min(0.95, finiteOr(part.sampleStart, 0)));
          const endNorm = Math.max(startNorm + 0.04, Math.min(1, finiteOr(part.sampleEnd, 1)));
          const trimOffsetSec = buffer.duration * startNorm;
          const safeSpanSec = Math.max(
            0.02,
            Math.min(buffer.duration - trimOffsetSec, buffer.duration * (endNorm - startNorm))
          );

          const envGain = offline.createGain();
          const velBoost = (cell.accent ? 1.18 : 0.92) * velScale;
          const safeLevel = Math.max(0, Math.min(1.2, finiteOr(part.level, 0.8)));
          const targetGain = Math.max(0.001, Math.min(1.3, safeLevel * velBoost));
          const maxDur = Math.max(0.02, safeSpanSec / Math.max(0.2, rate));
          const minAttack = startNorm > 0.005 ? 0.0035 : 0.0015;
          const safeAttack = Math.max(0, Math.min(1, finiteOr(part.attack, 0)));
          const attackSec = Math.min(maxDur * 0.4, Math.max(minAttack, safeAttack * 0.09));
          const decayTime = Math.max(0.03, maxDur * Math.pow(safeDecay, 1.35));
          const voiceLen = Math.max(attackSec + 0.015, Math.min(maxDur, decayTime + 0.02));
          const stopAt = when + voiceLen;
          const peakAt = when + attackSec;
          const fadeOutStart = Math.max(peakAt + 0.005, stopAt - 0.007);

          envGain.gain.setValueAtTime(0.0001, when);
          envGain.gain.linearRampToValueAtTime(targetGain, peakAt);

          if (safeDecay < 0.96 && fadeOutStart > peakAt + 0.012) {
            const expEnd = Math.max(peakAt + 0.01, Math.min(fadeOutStart, when + decayTime));
            envGain.gain.exponentialRampToValueAtTime(0.0015, expEnd);
          } else if (endNorm < 0.999 && fadeOutStart > peakAt + 0.004) {
            envGain.gain.setValueAtTime(targetGain, fadeOutStart);
          }
          envGain.gain.linearRampToValueAtTime(0.0001, stopAt - 0.001);

          filter.connect(envGain);

          const panner = offline.createStereoPanner();
          panner.pan.setValueAtTime(Math.max(-1, Math.min(1, finiteOr(part.pan, 0))), when);
          envGain.connect(panner);
          panner.connect(dryBus);

          const fxScale = part.ifxOn ? 1 : 0.25;
          const dSendAmt = Math.max(0, Math.min(1, finiteOr(part.delaySend, 0))) * fxScale;
          const rSendAmt = Math.max(0, Math.min(1, finiteOr(part.reverbSend, 0))) * fxScale;
          const cBaseAmt = Math.max(Math.max(0, Math.min(1, finiteOr(part.chorusSend, 0))), part.ifxOn ? 0.55 : 0);
          if (dSendAmt > 0.01) {
            const dSend = offline.createGain();
            dSend.gain.setValueAtTime(dSendAmt, when);
            panner.connect(dSend);
            dSend.connect(delayInput);
          }
          if (rSendAmt > 0.01) {
            const rSend = offline.createGain();
            rSend.gain.setValueAtTime(rSendAmt, when);
            panner.connect(rSend);
            rSend.connect(reverbInput);
          }
          if (cBaseAmt * fxScale > 0.01) {
            const cSend = offline.createGain();
            cSend.gain.setValueAtTime(cBaseAmt * fxScale, when);
            panner.connect(cSend);
            cSend.connect(chorusInput);
          }

          if (part.id === 4) {
            lastOpenHat = { env: envGain, src };
          }

          src.start(when, trimOffsetSec);
          src.stop(stopAt);
          if (lfo) lfo.stop(stopAt);
        }

        stepTime += durations[stepIdx];
      }
    }

    const rendered = await offline.startRendering();
    const left = rendered.getChannelData(0);
    const right = rendered.numberOfChannels > 1 ? rendered.getChannelData(1) : left;
    const startFrame = warmupPasses * loopFrames;

    return encodeStereoPcmWav(left, right, sr, startFrame, loopFrames);
  }
}

export const audioEngine = new ElectribeAudioEngine();
