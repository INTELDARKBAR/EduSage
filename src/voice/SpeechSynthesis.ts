/**
 * Modular browser SpeechSynthesis wrapper with:
 * - Natural text cleanup (Markdown, LaTeX, math/science symbols, Bengali preserved)
 * - Sentence-aware chunk queueing so long AI lectures never cut off mid-sentence
 * - Volume, rate, pause, resume, stop, and language-aware voice ranking
 * - Generation guard preventing stale onEnd/onError races during interruption
 *
 * Structured cleanly so external neural TTS engines can swap in later.
 */

export interface SpeechSynthesisCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  onError?: (err: string) => void;
}

export interface SpeechSpeakOptions {
  lang: string;
  rate?: number;
  volume?: number;
  voiceName?: string;
}

const SYMBOL_REPLACEMENTS: [RegExp, string][] = [
  [/→|⇒|➜/g, ' leads to '],
  [/←/g, ' from '],
  [/↔|⇔/g, ' equals '],
  [/≤/g, ' less than or equal to '],
  [/≥/g, ' greater than or equal to '],
  [/≠/g, ' not equal to '],
  [/≈/g, ' approximately '],
  [/×/g, ' times '],
  [/÷/g, ' divided by '],
  [/±/g, ' plus or minus '],
  [/∞/g, ' infinity '],
  [/²/g, ' squared '],
  [/³/g, ' cubed '],
  [/β₁/g, ' beta 1 '],
  [/β₂/g, ' beta 2 '],
  [/α/g, ' alpha '],
  [/β/g, ' beta '],
  [/γ/g, ' gamma '],
  [/Δ|δ/g, ' delta '],
  [/μ/g, ' micro '],
  [/λ/g, ' lambda '],
  [/π/g, ' pi '],
  [/θ/g, ' theta '],
  [/°C/g, ' degrees Celsius '],
  [/°F/g, ' degrees Fahrenheit '],
  [/°/g, ' degrees '],
  [/\bvs\./gi, 'versus'],
  [/\be\.g\./gi, 'for example'],
  [/\bi\.e\./gi, 'that is'],
];

/**
 * Pure helper: transforms AI lecture text (with Markdown / LaTeX / symbols) into clean spoken text.
 * Preserves Unicode scripts such as Bengali.
 */
