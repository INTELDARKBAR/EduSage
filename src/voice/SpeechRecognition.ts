/**
 * Modular browser SpeechRecognition wrapper.
 * Supports English, Bengali (bn-BD / bn-IN), and Banglish where the browser supports it.
 * Designed behind an interface so future cloud ASR providers can plug in cleanly.
 */

export interface SpeechRecognitionResultEventLike {
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
  resultIndex: number;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((ev: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export interface RecognitionCallbacks {
  onInterim?: (text: string) => void;
  onFinal?: (text: string) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
}

export class BrowserSpeechRecognition {
  private instance: SpeechRecognitionLike | null = null;
  private listening = false;
  private finalTranscript = '';

  isSupported(): boolean {
    return getSpeechRecognitionCtor() !== null;
  }

  isListening(): boolean {
    return this.listening;
  }

  start(lang: string, callbacks: RecognitionCallbacks) {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      callbacks.onError?.('Voice input is not supported in this browser. You can type your question instead.');
      return;
    }

    this.stop();
    const rec = new Ctor();
    rec.lang = lang;
    rec.continuous = false;
    rec.interimResults = true;
    this.finalTranscript = '';

    rec.onresult = (event) => {
      let interim = '';
      let finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const phrase = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalText += phrase;
        } else {
          interim += phrase;
        }
      }
      if (finalText) {
        this.finalTranscript = `${this.finalTranscript} ${finalText}`.trim();
        callbacks.onInterim?.(this.finalTranscript);
      } else if (interim) {
        callbacks.onInterim?.(`${this.finalTranscript} ${interim}`.trim());
      }
    };

    rec.onerror = (ev) => {
      if (ev.error === 'no-speech') {
        callbacks.onError?.('No speech detected. Try speaking closer to the microphone.');
      } else if (ev.error === 'not-allowed') {
        callbacks.onError?.('Microphone permission was denied. Allow mic access in browser settings.');
      } else if (ev.error !== 'aborted') {
        callbacks.onError?.(`Microphone error: ${ev.error}`);
      }
    };

    rec.onend = () => {
      this.listening = false;
      if (this.finalTranscript) {
        callbacks.onFinal?.(this.finalTranscript);
      }
      callbacks.onEnd?.();
    };

    try {
      rec.start();
      this.instance = rec;
      this.listening = true;
    } catch {
      this.listening = false;
      callbacks.onError?.('Could not start microphone recognition.');
    }
  }

  stop() {
    if (this.instance) {
      try {
        this.instance.stop();
      } catch {
        // Ignore already-stopped state
      }
      this.instance = null;
    }
    this.listening = false;
  }

  abort() {
    if (this.instance) {
      try {
        this.instance.abort();
      } catch {
        // Ignore
      }
      this.instance = null;
    }
    this.listening = false;
  }
}
