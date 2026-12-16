import { aiClient } from './AIClient';
import { ContextManager } from './ContextManager';
import { buildTeacherSystemPrompt } from './PromptManager';
import { parseTeacherResponse } from './ResponseParser';
import type {
  AcademicSubjectId,
  LanguageCode,
  TeacherTurnResponse,
  TeachingModeId,
} from '../types/edusage';

export interface StartLessonParams {
  subjectId: AcademicSubjectId;
  topic: string;
  mode: TeachingModeId;
  language: LanguageCode;
  studentName?: string;
  academicLevel?: string;
  misconceptions?: string[];
  signal?: AbortSignal;
}

export const MAX_AUTO_SECTIONS = 12;

export interface StudentInteractionParams extends StartLessonParams {
  studentMessage: string;
  interactionType: 'question' | 'answer' | 'interruption' | 'continue' | 'auto_continue' | 'simplify' | 'example' | 'quiz';
  useDeepReasoning?: boolean;
  completedSections?: string[];
  nextSectionHint?: string;
}

export function evaluateLoopContinuation(params: {
  topicComplete?: boolean;
  completionPercent?: number;
  autoSectionsRun: number;
  maxAutoSections?: number;
  autoSpeakEnabled: boolean;
}): { shouldContinue: boolean; reason: 'continue' | 'topic_complete' | 'max_sections_reached'; delayMs: number } {
  const cap = params.maxAutoSections ?? MAX_AUTO_SECTIONS;
  if (params.topicComplete === true || (typeof params.completionPercent === 'number' && params.completionPercent >= 100)) {
    return { shouldContinue: false, reason: 'topic_complete', delayMs: 0 };
  }
  if (params.autoSectionsRun >= cap) {
    return { shouldContinue: false, reason: 'max_sections_reached', delayMs: 0 };
  }
  return {
    shouldContinue: true,
    reason: 'continue',
    delayMs: params.autoSpeakEnabled ? 1800 : 3000,
  };
}

export class TeachingEngine {
  readonly context = new ContextManager();

  reset() {
    this.context.reset();
  }

  async startLesson(params: StartLessonParams): Promise<TeacherTurnResponse> {
    this.context.reset();
    const systemPrompt = buildTeacherSystemPrompt({
      subjectId: params.subjectId,
      mode: params.mode,
      language: params.language,
      studentName: params.studentName,
      academicLevel: params.academicLevel,
      misconceptions: params.misconceptions,
    });

    const userPrompt = `Begin teaching the lesson topic: "${params.topic}".
Introduce the topic warmly like a real university professor, write the lesson heading and opening concepts progressively on the board, include one key equation or structured visual if appropriate for the subject, and end with one thought-provoking opening question for the student.`;

    this.context.pushUser(userPrompt);

    try {
      const result = await aiClient.sendTextRequest({
        messages: this.context.buildMessages(systemPrompt),
        signal: params.signal,
      });
      this.context.pushAssistant(result.text);
      return parseTeacherResponse(result.text, result.provider, params.topic);
    } catch (err) {
      this.context.popLast();
      throw err;
    }
  }

  async respondToStudent(params: StudentInteractionParams): Promise<TeacherTurnResponse> {
    const systemPrompt = buildTeacherSystemPrompt({
      subjectId: params.subjectId,
      mode: params.mode,
      language: params.language,
      studentName: params.studentName,
      academicLevel: params.academicLevel,
      misconceptions: params.misconceptions,
    });

    const coveredList =
      params.completedSections && params.completedSections.length > 0
        ? params.completedSections.join('; ')
        : 'none yet';
    const nextHint = params.nextSectionHint ? ` Suggested next section: "${params.nextSectionHint}".` : '';

    const directiveMap: Record<StudentInteractionParams['interactionType'], string> = {
      question: `The student asks a question: "${params.studentMessage}". Answer clearly with an analogy or example, update the board with the clarifying points, then invite them back to the lesson.`,
      interruption: `The student paused and interrupted mid-explanation to say: "${params.studentMessage}". Acknowledge the interruption kindly, resolve their doubt directly, update the board where helpful, and seamlessly resume.`,
      answer: `The student answered your previous question with: "${params.studentMessage}". Carefully evaluate whether the answer demonstrates genuine understanding or a misconception. Include the "evaluation" JSON object with honest feedback. If incorrect, explain using simpler language and a fresh analogy before advancing.`,
      continue: `Proceed to the next logical section of "${params.topic}". Already covered sections: ${coveredList}.${nextHint} Write the new subheading and progressive board points, introduce a visual or worked example if helpful, update completion_percent honestly, and set topic_complete: true ONLY once the entire topic (including summary) is thoroughly finished.`,
      auto_continue: `You are running in Full-Topic Continuous Lecture Mode for "${params.topic}". Do NOT stop, pause, or ask the student to reply before continuing—deliver a brief rhetorical check-in if helpful, keep question_for_student omitted, and smoothly teach the NEXT uncovered section.${nextHint} Already covered sections (DO NOT repeat these): ${coveredList}. Update completion_percent honestly (e.g. +15 to +25% per section). Set topic_complete: true and completion_percent: 100 ONLY when fundamentals, core mechanisms/derivations, worked examples, key distinctions/misconceptions, and a final wrap-up summary are ALL complete.`,
      simplify: `The student found the last concept difficult. Stop advancing, re-explain it from first principles using simpler language and a relatable everyday analogy, and write a clean breakdown on the board.`,
      example: `Provide a concrete worked example, numerical calculation, or real-world clinical/practical case for the current concept in "${params.topic}". Show every step on the board.`,
      quiz: `Pause briefly like a real professor and ask the student ONE thoughtful check-for-understanding question about "${params.topic}" based on what has been taught so far. Set "question_for_student" clearly, provide exactly 4 plausible, concise options in "question_options", and set "question_correct_option" to the exact best option text. Do NOT reveal the answer in "spoken_text" or on the board yet.`,
    };

    const userPrompt = directiveMap[params.interactionType];

    // Optional server-side Deep Reasoning mode using gemini-4-carbon (ThinkingLevel.HIGH)
    if (params.useDeepReasoning && (params.interactionType === 'question' || params.interactionType === 'interruption')) {
      const result = await aiClient.sendDeepReasoningRequest(
        `${userPrompt}\n\nLesson topic: ${params.topic}`,
        systemPrompt,
        params.signal,
      );
      this.context.pushUser(params.studentMessage);
      this.context.pushAssistant(result.text);
      return parseTeacherResponse(result.text, result.provider, params.topic);
    }

    this.context.pushUser(userPrompt);
    try {
      const result = await aiClient.sendTextRequest({
        messages: this.context.buildMessages(systemPrompt),
        signal: params.signal,
      });
      this.context.pushAssistant(result.text);
      return parseTeacherResponse(result.text, result.provider, params.topic);
    } catch (err) {
      this.context.popLast();
      throw err;
    }
  }
}

