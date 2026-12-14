import test from 'node:test';
import assert from 'node:assert/strict';
import { extractImageTag, parseTeacherResponse, sanitizeText, normalizeDiagramType } from './ResponseParser';
import { buildImageSources } from './ImageGenerator';
import { extractTextFromUnknownPayload } from './AIClient';
import { computeMasteryStats } from './ContextManager';
import { evaluateExamAttempt, gradeObjectiveOrShortAnswer } from '../assessment/ExamEngine';
import { buildMarkdownFromNote, safeFileSlug } from '../notes/MarkdownExporter';
import { prepareTextForSpeech, splitTextIntoSpeechChunks } from '../voice/SpeechSynthesis';
import { SUBJECTS, type ExamQuestion, type StudyNoteDocument } from '../types/edusage';
import { MAX_AUTO_SECTIONS, evaluateLoopContinuation } from './TeachingEngine';

test('extractImageTag extracts English image prompt and cleans message', () => {
  const { cleanText, imagePrompt } = extractImageTag(
    'Here is how the heart works.\n[IMAGE: cross section of human heart chambers, textbook style]',
  );
  assert.equal(cleanText, 'Here is how the heart works.');
  assert.equal(imagePrompt, 'cross section of human heart chambers, textbook style');
});

test('parseTeacherResponse validates structured JSON board commands strictly', () => {
  const payload = JSON.stringify({
    lesson_title: "Newton's Second Law",
    spoken_text: 'Force equals mass times acceleration.',
    question_for_student: 'What happens if mass doubles for the same force?',
    actions: [
      { type: 'WRITE_HEADING', content: "Newton's Second Law" },
      { type: 'WRITE_EQUATION', content: 'F = ma', accent: 'gold' },
      { type: 'DRAW_DIAGRAM', diagram_type: 'force_vector', label: 'Vectors' },
    ],
  });

  const parsed = parseTeacherResponse('```json\n' + payload + '\n```', 'pollinations-primary');
  assert.equal(parsed.lessonTitle, "Newton's Second Law");
  assert.equal(parsed.actions.length, 3);
  assert.equal(parsed.actions[2].diagramType, 'force_vector');
  assert.equal(parsed.providerUsed, 'pollinations-primary');
});

test('sanitizeText strips unsafe script/iframe tags while preserving math comparisons', () => {
  assert.equal(sanitizeText('x < 5 and y > 2 <script>alert(1)</script>'), 'x < 5 and y > 2 alert(1)');
});

test('normalizeDiagramType maps domain terms safely', () => {
  assert.equal(normalizeDiagramType('beta_receptor_pathway'), 'receptor_pathway');
  assert.equal(normalizeDiagramType('unknown_diagram'), 'concept_map');
});

test('buildImageSources returns exact Pollinations primary and fallback endpoints from shotin.html', () => {
  const [primary, fallback] = buildImageSources('plant cell cross section', { seed: 42 });
  assert.ok(primary.startsWith('https://image.pollinations.ai/prompt/plant%20cell%20cross%20section?'));
  assert.ok(primary.includes('seed=42'));
  assert.ok(fallback.startsWith('https://gen.pollinations.ai/image/plant%20cell%20cross%20section?'));
  assert.ok(fallback.includes('nologo=true'));
});

test('extractTextFromUnknownPayload handles OpenAI JSON and raw text fallback', () => {
  assert.equal(
    extractTextFromUnknownPayload({ choices: [{ message: { content: 'Hello professor' } }] }),
    'Hello professor',
  );
  assert.equal(extractTextFromUnknownPayload('Plain fallback text'), 'Plain fallback text');
  assert.equal(
    extractTextFromUnknownPayload(JSON.stringify({ choices: [{ message: { content: 'Nested JSON' } }] })),
    'Nested JSON',
  );
});

test('computeMasteryStats handles empty and scored states accurately', () => {
  assert.equal(computeMasteryStats({ questionsAsked: 0, correctAnswers: 0, incorrectAnswers: 0, completedSections: 0 }).accuracyPercent, 0);
  const res = computeMasteryStats({ questionsAsked: 4, correctAnswers: 3, incorrectAnswers: 1, completedSections: 2 });
  assert.equal(res.accuracyPercent, 75);
  assert.equal(res.statusLabel, 'Progressing well');
});

test('ExamEngine grades objective and short answers honestly without false positives', () => {
  const mcq: ExamQuestion = {
    id: 'q1',
    kind: 'mcq',
    topicTag: 'Force',
    prompt: 'SI unit of force?',
    options: ['Newton', 'Joule', 'Watt', 'Pascal'],
    correctAnswer: 'Newton',
    explanation: '1 N = 1 kg·m/s².',
    marks: 2,
  };
  assert.equal(gradeObjectiveOrShortAnswer(mcq, 'Newton').isCorrect, true);
  assert.equal(gradeObjectiveOrShortAnswer(mcq, 'Joule').isCorrect, false);

  const attempt = evaluateExamAttempt({
    subjectId: 'physics',
    topic: "Newton's Laws",
    questions: [mcq],
    answers: { q1: 'Joule' },
  });
  assert.equal(attempt.score, 0);
  assert.deepEqual(attempt.weakTopics, ['Force']);
});

