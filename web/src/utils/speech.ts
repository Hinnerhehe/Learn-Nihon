export type TtsVoice = 'nanami' | 'keita';
export type TtsRate = 0.75 | 1.0 | 1.2;

const VOICE_KEY = 'kotoba.tts.voice';
const RATE_KEY = 'kotoba.tts.rate';

let activeAudio: HTMLAudioElement | null = null;
const blobUrlCache = new Map<string, string>();

export function getSavedVoice(): TtsVoice {
  if (typeof window === 'undefined') return 'nanami';
  const v = window.localStorage.getItem(VOICE_KEY);
  return v === 'keita' ? 'keita' : 'nanami';
}

export function setSavedVoice(voice: TtsVoice): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(VOICE_KEY, voice);
}

export function getSavedRate(): TtsRate {
  if (typeof window === 'undefined') return 1.0;
  const raw = Number(window.localStorage.getItem(RATE_KEY));
  if (raw === 0.75 || raw === 1.0 || raw === 1.2) return raw;
  return 1.0;
}

export function setSavedRate(rate: TtsRate): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(RATE_KEY, String(rate));
}

function fallbackBrowserSpeech(text: string, rate: number): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'ja-JP';
  utterance.rate = rate;
  const voices = window.speechSynthesis.getVoices();
  const jpVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ja'));
  if (jpVoice) utterance.voice = jpVoice;
  window.speechSynthesis.speak(utterance);
}

export function stopJapaneseAudio(): void {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export async function speakJapanese(
  text: string,
  options?: { rate?: number; voice?: TtsVoice } | number,
): Promise<void> {
  if (typeof window === 'undefined') return;
  const trimmed = text.trim();
  if (!trimmed) return;

  const rate =
    typeof options === 'number'
      ? options
      : (options?.rate ?? getSavedRate());
  const voice: TtsVoice =
    typeof options === 'object' && options?.voice
      ? options.voice
      : getSavedVoice();

  stopJapaneseAudio();

  try {
    const cacheKey = `${voice}:${trimmed}`;
    let audioUrl = blobUrlCache.get(cacheKey);
    if (!audioUrl) {
      const res = await fetch(
        `/api/tts?text=${encodeURIComponent(trimmed)}&voice=${encodeURIComponent(voice)}`,
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      audioUrl = URL.createObjectURL(blob);
      blobUrlCache.set(cacheKey, audioUrl);
    }

    const audio = new Audio(audioUrl);
    audio.playbackRate = rate;
    if ('preservesPitch' in audio) {
      audio.preservesPitch = true;
    }
    activeAudio = audio;
    await audio.play();
  } catch {
    fallbackBrowserSpeech(trimmed, rate);
  }
}