export function prepareTextForSpeech(text: string): string {
  if (!text) return '';

  let cleaned = text
    // Strip code blocks' fences while keeping spoken text tidy
    .replace(/```[\s\S]*?```/g, ' (code shown on the board) ')
    .replace(/`([^`]+)`/g, '$1')
    // Common LaTeX patterns
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1 over $2')
    .replace(/\\sqrt\{([^}]*)\}/g, 'square root of $1')
    .replace(/\\vec\{([^}]*)\}/g, '$1')
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\cdot/g, ' times ')
    .replace(/\\times/g, ' times ')
    .replace(/\\quad/g, ', ')
    // Remove Markdown formatting
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/^\s*[-•*]\s+/gm, '');

  for (const [pattern, replacement] of SYMBOL_REPLACEMENTS) {
    cleaned = cleaned.replace(pattern, replacement);
  }

  return cleaned
    .replace(/[$\\{}[\]]/g, ' ')
    .replace(/\s+([,.;:!?।])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Pure helper: splits long explanations into sentence-sized chunks (including Bengali danda `।`)
 * so browser SpeechSynthesis never silently stops after ~15 seconds on long lectures.
 */
export function splitTextIntoSpeechChunks(text: string, maxLen = 190): string[] {
  const cleaned = prepareTextForSpeech(text);
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  const sentenceMatches = cleaned.match(/[^.!?।\n]+[.!?।\n]*/g) ?? [cleaned];
  const chunks: string[] = [];
  let buffer = '';

  const pushBuffer = () => {
    const trimmed = buffer.trim();
    if (trimmed) chunks.push(trimmed);
    buffer = '';
  };

  for (const rawSentence of sentenceMatches) {
    const sentence = rawSentence.trim();
    if (!sentence) continue;

    if (sentence.length > maxLen) {
      // Flush existing buffer first
      pushBuffer();
      // Split oversized sentence on clause punctuation or spaces
      const clauses = sentence.split(/(?<=[,;:])\s+/);
      let subBuf = '';
      for (const clause of clauses) {
        if ((subBuf + ' ' + clause).trim().length <= maxLen) {
          subBuf = (subBuf + ' ' + clause).trim();
        } else {
          if (subBuf) chunks.push(subBuf);
          if (clause.length <= maxLen) {
            subBuf = clause;
          } else {
            // Hard-wrap by word boundary
            const words = clause.split(/\s+/);
            let wordBuf = '';
            for (const w of words) {
              if ((wordBuf + ' ' + w).trim().length <= maxLen) {
                wordBuf = (wordBuf + ' ' + w).trim();
              } else {
                if (wordBuf) chunks.push(wordBuf);
                wordBuf = w;
              }
            }
            subBuf = wordBuf;
          }
        }
      }
      if (subBuf) chunks.push(subBuf);
      continue;
    }

    if ((buffer + ' ' + sentence).trim().length <= maxLen) {
      buffer = (buffer + ' ' + sentence).trim();
    } else {
      pushBuffer();
      buffer = sentence;
    }
  }

  pushBuffer();
  return chunks;
}

export class BrowserSpeechSynthesis {
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private queue: string[] = [];
  private speaking = false;
  private paused = false;
  private sessionId = 0;

  isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  }

  getVoices(): SpeechSynthesisVoice[] {
    if (!this.isSupported()) return [];
    return window.speechSynthesis.getVoices();
  }

  subscribeVoicesChanged(listener: () => void): () => void {
    if (!this.isSupported()) return () => {};
    const synth = window.speechSynthesis;
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', listener);
      return () => synth.removeEventListener('voiceschanged', listener);
    }
    const prev = synth.onvoiceschanged;
    synth.onvoiceschanged = listener;
    return () => {
      if (synth.onvoiceschanged === listener) synth.onvoiceschanged = prev;
    };
  }

  selectVoiceForLanguage(lang: string, preferredVoiceName?: string): SpeechSynthesisVoice | null {
    const voices = this.getVoices();
    if (!voices.length) return null;

    if (preferredVoiceName) {
      const exact = voices.find((v) => v.name === preferredVoiceName);
      if (exact) return exact;
    }

    const normalized = lang.toLowerCase();
    const base = normalized.split('-')[0];
    const rank = (v: SpeechSynthesisVoice): number => {
      const vLang = v.lang.toLowerCase();
      const vName = v.name.toLowerCase();
      let score = 0;
      if (vLang === normalized) score += 100;
      else if (vLang.startsWith(base)) score += 60;
      else if (v.default) score += 20;
      // Prefer clearer built-in / natural voices when available
      if (vName.includes('natural') || vName.includes('neural') || vName.includes('enhanced')) score += 18;
      if (vName.includes('google') || vName.includes('microsoft') || vName.includes('samantha') || vName.includes('daniel')) {
        score += 12;
      }
      if (v.localService) score += 4;
      return score;
    };

    return [...voices].sort((a, b) => rank(b) - rank(a))[0] ?? null;
  }

  speak(text: string, options: SpeechSpeakOptions, callbacks?: SpeechSynthesisCallbacks) {
    if (!this.isSupported()) {
      callbacks?.onError?.('Speaker output is not supported in this browser.');
      callbacks?.onEnd?.();
      return;
    }

    this.stop();
    const chunks = splitTextIntoSpeechChunks(text);
    if (!chunks.length) {
      callbacks?.onEnd?.();
      return;
    }

    const activeSession = ++this.sessionId;
    this.queue = chunks;
    const rate = Math.min(1.6, Math.max(0.6, options.rate ?? 1));
    const volume = Math.min(1, Math.max(0, options.volume ?? 1));

    if (volume === 0) {
      callbacks?.onEnd?.();
      return;
    }

    const voice = this.selectVoiceForLanguage(options.lang, options.voiceName);
    let startedOnce = false;

    const speakNext = () => {
      if (this.sessionId !== activeSession) return;
      const nextChunk = this.queue.shift();
      if (!nextChunk) {
        this.speaking = false;
        this.paused = false;
        this.currentUtterance = null;
        callbacks?.onEnd?.();
        return;
      }

      const utterance = new SpeechSynthesisUtterance(nextChunk);
      utterance.lang = voice?.lang || options.lang;
      utterance.rate = rate;
      utterance.volume = volume;
      utterance.pitch = 1;
      if (voice) utterance.voice = voice;

      utterance.onstart = () => {
        if (this.sessionId !== activeSession) return;
        this.speaking = true;
        this.paused = false;
        if (!startedOnce) {
          startedOnce = true;
          callbacks?.onStart?.();
        }
      };

      utterance.onpause = () => {
        if (this.sessionId !== activeSession) return;
        this.paused = true;
        callbacks?.onPause?.();
      };

      utterance.onresume = () => {
        if (this.sessionId !== activeSession) return;
        this.paused = false;
        callbacks?.onResume?.();
      };

      utterance.onend = () => {
        if (this.sessionId !== activeSession) return;
        speakNext();
      };

      utterance.onerror = (ev) => {
        if (this.sessionId !== activeSession) return;
        this.queue = [];
        this.speaking = false;
        this.paused = false;
        this.currentUtterance = null;

        if (ev.error === 'not-allowed') {
          callbacks?.onError?.('Browser blocked automatic audio. Tap Speak to listen.');
        } else if (ev.error !== 'canceled' && ev.error !== 'interrupted') {
          callbacks?.onError?.(`Speaker output error: ${ev.error}`);
        }
        callbacks?.onEnd?.();
      };

      this.currentUtterance = utterance;
      try {
        window.speechSynthesis.speak(utterance);
      } catch (err) {
        if (this.sessionId !== activeSession) return;
        this.queue = [];
        this.speaking = false;
        this.paused = false;
        this.currentUtterance = null;
        callbacks?.onError?.(err instanceof Error ? err.message : 'Unable to start speaker output.');
        callbacks?.onEnd?.();
      }
    };

    speakNext();
  }

  pause() {
    if (this.isSupported() && window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause();
      this.paused = true;
    }
  }

  resume() {
    if (this.isSupported() && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      this.paused = false;
    }
  }

  stop() {
    this.sessionId += 1;
    this.queue = [];
    if (this.isSupported()) {
      window.speechSynthesis.cancel();
    }
    this.speaking = false;
    this.paused = false;
    this.currentUtterance = null;
  }

  getState() {
    return { speaking: this.speaking, paused: this.paused, active: this.currentUtterance !== null };
  }
}
