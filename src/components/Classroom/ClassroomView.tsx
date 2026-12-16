import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Hand,
  Send,
  ArrowRight,
  HelpCircle,
  Lightbulb,
  BookOpen,
  Image as ImageIcon,
  Square,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ThumbsUp,
  RotateCcw,
  Volume2,
  VolumeX,
  Repeat,
  PauseCircle,
  ListChecks,
} from 'lucide-react';
import {
  LANGUAGE_OPTIONS,
  SUBJECTS,
  TEACHING_MODES,
  normalizeLanguageCode,
  type AcademicSubjectId,
  type ClassroomState,
  type LanguageCode,
  type LessonRecord,
  type StudentProfile,
  type TeachingModeId,
} from '../../types/edusage';
import { ProfessorStage } from '../TeacherAvatar/ProfessorStage';
import { DigitalBlackboard } from '../Blackboard/DigitalBlackboard';
import {
  MAX_AUTO_SECTIONS,
  TeachingEngine,
  buildInstantBetaBlockerStarterLesson,
  buildInstantNewtonStarterLesson,
  evaluateLoopContinuation,
} from '../../ai/TeachingEngine';
import { createBoardActions, getActionDelayMs } from '../../ai/BoardCommandEngine';
import { isNewtonMotionTopic } from '../../ai/ResponseParser';
import { computeMasteryStats } from '../../ai/ContextManager';
import { voiceController } from '../../voice/VoiceController';

interface ClassroomViewProps {
  lesson: LessonRecord | null;
  profile: StudentProfile;
  onUpdateProfile: (patch: Partial<StudentProfile>) => void;
  onSaveLesson: (lesson: LessonRecord) => void;
  onOpenNotesForLesson: (lesson: LessonRecord) => void;
  onStartNewLesson: (subjectId: AcademicSubjectId, topic: string, mode: TeachingModeId) => void;
}

