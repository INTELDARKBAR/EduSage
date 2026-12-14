import type { ChatMessage } from './AIClient';
import type { TranscriptEntry } from '../types/edusage';

const MAX_HISTORY_MESSAGES = 12;

export class ContextManager {
  private messages: ChatMessage[] = [];

  reset() {
    this.messages = [];
  }

  seedFromTranscript(entries: TranscriptEntry[]) {
    this.messages = entries.slice(-MAX_HISTORY_MESSAGES).map((e) => ({
      role: e.role === 'teacher' ? 'assistant' : 'user',
      content: e.text,
    }));
  }

  pushUser(content: string) {
    this.messages.push({ role: 'user', content: content.trim() });
    this.trim();
  }

  pushAssistant(content: string) {
    this.messages.push({ role: 'assistant', content: content.trim() });
    this.trim();
  }

  popLast() {
    this.messages.pop();
  }

  private trim() {
    if (this.messages.length > MAX_HISTORY_MESSAGES * 2) {
      this.messages = this.messages.slice(-MAX_HISTORY_MESSAGES);
    }
  }

  buildMessages(systemPrompt: string): ChatMessage[] {
    return [{ role: 'system', content: systemPrompt }, ...this.messages.slice(-MAX_HISTORY_MESSAGES)];
  }

  getHistory(): ChatMessage[] {
    return [...this.messages];
  }
}

export function computeMasteryStats(entries: {
  questionsAsked: number;
  correctAnswers: number;
  incorrectAnswers: number;
  completedSections: number;
}): { accuracyPercent: number; statusLabel: string } {
  const total = entries.correctAnswers + entries.incorrectAnswers;
  if (total === 0) {
    return {
      accuracyPercent: entries.completedSections > 0 ? 70 : 0,
      statusLabel: entries.completedSections > 0 ? 'Building foundation' : 'Just starting',
    };
  }
  const accuracyPercent = Math.round((entries.correctAnswers / total) * 100);
  if (accuracyPercent >= 85) return { accuracyPercent, statusLabel: 'Strong grasp' };
  if (accuracyPercent >= 60) return { accuracyPercent, statusLabel: 'Progressing well' };
  return { accuracyPercent, statusLabel: 'Needs reinforcement' };
}
