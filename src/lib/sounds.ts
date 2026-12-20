// Bencho.dev-inspired synthesized UI micro-sounds + Focus ambient noise via Web Audio API.
let audioCtx: AudioContext | null = null;
let ambientSource: AudioBufferSourceNode | null = null;
let ambientGain: GainNode | null = null;
let ambientFilter: BiquadFilterNode | null = null;

export type AmbientMode = 'off' | 'brown' | 'rain';

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playSound(
  type: 'tick' | 'complete' | 'water' | 'bloom' | 'switch' | 'streak',
  enabled: boolean
): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const tone = (
    freq: number,
    endFreq: number,
    duration: number,
    gainPeak: number,
    oscType: OscillatorType = 'sine',
    delay = 0
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = oscType;
    osc.frequency.setValueAtTime(freq, now + delay);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + delay + duration);
    }
    gain.gain.setValueAtTime(0.0001, now + delay);
    gain.gain.linearRampToValueAtTime(gainPeak, now + delay + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + duration + 0.02);
  };

  switch (type) {
    case 'tick':
      tone(520, 380, 0.045, 0.04, 'triangle');
      break;
    case 'switch':
      tone(420, 560, 0.06, 0.035, 'sine');
      break;
    case 'water':
      tone(280, 620, 0.14, 0.065, 'sine');
      tone(480, 820, 0.1, 0.03, 'sine', 0.05);
      break;
    case 'complete':
      tone(523.25, 523.25, 0.12, 0.055, 'sine');
      tone(659.25, 659.25, 0.16, 0.055, 'sine', 0.06);
      break;
    case 'bloom':
      tone(587.33, 587.33, 0.18, 0.045, 'sine');
      tone(783.99, 783.99, 0.22, 0.04, 'triangle', 0.06);
      tone(987.77, 987.77, 0.26, 0.035, 'sine', 0.12);
      break;
    case 'streak':
      tone(440, 440, 0.18, 0.05, 'sine');
      tone(554.37, 554.37, 0.2, 0.05, 'sine', 0.07);
      tone(659.25, 659.25, 0.24, 0.05, 'sine', 0.14);
      tone(880, 880, 0.34, 0.045, 'sine', 0.22);
      break;
  }
}

export function stopAmbientNoise(): void {
  if (ambientGain && audioCtx) {
    try {
      ambientGain.gain.cancelScheduledValues(audioCtx.currentTime);
      ambientGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.08);
    } catch {
      // ignore
    }
  }
  const src = ambientSource;
  ambientSource = null;
  ambientGain = null;
  ambientFilter = null;
  if (src) {
    window.setTimeout(() => {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // already stopped
      }
    }, 260);
  }
}

export function setAmbientNoise(mode: AmbientMode, volume = 0.28): void {
  stopAmbientNoise();
  if (mode === 'off') return;
  const ctx = getCtx();
  if (!ctx) return;

  const sampleRate = ctx.sampleRate;
  const length = sampleRate * 3;
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  if (mode === 'brown') {
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 2.6;
    }
  } else {
    // Soft pink-ish rain
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.09) * 0.55;
    }
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = mode === 'brown' ? 'lowpass' : 'bandpass';
  filter.frequency.value = mode === 'brown' ? 320 : 1150;
  filter.Q.value = mode === 'brown' ? 0.7 : 0.45;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.setTargetAtTime(Math.max(0.001, volume * 0.45), ctx.currentTime, 0.2);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start();

  ambientSource = src;
  ambientFilter = filter;
  ambientGain = gain;
}

export function setAmbientVolume(volume: number): void {
  if (ambientGain && audioCtx) {
    ambientGain.gain.setTargetAtTime(Math.max(0.001, volume * 0.45), audioCtx.currentTime, 0.08);
  }
  if (ambientFilter) {
    // gently brighten slightly as volume rises
    ambientFilter.frequency.setValueAtTime(
      ambientFilter.type === 'lowpass' ? 280 + volume * 140 : 950 + volume * 500,
      audioCtx?.currentTime ?? 0
    );
  }
}
