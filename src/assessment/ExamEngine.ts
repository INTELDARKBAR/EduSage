import { aiClient } from '../ai/AIClient';
import { buildExamGenerationPrompt } from '../ai/PromptManager';
import { tryExtractJsonObject } from '../ai/ResponseParser';
import type {
  AcademicSubjectId,
  ExamAttempt,
  ExamQuestion,
  LanguageCode,
  QuestionKind,
} from '../types/edusage';

export async function generateExamQuestions(params: {
  subjectId: AcademicSubjectId;
  topic: string;
  count: number;
  language: LanguageCode;
  kinds: QuestionKind[];
  signal?: AbortSignal;
}): Promise<ExamQuestion[]> {
  const { system, user } = buildExamGenerationPrompt(params);
  const result = await aiClient.sendTextRequest({
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    maxTokens: 6000,
    signal: params.signal,
  });

  const parsed = tryExtractJsonObject(result.text) as {
    questions?: Array<Partial<ExamQuestion>>;
  } | null;

  if (!parsed || !Array.isArray(parsed.questions) || parsed.questions.length === 0) {
    throw new Error('Could not parse structured examination questions from the AI response.');
  }

  return parsed.questions.map((q, i) => ({
    id: `q-${Date.now()}-${i}`,
    kind: q.kind ?? 'mcq',
    topicTag: q.topicTag || params.topic,
    prompt: q.prompt || `Question ${i + 1}`,
    options: Array.isArray(q.options) ? q.options : undefined,
    correctAnswer: q.correctAnswer || '',
    correctIndices: Array.isArray(q.correctIndices) ? q.correctIndices : undefined,
    explanation: q.explanation || 'Review the core concept from the lesson notes.',
    marks: typeof q.marks === 'number' && q.marks > 0 ? q.marks : 2,
  }));
}

function normalizeAnswerText(val: string): string {
  return val
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s.+-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function gradeObjectiveOrShortAnswer(question: ExamQuestion, rawAnswer: string | number[] | undefined): {
  earnedMarks: number;
  isCorrect: boolean;
} {
  if (rawAnswer === undefined) return { earnedMarks: 0, isCorrect: false };

  if (question.kind === 'multi_select' && Array.isArray(rawAnswer) && question.correctIndices) {
    const a = [...rawAnswer].sort().join(',');
    const b = [...question.correctIndices].sort().join(',');
    const exact = a === b;
    return { earnedMarks: exact ? question.marks : 0, isCorrect: exact };
  }

  const studentText = normalizeAnswerText(Array.isArray(rawAnswer) ? rawAnswer.join(' ') : String(rawAnswer));
  const targetText = normalizeAnswerText(question.correctAnswer);

  if (!studentText || !targetText) return { earnedMarks: 0, isCorrect: false };

  if (question.kind === 'mcq' || question.kind === 'true_false') {
    const match = studentText === targetText;
    return { earnedMarks: match ? question.marks : 0, isCorrect: match };
  }

  // Fill blank, numerical, short answer, oral: genuine keyword overlap check (never blindly correct)
  if (studentText === targetText || studentText.includes(targetText)) {
    return { earnedMarks: question.marks, isCorrect: true };
  }

  const targetTokens = targetText.split(' ').filter((w) => w.length > 2);
  if (targetTokens.length === 0) return { earnedMarks: 0, isCorrect: false };

  const studentSet = new Set(studentText.split(' '));
  let hits = 0;
  for (const token of targetTokens) {
    if (studentSet.has(token) || studentText.includes(token)) hits++;
  }
  const ratio = hits / targetTokens.length;
  if (ratio >= 0.75) return { earnedMarks: question.marks, isCorrect: true };
  if (ratio >= 0.4) return { earnedMarks: Math.max(1, Math.round(question.marks * 0.5)), isCorrect: false };
  return { earnedMarks: 0, isCorrect: false };
}

export function evaluateExamAttempt(params: {
  subjectId: AcademicSubjectId;
  topic: string;
  questions: ExamQuestion[];
  answers: Record<string, string | number[]>;
}): ExamAttempt {
  let score = 0;
  let totalMarks = 0;
  const weakSet = new Set<string>();

  for (const q of params.questions) {
    totalMarks += q.marks;
    const result = gradeObjectiveOrShortAnswer(q, params.answers[q.id]);
    score += result.earnedMarks;
    if (!result.isCorrect) {
      weakSet.add(q.topicTag);
    }
  }

  const pct = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;
  const weakTopics = Array.from(weakSet);
  const feedbackSummary =
    pct >= 85
      ? `Strong mastery (${pct}%). You are ready to advance or practice harder clinical/numerical cases.`
      : pct >= 60
        ? `Solid progress (${pct}%). Focus revision on: ${weakTopics.join(', ') || 'missed questions'}.`
        : `Needs reinforcement (${pct}%). Revisit the blackboard explanation and simplify: ${weakTopics.join(', ') || params.topic}.`;

  return {
    id: `exam-${Date.now()}`,
    subjectId: params.subjectId,
    topic: params.topic,
    createdAt: Date.now(),
    questions: params.questions,
    answers: params.answers,
    score,
    totalMarks,
    weakTopics,
    feedbackSummary,
  };
}
