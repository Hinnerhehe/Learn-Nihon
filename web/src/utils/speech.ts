export type TtsVoice = 'nanami' | 'keita';
export type TtsRate = 0.75 | 1.0 | 1.2;
export type SpeechPlaybackState = 'idle' | 'loading' | 'playing';

const VOICE_KEY = 'kotoba.tts.voice';
const RATE_KEY = 'kotoba.tts.rate';
const AUTOPLAY_KEY = 'kotoba.listening.autoplay';

let activeAudio: HTMLAudioElement | null = null;
let activeRequestId = 0;
let currentState: SpeechPlaybackState = 'idle';

const blobUrlCache = new Map<string, string>();
const inFlightFetches = new Map<string, Promise<string>>();
const stateListeners = new Set<(state: SpeechPlaybackState) => void>();

function setPlaybackState(next: SpeechPlaybackState): void {
  if (currentState === next) return;
  currentState = next;
  for (const listener of stateListeners) {
    listener(next);
  }
}

export function getSpeechPlaybackState(): SpeechPlaybackState {
  return currentState;
}

export function subscribeSpeechState(listener: (state: SpeechPlaybackState) => void): () => void {
  stateListeners.add(listener);
  listener(currentState);
  return () => {
    stateListeners.delete(listener);
  };
}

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

export function getSavedListeningAutoPlay(): boolean {
  if (typeof window === 'undefined') return true;
  const v = window.localStorage.getItem(AUTOPLAY_KEY);
  return v === null ? true : v === 'true';
}

export function setSavedListeningAutoPlay(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(AUTOPLAY_KEY, String(enabled));
}

/**
 * Clean placeholder symbols & bracketed usage hints before sending Japanese text to TTS.
 * Example: "入れます [電源を～]" -> "入れます", "～によると" -> "によると".
 */
export function sanitizeJapaneseForTts(text: string): string {
  let cleaned = text.trim();
  if (!cleaned) return '';

  // Remove bracketed usage notes like "[電源を～]" when there is main text outside brackets
  const withoutBrackets = cleaned.replace(/\s*[\[［][^\]］]*[\]］]\s*/g, ' ').trim();
  if (withoutBrackets) {
    cleaned = withoutBrackets;
  }

  // Strip wave-dash placeholders (~, ～, 〜) and collapse extra whitespace
  cleaned = cleaned
    .replace(/[~～〜]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return cleaned || text.trim();
}

/**
 * Pick the clearest TTS prompt for a vocab item:
 * - For suffixes starting with "～" (e.g. ～中 -> ～ちゅう / ～じゅう, ～後 -> ～ご),
 *   using the sanitized Hiragana reading guarantees Edge Neural pronounces the exact lesson reading
 *   rather than guessing the standalone Kanji reading (e.g. なか / あと).
 */
export function getVocabTtsText(vocabJp: string, reading?: string): string {
  const trimmedVocab = vocabJp.trim();
  const isSuffixLike = /^[~～〜]/.test(trimmedVocab);
  if (isSuffixLike && reading?.trim()) {
    const cleanedReading = sanitizeJapaneseForTts(reading);
    if (cleanedReading) return cleanedReading;
  }
  return sanitizeJapaneseForTts(trimmedVocab);
}

function fetchTtsAudioUrl(text: string, voice: TtsVoice): Promise<string> {
  const cacheKey = `${voice}:${text}`;
  const cached = blobUrlCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  const existing = inFlightFetches.get(cacheKey);
  if (existing) return existing;

  const promise = fetch(`/api/tts?text=${encodeURIComponent(text)}&voice=${encodeURIComponent(voice)}`)
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const audioUrl = URL.createObjectURL(blob);
      blobUrlCache.set(cacheKey, audioUrl);
      return audioUrl;
    })
    .finally(() => {
      inFlightFetches.delete(cacheKey);
    });

  inFlightFetches.set(cacheKey, promise);
  return promise;
}

/** Preload TTS audio silently in background so advancing to the next question plays with zero delay */
export function prefetchJapaneseAudio(text: string, voice?: TtsVoice): void {
  if (typeof window === 'undefined') return;
  const sanitized = sanitizeJapaneseForTts(text);
  if (!sanitized) return;
  const resolvedVoice = voice ?? getSavedVoice();
  void fetchTtsAudioUrl(sanitized, resolvedVoice).catch(() => {
    // Silent prefetch failure — real speakJapanese call will retry or fall back
  });
}

function fallbackBrowserSpeech(text: string, rate: number, requestId: number): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (requestId === activeRequestId) setPlaybackState('idle');
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'ja-JP';
  utterance.rate = rate;
  const voices = window.speechSynthesis.getVoices();
  const jpVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ja'));
  if (jpVoice) utterance.voice = jpVoice;

  utterance.onstart = () => {
    if (requestId === activeRequestId) setPlaybackState('playing');
  };
  utterance.onend = () => {
    if (requestId === activeRequestId) setPlaybackState('idle');
  };
  utterance.onerror = () => {
    if (requestId === activeRequestId) setPlaybackState('idle');
  };

  if (requestId === activeRequestId) {
    setPlaybackState('playing');
    window.speechSynthesis.speak(utterance);
  }
}

export function stopJapaneseAudio(): void {
  activeRequestId += 1;
  if (activeAudio) {
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio.pause();
    activeAudio.currentTime = 0;
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  setPlaybackState('idle');
}

export async function speakJapanese(
  text: string,
  options?: { rate?: number; voice?: TtsVoice; sanitize?: boolean } | number,
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const shouldSanitize = typeof options === 'object' ? (options.sanitize ?? true) : true;
  const prepared = shouldSanitize ? sanitizeJapaneseForTts(text) : text.trim();
  if (!prepared) return false;

  const rate =
    typeof options === 'number'
      ? options
      : (options?.rate ?? getSavedRate());
  const voice: TtsVoice =
    typeof options === 'object' && options?.voice
      ? options.voice
      : getSavedVoice();

  stopJapaneseAudio();
  const requestId = activeRequestId;
  setPlaybackState('loading');

  try {
    const audioUrl = await fetchTtsAudioUrl(prepared, voice);
    if (requestId !== activeRequestId) {
      return false;
    }

    const audio = new Audio(audioUrl);
    audio.playbackRate = rate;
    if ('preservesPitch' in audio) {
      audio.preservesPitch = true;
    }

    audio.onended = () => {
      if (activeAudio === audio) {
        activeAudio = null;
      }
      if (requestId === activeRequestId) {
        setPlaybackState('idle');
      }
    };
    audio.onerror = () => {
      if (activeAudio === audio) {
        activeAudio = null;
      }
      if (requestId === activeRequestId) {
        setPlaybackState('idle');
      }
    };

    activeAudio = audio;
    await audio.play();
    if (requestId !== activeRequestId) {
      audio.pause();
      return false;
    }
    setPlaybackState('playing');
    return true;
  } catch (err) {
    if (requestId !== activeRequestId) return false;
    // Browser autoplay policy blocked playback without user gesture — do not fire fallback speech
    if (err instanceof DOMException && err.name === 'NotAllowedError') {
      setPlaybackState('idle');
      return false;
    }
    fallbackBrowserSpeech(prepared, rate, requestId);
    return true;
  }
}
