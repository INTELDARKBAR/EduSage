import { BrowserSpeechRecognition, type RecognitionCallbacks } from './SpeechRecognition';
import {
  BrowserSpeechSynthesis,
  type SpeechSpeakOptions,
  type SpeechSynthesisCallbacks,
} from './SpeechSynthesis';

/**
 * Coordinates AI speaker output and student microphone input so the student
 * can interrupt the teacher cleanly with zero overlapping audio.
 */
export class VoiceController {
  readonly recognition = new BrowserSpeechRecognition();
  readonly synthesis = new BrowserSpeechSynthesis();

  speakTeacher(
    text: string,
    options: SpeechSpeakOptions,
    callbacks?: SpeechSynthesisCallbacks,
  ) {
    this.recognition.abort();
    this.synthesis.speak(text, options, callbacks);
  }

  interruptAndListen(lang: string, callbacks: RecognitionCallbacks) {
    // 1. Immediately stop teacher speech before opening mic
    this.synthesis.stop();
    // 2. Capture student speech
    this.recognition.start(lang, callbacks);
  }

  stopAll() {
    this.recognition.abort();
    this.synthesis.stop();
  }
}

export const voiceController = new VoiceController();