test('MarkdownExporter preserves Bengali Unicode titles and builds valid TOC', () => {
  const note: StudyNoteDocument = {
    id: 'n1',
    subjectId: 'physics',
    topic: 'নিউটনের গতিসূত্র',
    title: 'নিউটনের গতিসূত্র নোট',
    style: 'quick_revision',
    language: 'bn-BD',
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    coverSubtitle: 'পদার্থবিজ্ঞান',
    learningObjectives: ['জড়তা বুঝতে পারা'],
    sections: [{ id: 's1', heading: 'প্রথম সূত্র', body: 'বাহ্যিক বল না থাকলে বেগ স্থির থাকে।', equations: ['F = ma'] }],
  };
  const md = buildMarkdownFromNote(note);
  assert.ok(md.includes('# নিউটনের গতিসূত্র নোট'));
  assert.ok(md.includes('F = ma'));
  assert.ok(safeFileSlug('নিউটনের গতিসূত্র নোট').includes('নিউটনের'));
});

test('prepareTextForSpeech converts LaTeX, Markdown, and science symbols cleanly', () => {
  const raw = '**Force**: $\\vec{F} = \\frac{dp}{dt}$ and β₁ → lower HR, Δp ≈ 5 °C, e.g. 2 × 3';
  const spoken = prepareTextForSpeech(raw);
  assert.ok(spoken.includes('Force'));
  assert.ok(spoken.includes('dp over dt'));
  assert.ok(spoken.includes('beta 1'));
  assert.ok(spoken.includes('leads to'));
  assert.ok(spoken.includes('approximately'));
  assert.ok(spoken.includes('degrees Celsius'));
  assert.ok(spoken.includes('times'));
  assert.ok(!spoken.includes('**') && !spoken.includes('$') && !spoken.includes('\\frac'));
});

test('splitTextIntoSpeechChunks splits long English and Bengali lectures under maxLen', () => {
  const longText = [
    'First we define inertia as the tendency of a body to resist changes in velocity.',
    'Second, acceleration equals net force divided by mass for any constant-mass body.',
    'Third, every action has an equal and opposite reaction acting on a different object.',
  ].join(' ');
  const chunks = splitTextIntoSpeechChunks(longText, 100);
  assert.ok(chunks.length >= 3);
  for (const chunk of chunks) {
    assert.ok(chunk.length <= 100, `Chunk exceeded maxLen: ${chunk.length}`);
  }

  const bengali = 'প্রথম সূত্র অনুযায়ী বাহ্যিক বল না থাকলে বস্তু স্থির থাকে। দ্বিতীয় সূত্র বল ও ত্বরণের সম্পর্ক দেখায়। তৃতীয় সূত্র ক্রিয়া ও প্রতিক্রিয়া বর্ণনা করে।';
  const bnChunks = splitTextIntoSpeechChunks(bengali, 80);
  assert.ok(bnChunks.length >= 2);
  assert.ok(bnChunks.every((c) => c.length <= 80 && c.length > 0));
});

test('SUBJECTS excludes removed Indian teacher names', () => {
  const banned = ['Arjun Mehta', 'Maya Sen', 'Vikram Rao', 'Ananya Roy'];
  for (const subject of SUBJECTS) {
    for (const name of banned) {
      assert.ok(!subject.professorName.includes(name), `Found banned name ${name} in ${subject.id}`);
    }
  }
});

test('parseTeacherResponse extracts topic completion status and next section hint', () => {
  const raw = JSON.stringify({
    lesson_title: 'Thermodynamics',
    section_title: 'First Law',
    spoken_text: 'Energy is conserved in isolated systems.',
    topic_complete: false,
    completion_percent: 42.4,
    next_section_hint: 'Enthalpy and Calorimetry',
    actions: [{ type: 'WRITE_HEADING', content: 'First Law of Thermodynamics' }],
  });
  const parsed = parseTeacherResponse(raw, 'pollinations-primary');
  assert.equal(parsed.topicComplete, false);
  assert.equal(parsed.completionPercent, 42);
  assert.equal(parsed.nextSectionHint, 'Enthalpy and Calorimetry');

  const proseFallback = parseTeacherResponse('Plain non-JSON lecture text.', 'pollinations-fallback', 'Waves');
  assert.equal(proseFallback.topicComplete, false);
});

test('evaluateLoopContinuation continues until topic complete or safety cap hit', () => {
  const keepGoing = evaluateLoopContinuation({ topicComplete: false, completionPercent: 40, autoSectionsRun: 2, autoSpeakEnabled: true });
  assert.equal(keepGoing.shouldContinue, true);
  assert.equal(keepGoing.delayMs, 1800);

  const mutedWait = evaluateLoopContinuation({ topicComplete: false, completionPercent: 40, autoSectionsRun: 2, autoSpeakEnabled: false });
  assert.equal(mutedWait.shouldContinue, true);
  assert.equal(mutedWait.delayMs, 3000);

  const doneByFlag = evaluateLoopContinuation({ topicComplete: true, completionPercent: 95, autoSectionsRun: 4, autoSpeakEnabled: true });
  assert.equal(doneByFlag.shouldContinue, false);
  assert.equal(doneByFlag.reason, 'topic_complete');

  const doneByPercent = evaluateLoopContinuation({ topicComplete: false, completionPercent: 100, autoSectionsRun: 5, autoSpeakEnabled: true });
  assert.equal(doneByPercent.shouldContinue, false);
  assert.equal(doneByPercent.reason, 'topic_complete');

  const capped = evaluateLoopContinuation({ topicComplete: false, completionPercent: 60, autoSectionsRun: MAX_AUTO_SECTIONS, autoSpeakEnabled: true });
  assert.equal(capped.shouldContinue, false);
  assert.equal(capped.reason, 'max_sections_reached');
});