export function ClassroomView({
  lesson,
  profile,
  onUpdateProfile,
  onSaveLesson,
  onOpenNotesForLesson,
  onStartNewLesson,
}: ClassroomViewProps) {
  const engineRef = useRef(new TeachingEngine());
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<number | null>(null);
  const autoLoopTimerRef = useRef<number | null>(null);
  const autoLoopActiveRef = useRef(false);
  const autoLoopCountRef = useRef(0);

  const [classroomState, setClassroomState] = useState<ClassroomState>('idle');
  const [spokenText, setSpokenText] = useState('');
  const [pendingQuestion, setPendingQuestion] = useState<string | undefined>(undefined);
  const [pendingQuestionOptions, setPendingQuestionOptions] = useState<string[]>([]);
  const [pendingQuestionCorrect, setPendingQuestionCorrect] = useState<string | undefined>(undefined);
  const [selectedMcqOption, setSelectedMcqOption] = useState<string | null>(null);
  const [studentInput, setStudentInput] = useState('');
  const [interimSpeech, setInterimSpeech] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [providerLabel, setProviderLabel] = useState<string>('');
  const [visibleCount, setVisibleCount] = useState<number>(0);
  const [isQueuePaused, setIsQueuePaused] = useState(false);
  const [isSpeechPaused, setIsSpeechPaused] = useState(false);
  const [useDeepReasoning, setUseDeepReasoning] = useState(false);
  const [lastEval, setLastEval] = useState<{ correct: boolean; feedback: string } | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const [topicDraft, setTopicDraft] = useState("Newton's laws of motion");
  const [subjectDraft, setSubjectDraft] = useState<AcademicSubjectId>('physics');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [autoLoopActive, setAutoLoopActive] = useState(false);
  const [autoLoopCount, setAutoLoopCount] = useState(0);
  const [nextSectionHint, setNextSectionHint] = useState<string | undefined>(undefined);
  const [loopNotice, setLoopNotice] = useState<string | null>(null);
  const speechSupported = useMemo(() => voiceController.synthesis.isSupported(), []);

  const subject = useMemo(
    () => SUBJECTS.find((s) => s.id === (lesson?.subjectId ?? subjectDraft)) ?? SUBJECTS[0],
    [lesson?.subjectId, subjectDraft],
  );

  const sortedVoices = useMemo(() => {
    const targetLang = (lesson?.language ?? profile.preferredLanguage).toLowerCase();
    const base = targetLang.split('-')[0];
    return [...voices].sort((a, b) => {
      const aExact = a.lang.toLowerCase() === targetLang ? 2 : a.lang.toLowerCase().startsWith(base) ? 1 : 0;
      const bExact = b.lang.toLowerCase() === targetLang ? 2 : b.lang.toLowerCase().startsWith(base) ? 1 : 0;
      if (aExact !== bExact) return bExact - aExact;
      return a.name.localeCompare(b.name);
    });
  }, [voices, lesson?.language, profile.preferredLanguage]);

  // Load device voices reliably with proper listener cleanup
  useEffect(() => {
    const syncVoices = () => setVoices(voiceController.synthesis.getVoices());
    syncVoices();
    const unsubscribe = voiceController.synthesis.subscribeVoicesChanged(syncVoices);
    return () => {
      unsubscribe();
      voiceController.stopAll();
      if (abortRef.current) abortRef.current.abort();
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (autoLoopTimerRef.current) window.clearTimeout(autoLoopTimerRef.current);
    };
  }, []);

  // Keep refs synchronized with auto-loop state
  useEffect(() => {
    autoLoopActiveRef.current = autoLoopActive;
  }, [autoLoopActive]);

  useEffect(() => {
    autoLoopCountRef.current = autoLoopCount;
  }, [autoLoopCount]);

  const stopAutoLoop = (notice?: string) => {
    if (autoLoopTimerRef.current) {
      window.clearTimeout(autoLoopTimerRef.current);
      autoLoopTimerRef.current = null;
    }
    autoLoopActiveRef.current = false;
    setAutoLoopActive(false);
    if (notice) setLoopNotice(notice);
  };

  // Hydrate classroom view when switching lessons
  useEffect(() => {
    if (!lesson) {
      setClassroomState('idle');
      setVisibleCount(0);
      setSpokenText('');
      setPendingQuestion(undefined);
      setPendingQuestionOptions([]);
      setPendingQuestionCorrect(undefined);
      setSelectedMcqOption(null);
      return;
    }

    engineRef.current.context.seedFromTranscript(lesson.transcript);
    const lastTeacher = [...lesson.transcript].reverse().find((t) => t.role === 'teacher');
    setSpokenText(lastTeacher?.text ?? '');
    setVisibleCount(lesson.boardActions.length);
    setErrorMsg(null);
    setLastEval(null);
    setSelectedMcqOption(null);
    // Hydrate starter check-in MCQ for seeded Newton/Beta-Blocker lessons so students can answer immediately
    if (isNewtonMotionTopic(lesson.title) && lesson.transcript.length <= 2) {
      const s = buildInstantNewtonStarterLesson();
      setPendingQuestion(s.questionForStudent);
      setPendingQuestionOptions(s.questionOptions ?? []);
      setPendingQuestionCorrect(s.questionCorrectOption);
    } else if (lesson.title.toLowerCase().includes('beta') && lesson.transcript.length <= 2) {
      const s = buildInstantBetaBlockerStarterLesson();
      setPendingQuestion(s.questionForStudent);
      setPendingQuestionOptions(s.questionOptions ?? []);
      setPendingQuestionCorrect(s.questionCorrectOption);
    } else {
      const lastEntry = lesson.transcript[lesson.transcript.length - 1];
      if (lastEntry?.role === 'teacher' && lastEntry.tag === 'question') {
        setPendingQuestion(lastEntry.text);
      } else {
        setPendingQuestion(undefined);
      }
      setPendingQuestionOptions([]);
      setPendingQuestionCorrect(undefined);
    }
    setIsQueuePaused(false);
    setLoopNotice(null);
    setNextSectionHint(undefined);
    stopAutoLoop();
    setAutoLoopCount(0);
    setClassroomState(lesson.completed ? 'completed' : 'idle');
  }, [lesson?.id]);

  // Progressive board writing queue
  useEffect(() => {
    if (!lesson || isQueuePaused) return;
    if (visibleCount >= lesson.boardActions.length) {
      if (classroomState === 'writing') {
        setClassroomState(pendingQuestion ? 'waiting_answer' : 'idle');
      }
      return;
    }

    const nextAction = lesson.boardActions[visibleCount];
    const delay = getActionDelayMs(nextAction);
    timerRef.current = window.setTimeout(() => {
      setVisibleCount((prev) => Math.min(prev + 1, lesson.boardActions.length));
    }, delay);

    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [lesson?.boardActions.length, visibleCount, isQueuePaused, classroomState, pendingQuestion]);

  // Continuous Full-Topic Lecture Loop: waits until BOTH blackboard writing AND speaker finish
  useEffect(() => {
    if (!lesson || !autoLoopActive || isQueuePaused) return;
    const busyStates: ClassroomState[] = ['preparing', 'processing', 'listening', 'paused', 'speaking'];
    if (busyStates.includes(classroomState)) return;
    if (visibleCount < lesson.boardActions.length) return;
    if (lesson.boardActions.length === 0) return;

    const decision = evaluateLoopContinuation({
      topicComplete: lesson.completed,
      completionPercent: lesson.progressPercent,
      autoSectionsRun: autoLoopCount,
      autoSpeakEnabled: profile.autoSpeak,
    });

    if (!decision.shouldContinue) {
      if (decision.reason === 'topic_complete') {
        stopAutoLoop('Topic complete — all planned sections have been covered.');
      } else if (decision.reason === 'max_sections_reached') {
        stopAutoLoop(`Paused after ${MAX_AUTO_SECTIONS} continuous sections. Click Continue or restart loop to go deeper.`);
      }
      return;
    }

    autoLoopTimerRef.current = window.setTimeout(() => {
      if (!autoLoopActiveRef.current) return;
      void handleStudentSend('', 'auto_continue');
    }, decision.delayMs);

    return () => {
      if (autoLoopTimerRef.current) {
        window.clearTimeout(autoLoopTimerRef.current);
        autoLoopTimerRef.current = null;
      }
    };
  }, [
    lesson?.id,
    lesson?.completed,
    lesson?.progressPercent,
    lesson?.boardActions.length,
    autoLoopActive,
    autoLoopCount,
    isQueuePaused,
    classroomState,
    visibleCount,
    profile.autoSpeak,
  ]);

  const speakExplanation = (
    text: string,
    lang: LanguageCode,
    opts?: { force?: boolean; hasQuestion?: boolean },
  ) => {
    const force = opts?.force ?? false;
    const hasQuestion = opts?.hasQuestion ?? Boolean(pendingQuestion);
    if (!force && !profile.autoSpeak) {
      return;
    }
    if (!speechSupported) {
      if (force) setSpeechNotice('Speaker output is not supported in this browser.');
      return;
    }
    if (!text.trim()) return;

    const effectiveVolume = force && profile.speechVolume === 0 ? 1 : profile.speechVolume;
    if (force && profile.speechVolume === 0) {
      onUpdateProfile({ speechVolume: 1 });
    }

    setSpeechNotice(null);
    setIsSpeechPaused(false);
    setClassroomState('speaking');
    voiceController.speakTeacher(
      text,
      {
        lang,
        rate: profile.speechRate,
        volume: effectiveVolume,
        voiceName: profile.preferredVoiceName || undefined,
      },
      {
        onStart: () => setClassroomState('speaking'),
        onPause: () => {
          setIsSpeechPaused(true);
          setClassroomState('paused');
        },
        onResume: () => {
          setIsSpeechPaused(false);
          setClassroomState('speaking');
        },
        onError: (msg) => {
          setSpeechNotice(msg);
        },
        onEnd: () => {
          setIsSpeechPaused(false);
          setClassroomState((cur) =>
            cur === 'listening' || cur === 'processing'
              ? cur
              : hasQuestion
                ? 'waiting_answer'
                : 'writing',
          );
        },
      },
    );
  };

  const handleToggleAutoSpeak = () => {
    const next = !profile.autoSpeak;
    onUpdateProfile({ autoSpeak: next });
    setSpeechNotice(null);
    if (!next) {
      voiceController.synthesis.stop();
      setIsSpeechPaused(false);
      setClassroomState((cur) => (cur === 'speaking' ? (pendingQuestion ? 'waiting_answer' : 'idle') : cur));
    }
  };

  const applyTeacherTurn = (
    targetLesson: LessonRecord,
    turn: Awaited<ReturnType<TeachingEngine['startLesson']>>,
    studentMessageForEval?: string,
  ) => {
    const newActions = createBoardActions(turn.actions, turn.sectionTitle || turn.lessonTitle);
    const prevCount = targetLesson.boardActions.length;
    const updatedBoard = [...targetLesson.boardActions, ...newActions];
    const updatedTranscript = [...targetLesson.transcript];

    if (studentMessageForEval) {
      updatedTranscript.push({
        id: `tr-s-${Date.now()}`,
        role: 'student',
        text: studentMessageForEval,
        timestamp: Date.now() - 1,
        tag: pendingQuestion ? 'answer' : 'question',
      });
    }

    updatedTranscript.push({
      id: `tr-t-${Date.now()}`,
      role: 'teacher',
      text: turn.questionForStudent
        ? `${turn.spokenText} ${turn.questionForStudent}`
        : turn.spokenText,
      timestamp: Date.now(),
      tag: turn.providerUsed === 'gemini-thinking' ? 'deep-reasoning' : undefined,
    });

    const misconceptions = [...targetLesson.misconceptions];
    let correctAnswers = targetLesson.correctAnswers;
    let incorrectAnswers = targetLesson.incorrectAnswers;
    let questionsAsked = targetLesson.questionsAsked;

    if (turn.questionForStudent) questionsAsked += 1;
    if (turn.evaluation) {
      setLastEval({ correct: turn.evaluation.correct, feedback: turn.evaluation.feedback });
      if (turn.evaluation.correct) {
        correctAnswers += 1;
      } else {
        incorrectAnswers += 1;
        if (turn.evaluation.misconceptionDetected) {
          misconceptions.push(turn.evaluation.misconceptionDetected);
        }
      }
    }

    const completedSections =
      turn.sectionTitle && !targetLesson.completedSections.includes(turn.sectionTitle)
        ? [...targetLesson.completedSections, turn.sectionTitle]
        : targetLesson.completedSections;

    const isTopicComplete = Boolean(turn.topicComplete) || (typeof turn.completionPercent === 'number' && turn.completionPercent >= 100);
    const nextProgress = isTopicComplete
      ? 100
      : Math.min(
          99,
          Math.max(
            targetLesson.progressPercent,
            turn.completionPercent ?? completedSections.length * 20,
          ),
        );

    const updatedLesson: LessonRecord = {
      ...targetLesson,
      title: turn.lessonTitle || targetLesson.title,
      updatedAt: Date.now(),
      completed: isTopicComplete,
      progressPercent: nextProgress,
      boardActions: updatedBoard,
      transcript: updatedTranscript,
      questionsAsked,
      correctAnswers,
      incorrectAnswers,
      misconceptions,
      completedSections,
    };

    setSpokenText(turn.spokenText);
    const activeQ = autoLoopActiveRef.current && !isTopicComplete ? undefined : turn.questionForStudent;
    setPendingQuestion(activeQ);
    setPendingQuestionOptions(activeQ ? turn.questionOptions ?? [] : []);
    setPendingQuestionCorrect(activeQ ? turn.questionCorrectOption : undefined);
    setSelectedMcqOption(null);
    setNextSectionHint(isTopicComplete ? undefined : turn.nextSectionHint);
    if (isTopicComplete) {
      stopAutoLoop('Topic complete — all sections covered. You can now generate Study Notes or take an Exam.');
    }
    setProviderLabel(
      turn.providerUsed === 'gemini-thinking'
        ? 'Deep Reasoning'
        : turn.providerUsed === 'kilo-backup'
          ? 'Kilo AI (backup)'
          : turn.providerUsed === 'ovh-backup'
            ? 'OVH AI (backup)'
            : turn.providerUsed === 'backup-pool'
              ? 'Backup AI pool'
              : turn.providerUsed === 'pollinations-fallback'
                ? 'Pollinations (fallback)'
                : turn.providerUsed === 'starter-lesson'
                  ? 'Ready Starter Lesson'
                  : 'Pollinations',
    );
    setVisibleCount(prevCount); // Trigger progressive reveal for newly appended actions
    setIsQueuePaused(false);
    onSaveLesson(updatedLesson);
    speakExplanation(
      turn.questionForStudent && !(autoLoopActiveRef.current && !isTopicComplete)
        ? `${turn.spokenText} ${turn.questionForStudent}`
        : turn.spokenText,
      targetLesson.language,
      { force: false, hasQuestion: Boolean(turn.questionForStudent) && !autoLoopActiveRef.current },
    );
  };

  const handleRunLiveOpening = async (targetLesson: LessonRecord) => {
    setErrorMsg(null);
    setClassroomState('preparing');
    abortRef.current?.abort();
    abortRef.current = new AbortController();

    try {
      const turn = await engineRef.current.startLesson({
        subjectId: targetLesson.subjectId,
        topic: targetLesson.topic,
        mode: targetLesson.mode,
        language: targetLesson.language,
        studentName: profile.name,
        academicLevel: profile.academicLevel,
        misconceptions: targetLesson.misconceptions,
        signal: abortRef.current.signal,
      });
      applyTeacherTurn(targetLesson, turn);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setClassroomState('idle');
        return;
      }
      const message = err instanceof Error ? err.message : 'Unable to reach AI teaching endpoint.';
      setErrorMsg(message);
      setClassroomState('idle');
    }
  };

  const handleStudentSend = async (
    text: string,
    interactionType: 'question' | 'answer' | 'interruption' | 'continue' | 'auto_continue' | 'simplify' | 'example' | 'quiz',
  ) => {
    if (!lesson) return;
    const clean = text.trim();
    if (!clean && (interactionType === 'question' || interactionType === 'answer' || interactionType === 'interruption')) {
      return;
    }

    // Any manual student interruption cleanly pauses the continuous loop
    if (interactionType !== 'auto_continue') {
      stopAutoLoop();
    } else {
      setAutoLoopCount((c) => c + 1);
    }

    voiceController.stopAll();
    setErrorMsg(null);
    setLastEval(null);
    setClassroomState('processing');
    abortRef.current?.abort();
    abortRef.current = new AbortController();

    try {
      const turn = await engineRef.current.respondToStudent({
        subjectId: lesson.subjectId,
        topic: lesson.topic,
        mode: lesson.mode,
        language: lesson.language,
        studentName: profile.name,
        academicLevel: profile.academicLevel,
        misconceptions: lesson.misconceptions,
        completedSections: lesson.completedSections,
        nextSectionHint,
        studentMessage: clean || interactionType,
        interactionType,
        useDeepReasoning,
        signal: abortRef.current.signal,
      });
      setStudentInput('');
      setInterimSpeech('');
      applyTeacherTurn(lesson, turn, clean || undefined);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setClassroomState('idle');
        return;
      }
      if (interactionType === 'auto_continue') {
        stopAutoLoop('Auto-teach loop paused due to a connection issue. Click Teach Full Topic to resume.');
      }
      setErrorMsg(err instanceof Error ? err.message : 'Could not get teacher response.');
      setClassroomState('idle');
    }
  };

  const handleToggleFullTopicLoop = () => {
    if (!lesson) return;
    if (autoLoopActive) {
      stopAutoLoop('Full-topic loop paused. Resume anytime.');
      return;
    }
    setLoopNotice(null);
    setErrorMsg(null);
    setAutoLoopCount(0);
    autoLoopActiveRef.current = true;
    setAutoLoopActive(true);
    setIsQueuePaused(false);
    // If topic was already marked complete, reopen it for deeper continuation
    if (lesson.completed) {
      onSaveLesson({ ...lesson, completed: false, updatedAt: Date.now() });
    }
    if (lesson.boardActions.length === 0) {
      void handleRunLiveOpening(lesson);
    } else if (classroomState !== 'speaking' && classroomState !== 'processing' && classroomState !== 'preparing') {
      void handleStudentSend('', 'auto_continue');
    }
  };

  const handleInterruptWithMic = () => {
    if (!lesson) return;
    stopAutoLoop('Loop paused while listening to your question.');
    if (voiceController.recognition.isListening()) {
      voiceController.recognition.stop();
      setClassroomState('idle');
      return;
    }

    setErrorMsg(null);
    setInterimSpeech('');
    setClassroomState('listening');

    voiceController.interruptAndListen(lesson.language, {
      onInterim: (t) => setInterimSpeech(t),
      onFinal: (finalText) => {
        setInterimSpeech('');
        setStudentInput(finalText);
        const type = pendingQuestion ? 'answer' : 'interruption';
        void handleStudentSend(finalText, type);
      },
      onError: (msg) => {
        setErrorMsg(msg);
        setClassroomState('idle');
      },
      onEnd: () => {
        setClassroomState((cur) => (cur === 'listening' ? 'idle' : cur));
      },
    });
  };

  const handleLoadInstantDemo = (preset: 'newton' | 'beta') => {
    const isNewton = preset === 'newton';
    const turn = isNewton ? buildInstantNewtonStarterLesson() : buildInstantBetaBlockerStarterLesson();
    const subjectId: AcademicSubjectId = isNewton ? 'physics' : 'pharmacology';
    const newLesson: LessonRecord = {
      id: `lesson-${Date.now()}`,
      subjectId,
      topic: isNewton ? "Newton's laws of motion" : 'Mechanism of action of beta blockers',
      title: turn.lessonTitle || (isNewton ? "Newton's Laws of Motion" : 'Beta Blockers'),
      mode: isNewton ? profile.preferredMode : 'clinical',
      language: profile.preferredLanguage,
      startedAt: Date.now(),
      updatedAt: Date.now(),
      completed: false,
      progressPercent: 25,
      boardActions: [],
      transcript: [],
      questionsAsked: 0,
      correctAnswers: 0,
      incorrectAnswers: 0,
      misconceptions: [],
      difficultConcepts: [],
      completedSections: [],
    };
    onSaveLesson(newLesson);
    setTimeout(() => {
      applyTeacherTurn(newLesson, turn);
    }, 40);
  };

  const handleClearBoard = () => {
    if (!lesson) return;
    const clearAction = createBoardActions([{ type: 'CLEAR_BOARD', content: 'Board cleared' }], 'Cleared Board');
    const updated: LessonRecord = {
      ...lesson,
      updatedAt: Date.now(),
      boardActions: [...lesson.boardActions, ...clearAction],
    };
    onSaveLesson(updated);
    setVisibleCount(updated.boardActions.length);
  };

  const handleInsertHtmlDiagram = (html: string, label: string) => {
    if (!lesson) return;
    const newAction = createBoardActions(
      [{ type: 'RENDER_HTML_DIAGRAM', html, label }],
      'Custom Diagrams',
    );
    const updated: LessonRecord = {
      ...lesson,
      updatedAt: Date.now(),
      boardActions: [...lesson.boardActions, ...newAction],
    };
    onSaveLesson(updated);
    setVisibleCount(updated.boardActions.length);
  };

  const handleUpdateActionHtml = (actionId: string, nextHtml: string) => {
    if (!lesson) return;
    const updated: LessonRecord = {
      ...lesson,
      updatedAt: Date.now(),
      boardActions: lesson.boardActions.map((a) =>
        a.id === actionId ? { ...a, html: nextHtml } : a,
      ),
    };
    onSaveLesson(updated);
  };

  const handleRequestFixDiagram = (currentHtml: string, label?: string) => {
    const prompt = `Please fix any scientific errors, geometry issues, arrows, or overlapping labels in the diagram "${label || 'Custom Diagram'}" and return a corrected RENDER_HTML_DIAGRAM action with clean dark-chalkboard inline SVG (no scripts, no external URLs). Current markup:\n${currentHtml.slice(0, 2200)}`;
    void handleStudentSend(prompt, 'question');
  };

  const mastery = lesson
    ? computeMasteryStats({
        questionsAsked: lesson.questionsAsked,
        correctAnswers: lesson.correctAnswers,
        incorrectAnswers: lesson.incorrectAnswers,
        completedSections: lesson.completedSections.length,
      })
    : null;

  if (!lesson) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 py-6">
        <div className="rounded-xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-[#131c24]">
          <h1 className="balance-text font-display text-3xl font-semibold text-slate-900 dark:text-slate-100">
            Open a Virtual Classroom
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Choose any academic discipline and topic. Your AI professor speaks aloud, writes equations and diagrams progressively on the digital blackboard, and listens when you interrupt.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!topicDraft.trim()) return;
              onStartNewLesson(subjectDraft, topicDraft.trim(), profile.preferredMode);
            }}
            className="mt-6 grid gap-3 md:grid-cols-[200px_1fr_auto]"
          >
            <select
              aria-label="Select subject"
              value={subjectDraft}
              onChange={(e) => setSubjectDraft(e.target.value as AcademicSubjectId)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={topicDraft}
              onChange={(e) => setTopicDraft(e.target.value)}
              placeholder="What would you like to learn today?"
              aria-label="Lesson topic"
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="rounded-md bg-teal-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap"
            >
              Start Live Lesson
            </button>
          </form>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>Or launch an instant guided chalkboard walkthrough:</span>
            <button
              type="button"
              onClick={() => handleLoadInstantDemo('newton')}
              className="rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Physics · Newton&apos;s Laws
            </button>
            <button
              type="button"
              onClick={() => handleLoadInstantDemo('beta')}
              className="rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              Pharmacology · Beta Blockers
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Compact Classroom Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-[#131c24]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
          <label className="inline-flex items-center gap-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">Mode</span>
            <select
              aria-label="Teaching mode"
              value={lesson.mode}
              onChange={(e) => {
                const mode = e.target.value as TeachingModeId;
                onSaveLesson({ ...lesson, mode, updatedAt: Date.now() });
                onUpdateProfile({ preferredMode: mode });
              }}
              className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {TEACHING_MODES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center gap-1.5">
            <span className="font-medium text-slate-700 dark:text-slate-300">Language</span>
            <select
              aria-label="Lesson language"
              value={normalizeLanguageCode(lesson.language)}
              onChange={(e) => {
                const language = normalizeLanguageCode(e.target.value as LanguageCode);
                onSaveLesson({ ...lesson, language, updatedAt: Date.now() });
                onUpdateProfile({ preferredLanguage: language });
              }}
              className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {LANGUAGE_OPTIONS.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => onUpdateProfile({ imagesEnabled: !profile.imagesEnabled })}
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
              profile.imagesEnabled
                ? 'border-teal-600/40 bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:text-teal-200'
                : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            AI Images {profile.imagesEnabled ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={handleToggleAutoSpeak}
            aria-pressed={profile.autoSpeak}
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
              profile.autoSpeak && profile.speechVolume > 0
                ? 'border-teal-600/40 bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:text-teal-200'
                : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
            }`}
            title="Turn automatic AI speaker output on or off"
          >
            {profile.autoSpeak && profile.speechVolume > 0 ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            Speaker {profile.autoSpeak && profile.speechVolume > 0 ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={() => setUseDeepReasoning((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
              useDeepReasoning
                ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-200'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
            }`}
            title="Optional high-thinking mode (requires GEMINI_API_KEY in Settings > Secrets). Pollinations remains default."
          >
            <Sparkles className="h-3.5 w-3.5" />
            Deep Reasoning {useDeepReasoning ? 'On' : 'Off'}
          </button>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          {mastery && (
            <span className="tabular-nums">
              Understanding: <strong className="text-slate-800 dark:text-slate-200">{mastery.statusLabel}</strong>
            </span>
          )}
          {providerLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span>{providerLabel}</span>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowTranscript((v) => !v)}
            className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-400 whitespace-nowrap"
          >
            {showTranscript ? 'Hide Transcript' : 'Transcript'}
          </button>
        </div>
      </div>

      {/* Main 3-Area Classroom Grid: Professor Rail | Dominant Digital Blackboard */}
      <div className="grid gap-4 lg:grid-cols-[310px_1fr] lg:items-stretch">
        <div className="flex flex-col gap-3">
          <ProfessorStage
            professorName={subject.professorName}
            subjectName={subject.name}
            classroomState={classroomState}
            spokenText={spokenText}
            pendingQuestion={pendingQuestion}
            speechSupported={speechSupported}
            autoSpeak={profile.autoSpeak}
            isSpeechPaused={isSpeechPaused}
            speechRate={profile.speechRate}
            speechVolume={profile.speechVolume}
            speechNotice={speechNotice}
            voices={sortedVoices}
            selectedVoiceName={profile.preferredVoiceName ?? ''}
            onAutoSpeakToggle={handleToggleAutoSpeak}
            onSpeechRateChange={(rate) => onUpdateProfile({ speechRate: rate })}
            onSpeechVolumeChange={(volume) => onUpdateProfile({ speechVolume: volume })}
            onVoiceChange={(name) => onUpdateProfile({ preferredVoiceName: name })}
            onReplaySpeech={() =>
              speakExplanation(
                pendingQuestion ? `${spokenText} ${pendingQuestion}` : spokenText,
                lesson.language,
                { force: true },
              )
            }
            onTestSpeaker={() =>
              speakExplanation(
                `Hello, I am ${subject.professorName}. Your classroom speaker is working clearly.`,
                lesson.language,
                { force: true },
              )
            }
            onTogglePauseSpeech={() => {
              if (isSpeechPaused) voiceController.synthesis.resume();
              else voiceController.synthesis.pause();
            }}
            onStopSpeech={() => {
              voiceController.synthesis.stop();
              setIsSpeechPaused(false);
              setClassroomState('idle');
            }}
          />

          {/* Compact Lesson Controls */}
          <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#131c24]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-500 dark:text-slate-400">Lesson Controls</span>
              <span className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                {lesson.completed ? '100% done' : `${lesson.progressPercent}% covered`}
              </span>
            </div>

            {/* Topic coverage progress bar */}
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={`h-full transition-all duration-500 ${
                  lesson.completed ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-teal-600 dark:bg-teal-400'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, lesson.completed ? 100 : lesson.progressPercent))}%` }}
              />
            </div>

            {nextSectionHint && !lesson.completed && (
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400" title={nextSectionHint}>
                Next: <span className="text-slate-700 dark:text-slate-300">{nextSectionHint}</span>
              </p>
            )}

            {lesson.boardActions.length === 0 ? (
              <button
                type="button"
                disabled={classroomState === 'preparing'}
                onClick={() => void handleRunLiveOpening(lesson)}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-teal-700 px-3 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                {classroomState === 'preparing' ? 'Preparing lecture…' : 'Begin AI Lecture'}
              </button>
            ) : (
              <button
                type="button"
                disabled={classroomState === 'processing'}
                onClick={() => void handleStudentSend('', 'continue')}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-teal-700 px-3 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                Continue Next Section
              </button>
            )}

            {/* Full-Topic Auto-Teach Loop toggle */}
            <button
              type="button"
              onClick={handleToggleFullTopicLoop}
              aria-pressed={autoLoopActive}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                autoLoopActive
                  ? 'border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200'
                  : 'border-teal-600/40 bg-teal-50/70 text-teal-800 hover:bg-teal-50 dark:border-teal-700/60 dark:bg-teal-950/30 dark:text-teal-200'
              }`}
              title="Automatically continue section by section until the entire topic is completed"
            >
              {autoLoopActive ? (
                <>
                  <PauseCircle className="h-3.5 w-3.5" />
                  Pause Loop · Sec {Math.max(1, autoLoopCount)}
                </>
              ) : (
                <>
                  <Repeat className="h-3.5 w-3.5" />
                  {lesson.completed ? 'Restart Full-Topic Loop' : 'Teach Full Topic (Loop)'}
                </>
              )}
            </button>

            {loopNotice && (
              <p
                role="status"
                className={`rounded-md border px-2.5 py-1.5 text-[11px] leading-snug ${
                  lesson.completed
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-200'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300'
                }`}
              >
                {loopNotice}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={classroomState === 'processing'}
                onClick={() => void handleStudentSend('', 'simplify')}
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 whitespace-nowrap"
              >
                <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                Simpler
              </button>
              <button
                type="button"
                disabled={classroomState === 'processing'}
                onClick={() => void handleStudentSend('', 'example')}
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 whitespace-nowrap"
              >
                <Lightbulb className="h-3.5 w-3.5 shrink-0" />
                Example
              </button>
            </div>

            <button
              type="button"
              disabled={classroomState === 'processing'}
              onClick={() => void handleStudentSend('Ask me one MCQ check-in question on this lesson.', 'quiz')}
              className="inline-flex items-center justify-center gap-1.5 rounded-md border border-sky-200 bg-sky-50/70 px-3 py-2 text-xs font-medium text-sky-900 hover:bg-sky-100 disabled:opacity-50 dark:border-sky-900/60 dark:bg-sky-950/35 dark:text-sky-200 whitespace-nowrap"
              title="Have the professor ask a quick MCQ question to check understanding"
            >
              <ListChecks className="h-3.5 w-3.5 shrink-0" />
              Quiz Me (MCQ)
            </button>

            <div className="flex items-center gap-2 border-t border-slate-200 pt-2.5 dark:border-slate-800">
              <button
                type="button"
                disabled={classroomState === 'processing'}
                onClick={() =>
                  void handleStudentSend('I understood that concept clearly. Please move deeper.', 'answer')
                }
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/50 dark:bg-emerald-950/35 dark:text-emerald-200"
              >
                <ThumbsUp className="h-3.5 w-3.5" />
                Got It
              </button>
              <button
                type="button"
                disabled={classroomState === 'processing'}
                onClick={() =>
                  void handleStudentSend('Please repeat that explanation with a different analogy.', 'simplify')
                }
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-900/50 dark:bg-amber-950/35 dark:text-amber-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Still Unclear
              </button>
            </div>

            {lesson.transcript.length > 0 && (
              <button
                type="button"
                onClick={() => onOpenNotesForLesson(lesson)}
                className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Generate Study Notes
              </button>
            )}
          </div>
        </div>

        {/* Dominant Digital Blackboard */}
        <div className="flex min-h-[520px] flex-col gap-3">
          <DigitalBlackboard
            lessonTitle={lesson.title}
            subjectName={subject.name}
            language={lesson.language}
            actions={lesson.boardActions}
            visibleCount={visibleCount}
            isWriting={classroomState === 'writing' || visibleCount < lesson.boardActions.length}
            isQueuePaused={isQueuePaused}
            imagesEnabled={profile.imagesEnabled}
            onToggleQueuePause={() => setIsQueuePaused((p) => !p)}
            onRevealAll={() => setVisibleCount(lesson.boardActions.length)}
            onClearBoard={handleClearBoard}
            onGenerateNotes={() => onOpenNotesForLesson(lesson)}
            onInsertHtmlDiagram={handleInsertHtmlDiagram}
            onUpdateActionHtml={handleUpdateActionHtml}
            onRequestFixDiagram={handleRequestFixDiagram}
            isTeacherThinking={classroomState === 'processing' || classroomState === 'preparing'}
            thinkingLabel={
              classroomState === 'preparing'
                ? 'Teacher is preparing your lesson…'
                : 'Teacher is thinking…'
            }
            onCancelThinking={() => abortRef.current?.abort()}
            pendingQuestion={pendingQuestion}
            pendingQuestionOptions={pendingQuestionOptions}
            pendingQuestionCorrect={pendingQuestionCorrect}
            selectedMcqOption={selectedMcqOption}
            onSelectMcqOption={(option, letter) => {
              setSelectedMcqOption(option);
              void handleStudentSend(`My MCQ choice is (${letter}) ${option}`, 'answer');
            }}
            lastEval={lastEval}
          />

          {/* Feedback / Error Banners */}
          {lastEval && (
            <div
              className={`flex items-start gap-2.5 rounded-lg border px-4 py-2.5 text-xs ${
                lastEval.correct
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-200'
                  : 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200'
              }`}
            >
              {lastEval.correct ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              )}
              <span>
                <strong>{lastEval.correct ? 'Great reasoning: ' : 'Let us refine that: '}</strong>
                {lastEval.feedback}
              </span>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/35 dark:text-rose-200"
            >
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="font-medium underline"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Teacher's Interactive Check-In Question (optional MCQ or free text/voice reply) */}
          {pendingQuestion && (
            <div
              data-testid="teacher-mcq-card"
              className="rounded-xl border border-teal-200 bg-teal-50/60 px-4 py-3 text-slate-900 dark:border-teal-900/60 dark:bg-teal-950/25 dark:text-slate-100"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <ListChecks className="mt-0.5 h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-800 dark:text-teal-300">
                      Professor Check-In Question
                    </p>
                    <p className="mt-0.5 text-sm font-medium leading-snug">{pendingQuestion}</p>
                  </div>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {pendingQuestionOptions.length >= 2
                    ? 'Pick an option or reply below'
                    : 'Reply by voice or text below'}
                </span>
              </div>

              {pendingQuestionOptions.length >= 2 && (
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {pendingQuestionOptions.map((option, idx) => {
                    const letter = String.fromCharCode(65 + idx);
                    const isPicked = selectedMcqOption === option;
                    const matchesCorrect =
                      Boolean(pendingQuestionCorrect) &&
                      option.trim().toLowerCase() === pendingQuestionCorrect!.trim().toLowerCase();
                    const stateClasses = isPicked
                      ? matchesCorrect
                        ? 'border-emerald-500 bg-emerald-100 text-emerald-950 dark:border-emerald-500 dark:bg-emerald-950/60 dark:text-emerald-100'
                        : 'border-amber-500 bg-amber-100 text-amber-950 dark:border-amber-500 dark:bg-amber-950/60 dark:text-amber-100'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-teal-500 hover:bg-teal-50 dark:border-slate-700 dark:bg-[#131c24] dark:text-slate-200 dark:hover:border-teal-500';
                    return (
                      <button
                        key={`${letter}-${option}`}
                        type="button"
                        disabled={classroomState === 'processing' || classroomState === 'preparing'}
                        onClick={() => {
                          setSelectedMcqOption(option);
                          void handleStudentSend(
                            `My MCQ choice is (${letter}) ${option}`,
                            'answer',
                          );
                        }}
                        className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-left text-xs leading-snug transition-colors disabled:opacity-65 ${stateClasses}`}
                      >
                        <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-current/25 font-mono text-[10px] font-semibold">
                          {letter}
                        </span>
                        <span className="flex-1">{option}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Student Voice & Interruption Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleStudentSend(studentInput, pendingQuestion ? 'answer' : 'question');
            }}
            className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-[#131c24]"
          >
            <button
              type="button"
              onClick={handleInterruptWithMic}
              className={`inline-flex h-10 items-center gap-2 rounded-md px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                classroomState === 'listening'
                  ? 'bg-sky-600 text-white'
                  : 'border border-slate-300 bg-slate-50 text-slate-800 hover:border-teal-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
              }`}
              title="Interrupt professor and speak"
            >
              {classroomState === 'listening' ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {classroomState === 'listening' ? 'Stop Listening' : 'Speak / Interrupt'}
            </button>

            <button
              type="button"
              onClick={() => {
                stopAutoLoop('Loop paused — ask your question when ready.');
                voiceController.synthesis.stop();
                setClassroomState('paused');
                const input = document.getElementById('student-question-input');
                input?.focus();
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap shrink-0"
              title="Raise hand to pause and ask"
            >
              <Hand className="h-3.5 w-3.5" />
              Raise Hand
            </button>

            <input
              id="student-question-input"
              type="text"
              value={interimSpeech || studentInput}
              onChange={(e) => setStudentInput(e.target.value)}
              placeholder={
                pendingQuestion
                  ? 'Answer the professor’s question by voice or text…'
                  : 'Ask a question or interrupt in English or বাংলা…'
              }
              aria-label="Student response or question"
              className="h-10 min-w-[200px] flex-1 rounded-md border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />

            {classroomState === 'processing' || classroomState === 'preparing' ? (
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="inline-flex h-10 items-center gap-1.5 rounded-md border border-rose-300 bg-rose-50 px-3.5 text-xs font-medium text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-200 whitespace-nowrap shrink-0"
              >
                <Square className="h-3.5 w-3.5" />
                Cancel
              </button>
            ) : (
              <button
                type="submit"
                disabled={!studentInput.trim()}
                className="inline-flex h-10 items-center gap-1.5 rounded-md bg-teal-700 px-4 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Send className="h-3.5 w-3.5" />
                {pendingQuestion ? 'Answer' : 'Ask'}
              </button>
            )}
          </form>

          {showTranscript && (
            <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#131c24]">
              <h4 className="mb-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
                Lesson Discussion History
              </h4>
              <div className="space-y-3 text-xs">
                {lesson.transcript.length === 0 ? (
                  <p className="text-slate-500">No spoken entries yet.</p>
                ) : (
                  lesson.transcript.map((entry) => (
                    <div key={entry.id} className="border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800">
                      <div className="mb-0.5 flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {entry.role === 'teacher' ? subject.professorName : profile.name}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{new Date(entry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                          {entry.tag && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{entry.tag}</span>
                            </>
                          )}
                        </div>
                        {entry.role === 'teacher' && speechSupported && (
                          <button
                            type="button"
                            onClick={() => speakExplanation(entry.text, lesson.language, { force: true })}
                            aria-label="Play explanation aloud"
                            title="Play aloud"
                            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/40"
                          >
                            <Volume2 className="h-3 w-3" />
                            Listen
                          </button>
                        )}
                      </div>
                      <p className="leading-relaxed text-slate-700 dark:text-slate-300">{entry.text}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