export function buildInstantNewtonStarterLesson(): TeacherTurnResponse {
  return {
    lessonTitle: "Newton's Laws of Motion",
    sectionTitle: 'Introduction & Force Fundamentals',
    spokenText:
      "Welcome! Today we are going to learn Newton's laws of motion. Before we begin, let's understand what force really means: it is not just a push or a pull, it is any interaction capable of changing an object's state of motion. Look at the force diagram appearing on the board—when an applied push exceeds friction, the object accelerates in the direction of the net force.",
    questionForStudent:
      'If a book rests quietly on a wooden table, does that mean zero forces are acting on it, or are the forces balanced?',
    questionOptions: [
      'Zero forces act on the book at all',
      'Gravity and the normal force are balanced (net force = 0)',
      'Only gravity acts downward on the book',
      'Friction pushes the book upward continuously',
    ],
    questionCorrectOption: 'Gravity and the normal force are balanced (net force = 0)',
    actions: [
      { type: 'WRITE_HEADING', content: "Newton's Laws of Motion", accent: 'default' },
      {
        type: 'WRITE_TEXT',
        content:
          'Classical mechanics describes how net force governs inertia, acceleration, and action-reaction pairs.',
      },
      {
        type: 'WRITE_BULLET',
        content: 'First Law (Inertia): Velocity remains constant unless a net external force acts.',
      },
      {
        type: 'WRITE_EQUATION',
        content: '\\vec{F}_{\\text{net}} = m \\vec{a}',
        accent: 'gold',
      },
      {
        type: 'DRAW_DIAGRAM',
        diagramType: 'force_vector',
        label: 'Force vectors acting on a block moving right',
      },
      {
        type: 'HIGHLIGHT',
        content: 'Key insight: Zero acceleration means balanced net force, not necessarily zero forces.',
      },
    ],
    topicComplete: false,
    completionPercent: 25,
    nextSectionHint: "Newton's Second Law & Worked Force Calculations",
    providerUsed: 'starter-lesson',
  };
}

export function buildInstantBetaBlockerStarterLesson(): TeacherTurnResponse {
  return {
    lessonTitle: 'Mechanism of Action of Beta Blockers',
    sectionTitle: 'Adrenergic Receptor Blockade',
    spokenText:
      'Welcome to Pharmacology. Today we explore how beta blockers protect the heart and lower blood pressure. First, let us recall what beta-1 receptors do in the myocardium: when norepinephrine binds them, heart rate and contractility rise. By competitively blocking these receptors, beta blockers calm cardiac workload and reduce oxygen demand.',
    questionForStudent:
      'When beta-1 receptors in the SA node and myocardium are selectively blocked, what happens to heart rate and myocardial oxygen demand?',
    questionOptions: [
      'Both heart rate and oxygen demand decrease',
      'Heart rate increases while oxygen demand decreases',
      'Both heart rate and oxygen demand increase',
      'Neither heart rate nor oxygen demand changes',
    ],
    questionCorrectOption: 'Both heart rate and oxygen demand decrease',
    actions: [
      { type: 'WRITE_HEADING', content: 'Beta-Adrenergic Receptor Antagonists', accent: 'default' },
      {
        type: 'WRITE_SUBHEADING',
        content: '1. Receptor Subtypes & Physiological Effects',
        accent: 'sky',
      },
      {
        type: 'CREATE_TABLE',
        label: 'Beta Receptor Comparison',
        table: {
          headers: ['Receptor', 'Primary Site', 'Agonist Effect', 'Blockade Result'],
          rows: [
            ['β₁ (Gs)', 'Heart & JG cells', '↑ HR, ↑ contractility, ↑ renin', '↓ HR, ↓ BP, ↓ O₂ demand'],
            ['β₂ (Gs)', 'Bronchi & vessels', 'Bronchodilation, vasodilation', 'Risk of bronchospasm'],
          ],
        },
      },
      {
        type: 'DRAW_DIAGRAM',
        diagramType: 'receptor_pathway',
        label: 'Competitive blockade of β₁ Gs–cAMP pathway',
      },
      {
        type: 'HIGHLIGHT',
        content: 'Clinical pearl: Use cardioselective β₁ blockers (e.g., metoprolol) cautiously if airway disease is present.',
      },
    ],
    topicComplete: false,
    completionPercent: 25,
    nextSectionHint: 'Selective vs. Non-Selective Beta Blockers & Contraindications',
    providerUsed: 'starter-lesson',
  };
}
