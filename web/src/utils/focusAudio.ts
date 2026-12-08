export type AmbientPreset = 'off' | 'brown' | 'rain' | 'drone';

const SFX_STORAGE_KEY = 'kotoba_focus_sfx';
const VOLUME_STORAGE_KEY = 'kotoba_focus_volume';

let audioCtx: AudioContext | null = null;
let ambientMasterGain: GainNode | null = null;
let activeNodes: AudioNode[] = [];
let currentPreset: AmbientPreset = 'off';
let currentVolume = getSavedAmbientVolume();

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

export function getSavedSfxEnabled(): boolean {
  try {
    const raw = localStorage.getItem(SFX_STORAGE_KEY);
    return raw === null ? true : raw === '1';
  } catch {
    return true;
  }
}

export function setSavedSfxEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SFX_STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

export function getSavedAmbientVolume(): number {
  try {
    const raw = Number(localStorage.getItem(VOLUME_STORAGE_KEY));
    if (Number.isFinite(raw) && raw >= 0.05 && raw <= 1) return raw;
  } catch {
    // ignore
  }
  return 0.45;
}

export function setSavedAmbientVolume(volume: number): void {
  const clamped = Math.max(0.05, Math.min(1, volume));
  currentVolume = clamped;
  try {
    localStorage.setItem(VOLUME_STORAGE_KEY, String(clamped));
  } catch {
    // ignore
  }
  if (ambientMasterGain && audioCtx) {
    const target = presetGainScale(currentPreset) * clamped;
    ambientMasterGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.12);
  }
}

function presetGainScale(preset: AmbientPreset): number {
  if (preset === 'brown') return 0.34;
  if (preset === 'rain') return 0.24;
  if (preset === 'drone') return 0.14;
  return 0;
}

export function stopAmbientSound(): void {
  currentPreset = 'off';
  if (ambientMasterGain && audioCtx) {
    try {
      ambientMasterGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.12);
    } catch {
      // ignore
    }
  }
  const nodesToStop = activeNodes;
  activeNodes = [];
  setTimeout(() => {
    for (const node of nodesToStop) {
      try {
        if ('stop' in node && typeof (node as AudioBufferSourceNode).stop === 'function') {
          (node as AudioBufferSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // ignore
      }
    }
  }, 260);
}

export function setAmbientPreset(preset: AmbientPreset): void {
  stopAmbientSound();
  if (preset === 'off') return;

  const ctx = getContext();
  if (!ctx) return;
  currentPreset = preset;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.setTargetAtTime(presetGainScale(preset) * currentVolume, ctx.currentTime, 0.35);
  master.connect(ctx.destination);
  ambientMasterGain = master;

  const created: AudioNode[] = [master];

  if (preset === 'brown' || preset === 'rain') {
    const bufferSize = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(2, bufferSize, ctx.sampleRate);

    for (let ch = 0; ch < 2; ch += 1) {
      const output = buffer.getChannelData(ch);
      if (preset === 'brown') {
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i += 1) {
          const white = Math.random() * 2 - 1;
          output[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = output[i];
          output[i] *= 3.2;
        }
      } else {
        // Soft pink-like rain texture
        let b0 = 0;
        let b1 = 0;
        let b2 = 0;
        let b3 = 0;
        let b4 = 0;
        let b5 = 0;
        let b6 = 0;
        for (let i = 0; i < bufferSize; i += 1) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.969 * b2 + white * 0.153852;
          b3 = 0.8665 * b3 + white * 0.3104856;
          b4 = 0.55 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.016898;
          output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
          b6 = white * 0.115926;
        }
      }
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    if (preset === 'brown') {
      filter.type = 'lowpass';
      filter.frequency.value = 340;
    } else {
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.55;
    }

    source.connect(filter);
    filter.connect(master);
    source.start();
    created.push(source, filter);
  } else if (preset === 'drone') {
    // Gentle warm Japanese pentatonic pad (C3, G3, D4)
    const freqs = [130.81, 196.0, 293.66];
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    filter.connect(master);
    created.push(filter);

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;

      const oscGain = ctx.createGain();
      oscGain.gain.value = idx === 0 ? 0.5 : 0.22;

      osc.connect(oscGain);
      oscGain.connect(filter);
      osc.start();
      created.push(osc, oscGain);
    });
  }

  activeNodes = created;
}

export function getActiveAmbientPreset(): AmbientPreset {
  return currentPreset;
}

/** Play a soft pleasant chime on correct recall */
export function playSuccessChime(combo = 1): void {
  if (!getSavedSfxEnabled()) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const baseFreq = combo >= 5 ? 659.25 : 587.33; // E5 or D5
  const secondFreq = combo >= 5 ? 880 : 783.99; // A5 or G5

  [baseFreq, secondFreq].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.055);
    gain.gain.setValueAtTime(0.0001, now + idx * 0.055);
    gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.055 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.055);
    osc.stop(now + idx * 0.055 + 0.24);
  });
}

/** Play a gentle muted wood tap when marking forgot (non-punishing) */
export function playSoftMiss(): void {
  if (!getSavedSfxEnabled()) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(240, now);
  osc.frequency.exponentialRampToValueAtTime(175, now + 0.12);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.06, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.15);
}

/** Play a calm bell chord when Sprint timer finishes */
export function playSprintComplete(): void {
  if (!getSavedSfxEnabled()) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const t = now + idx * 0.14;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.1, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.58);
  });
}

/** Play a joyful 4-note arpeggio when unlocking today's puzzle piece */
export function playPieceUnlock(): void {
  if (!getSavedSfxEnabled()) return;
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const t = now + idx * 0.09;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.11, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.52);
  });
}
