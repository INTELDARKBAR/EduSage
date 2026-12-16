import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractImageTag,
  isForceDiagramRelevant,
  isNewtonMotionTopic,
  normalizeDiagramType,
  parseTeacherResponse,
  sanitizeText,
  tryExtractJsonObject,
} from './ResponseParser';
import { parseStudyNoteFromRawText, repairRawJsonNoteIfNeeded } from './NoteGenerator';
import { buildImageSources } from './ImageGenerator';
import {
  AI_BACKUP_ENDPOINTS,
  KILO_BACKUP_MODEL,
  KILO_BACKUP_MODELS,
  LLM7_BACKUP_ENDPOINT,
  MLVOCA_BACKUP_ENDPOINT,
  POLLINATIONS_DEFAULT_MODEL,
  KILO_GATEWAY_BACKUP,
  OVH_BACKUP_ENDPOINT,
  OVH_BACKUP_MODEL,
  OVH_BACKUP_MODELS,
  POLLINATIONS_TEXT_FALLBACK,
  POLLINATIONS_TEXT_PRIMARY,
  extractTextFromUnknownPayload,
  requestWithFallbackChain,
} from './AIClient';
import { computeMasteryStats } from './ContextManager';
import { evaluateExamAttempt, gradeObjectiveOrShortAnswer } from '../assessment/ExamEngine';
import { buildMarkdownFromNote, safeFileSlug } from '../notes/MarkdownExporter';
import { prepareTextForSpeech, splitTextIntoSpeechChunks } from '../voice/SpeechSynthesis';
import { SUBJECTS, type ExamQuestion, type StudyNoteDocument } from '../types/edusage';
import { MAX_AUTO_SECTIONS, evaluateLoopContinuation } from './TeachingEngine';
import {
  buildSandboxedDiagramSrcDoc,
  extractHtmlSnippet,
  sanitizeDiagramHtml,
} from './DiagramSanitizer';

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

test('requestWithFallbackChain falls back to Kilo AI Gateway when Pollinations is rate-limited', async () => {
  const calls: Array<{ url: string; model?: string }> = [];
  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? (JSON.parse(String(init.body)) as { model?: string }) : {};
    calls.push({ url, model: body.model });

    if (url === POLLINATIONS_TEXT_PRIMARY || url === POLLINATIONS_TEXT_FALLBACK) {
      return new Response('Rate limited', { status: 429 });
    }
    if (url === KILO_GATEWAY_BACKUP) {
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '{"spoken_text":"Hello from backup"}' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  }) as typeof fetch;

  const result = await requestWithFallbackChain(
    { messages: [{ role: 'user', content: 'Say hello' }], retries: 0, cooldowns: new Map() },
    mockFetch,
  );
  assert.equal(result.provider, 'kilo-backup');
  assert.equal(result.text, '{"spoken_text":"Hello from backup"}');
  assert.deepEqual(calls.map((c) => c.url), [
    POLLINATIONS_TEXT_PRIMARY,
    POLLINATIONS_TEXT_FALLBACK,
    KILO_GATEWAY_BACKUP,
  ]);
  assert.equal(calls[2].model, KILO_BACKUP_MODEL);
});

test('requestWithFallbackChain falls back to Kilo on empty/network failures and aborts immediately on user cancel', async () => {
  const mockEmptyFail = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url === POLLINATIONS_TEXT_PRIMARY) {
      throw new Error('Network timeout');
    }
    if (url === POLLINATIONS_TEXT_FALLBACK) {
      return new Response('   ', { status: 200 });
    }
    return new Response(
      JSON.stringify({ choices: [{ message: { content: 'Recovered via Kilo' } }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }) as typeof fetch;

  const recovered = await requestWithFallbackChain(
    { messages: [{ role: 'user', content: 'Teach inertia' }], retries: 0, cooldowns: new Map() },
    mockEmptyFail,
  );
  assert.equal(recovered.provider, 'kilo-backup');
  assert.equal(recovered.text, 'Recovered via Kilo');

  // Verify user abort does NOT call fallback/backup endpoints
  const ac = new AbortController();
  let callCount = 0;
  const mockAbort = (async () => {
    callCount += 1;
    ac.abort(new DOMException('Cancelled by user', 'AbortError'));
    throw new DOMException('Cancelled by user', 'AbortError');
  }) as typeof fetch;

  await assert.rejects(
    requestWithFallbackChain(
      { messages: [{ role: 'user', content: 'Hi' }], retries: 0, signal: ac.signal, cooldowns: new Map() },
      mockAbort,
    ),
  );
  assert.equal(callCount, 1);
});

test('requestWithFallbackChain falls back to OVH Mistral when Pollinations and Kilo are rate-limited', async () => {
  const calls: Array<{ url: string; model?: string }> = [];
  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? (JSON.parse(String(init.body)) as { model?: string }) : {};
    calls.push({ url, model: body.model });

    if (url !== OVH_BACKUP_ENDPOINT) {
      return new Response('Rate limited', { status: 429 });
    }
    return new Response(
      JSON.stringify({ choices: [{ message: { content: 'Hello from OVH' } }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }) as typeof fetch;

  const result = await requestWithFallbackChain(
    { messages: [{ role: 'user', content: 'Say hello' }], retries: 0, cooldowns: new Map() },
    mockFetch,
  );
  assert.equal(result.provider, 'ovh-backup');
  assert.equal(result.text, 'Hello from OVH');
  assert.deepEqual(calls.map((c) => c.url), [
    POLLINATIONS_TEXT_PRIMARY,
    POLLINATIONS_TEXT_FALLBACK,
    KILO_GATEWAY_BACKUP,
    OVH_BACKUP_ENDPOINT,
  ]);
  assert.equal(calls[3].model, OVH_BACKUP_MODEL);
});

test('sanitizeDiagramHtml strips active code, event handlers, and external URLs while keeping safe SVG and Bengali labels', () => {
  const dirty = `
    <!-- comment -->
    <script>alert('xss')</script>
    <iframe src="https://evil.example"></iframe>
    <svg viewBox="0 0 200 100" onload="alert(1)">
      <foreignObject width="50" height="50"><div>bad</div></foreignObject>
      <style>@import url("https://evil.example/a.css"); text { font-size: 14px; }</style>
      <rect x="10" y="10" width="80" height="40" fill="#1d353e" onclick="hack()" />
      <text x="50" y="34" fill="#f3f6f4">বল F = ma</text>
      <a href="javascript:alert(2)"><text x="10" y="80">link</text></a>
      <image href="https://tracker.example/pixel.png" />
      <image href="data:image/png;base64,iVBORw0KGgo=" />
    </svg>
  `;
  const clean = sanitizeDiagramHtml(dirty);
  assert.ok(!/script|iframe|onload|onclick|javascript:|foreignObject|@import|tracker\.example|evil\.example/i.test(clean));
  assert.ok(clean.includes('<svg viewBox="0 0 200 100"'));
  assert.ok(clean.includes('বল F = ma'));
  assert.ok(clean.includes('data:image/png;base64,'));
});

test('extractHtmlSnippet extracts fenced HTML/SVG blocks and raw inline SVG', () => {
  assert.equal(extractHtmlSnippet('Here is a diagram:\n```html\n<div>box</div>\n```'), '<div>box</div>');
  assert.equal(extractHtmlSnippet('```svg\n<svg><circle r="5"/></svg>\n```'), '<svg><circle r="5"/></svg>');
  assert.equal(extractHtmlSnippet('Intro <svg viewBox="0 0 10 10"><rect /></svg> outro'), '<svg viewBox="0 0 10 10"><rect /></svg>');
  assert.equal(extractHtmlSnippet('Plain text with no markup'), null);
});

test('buildSandboxedDiagramSrcDoc enforces strict offline CSP with zero scripts', () => {
  const doc = buildSandboxedDiagramSrcDoc('<svg><script>alert(1)</script><rect width="10" height="10"/></svg>', 'Heart & Valve');
  assert.ok(doc.includes("default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:;"));
  assert.ok(!/<script/i.test(doc));
  assert.ok(doc.includes('<title>Heart &amp; Valve</title>'));
  assert.ok(doc.includes('<rect width="10" height="10"/>'));
});

test('parseTeacherResponse supports RENDER_HTML_DIAGRAM JSON actions and fenced SVG prose fallback', () => {
  const jsonPayload = JSON.stringify({
    lesson_title: 'Pythagoras Theorem',
    spoken_text: 'Look at this right triangle.',
    actions: [
      {
        type: 'RENDER_HTML_DIAGRAM',
        label: 'Right Triangle',
        html: '<svg viewBox="0 0 100 100" onload="bad()"><polygon points="10,90 90,90 10,20"/></svg>',
      },
    ],
  });
  const parsedJson = parseTeacherResponse(jsonPayload, 'kilo-backup');
  assert.equal(parsedJson.actions.length, 1);
  assert.equal(parsedJson.actions[0].type, 'RENDER_HTML_DIAGRAM');
  assert.ok(parsedJson.actions[0].html?.includes('<polygon'));
  assert.ok(!parsedJson.actions[0].html?.includes('onload'));

  const proseWithSvg = 'Here is the diagram:\n```svg\n<svg viewBox="0 0 100 50"><line x1="0" y1="25" x2="100" y2="25" stroke="#f0c969"/></svg>\n```';
  const parsedProse = parseTeacherResponse(proseWithSvg, 'pollinations-fallback', 'Vector');
  const htmlAction = parsedProse.actions.find((a) => a.type === 'RENDER_HTML_DIAGRAM');
  assert.ok(htmlAction);
  assert.ok(htmlAction?.html?.includes('<line'));
  assert.ok(!parsedProse.spokenText.includes('<svg'));
});

test('requestWithFallbackChain caches 400/402 cooldowns, ignores plain-text limit errors, and forwards max_tokens to Kilo', async () => {
  const cooldowns = new Map<string, number>();
  const calledUrls: string[] = [];
  let kiloMaxTokens: number | undefined;

  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calledUrls.push(url);
    if (url === POLLINATIONS_TEXT_PRIMARY) {
      return new Response(
        JSON.stringify({ error: { message: 'Invalid model or alias: "openai/gpt-6-luna:classic"' } }),
        { status: 400 },
      );
    }
    if (url === POLLINATIONS_TEXT_FALLBACK) {
      return new Response(
        'Free limit reached: 1 reply every 45 seconds per network. Please wait 40 seconds.',
        { status: 200 },
      );
    }
    if (url === KILO_GATEWAY_BACKUP) {
      const body = init?.body ? (JSON.parse(String(init.body)) as { max_tokens?: number }) : {};
      kiloMaxTokens = body.max_tokens;
      return new Response(
        JSON.stringify({ choices: [{ message: { content: 'Fast answer from Kilo' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    throw new Error(`Unexpected URL: ${url}`);
  }) as typeof fetch;

  const first = await requestWithFallbackChain(
    { messages: [{ role: 'user', content: 'Explain Ohm law' }], maxTokens: 1800, cooldowns },
    mockFetch,
  );
  assert.equal(first.provider, 'kilo-backup');
  assert.equal(first.text, 'Fast answer from Kilo');
  assert.equal(kiloMaxTokens, 1800);
  assert.equal(calledUrls.length, 3);

  // Second call immediately skips BOTH cooled-down Pollinations endpoints straight to Kilo
  calledUrls.length = 0;
  const second = await requestWithFallbackChain(
    { messages: [{ role: 'user', content: 'Follow up' }], cooldowns },
    mockFetch,
  );
  assert.equal(second.provider, 'kilo-backup');
  assert.deepEqual(calledUrls, [KILO_GATEWAY_BACKUP]);
});

test('parseTeacherResponse repairs trailing commas, salvages valid actions, and avoids dumping truncated JSON', () => {
  const trailingCommaJson = `{
    "lesson_title": "Ohm's Law",
    "spoken_text": "Current is proportional to voltage.",
    "actions": [
      { "type": "WRITE_EQUATION", "content": "V = IR", },
      { "type": "INVALID_UNKNOWN_ACTION", "content": "ignore me" }
    ],
  }`;
  const repaired = parseTeacherResponse(trailingCommaJson, 'kilo-backup');
  assert.equal(repaired.lessonTitle, "Ohm's Law");
  assert.equal(repaired.actions.length, 1);
  assert.equal(repaired.actions[0].type, 'WRITE_EQUATION');

  const truncatedJson = '{"lesson_title":"Optics","spoken_text":"Light bends when entering glass.","actions":[{"type":"WRITE_TEXT","content":"cut off';
  const salvaged = parseTeacherResponse(truncatedJson, 'kilo-backup', 'Optics');
  assert.equal(salvaged.spokenText, 'Light bends when entering glass.');
  assert.ok(!salvaged.spokenText.includes('{'));
  assert.ok(!salvaged.actions[0].content?.includes('"actions"'));
});

test('requestWithFallbackChain caches 403 Turnstile cooldown across both Pollinations endpoints and surfaces Kilo token-budget error', async () => {
  const cooldowns = new Map<string, number>();
  const calledUrls: string[] = [];

  const mockFetch = (async (input: string | URL | Request) => {
    const url = String(input);
    calledUrls.push(url);
    if (url === POLLINATIONS_TEXT_PRIMARY) {
      return new Response(JSON.stringify({ error: 'Missing Turnstile token' }), { status: 403 });
    }
    if (url === POLLINATIONS_TEXT_FALLBACK) {
      throw new Error('Should have skipped fallback after primary Turnstile 403');
    }
    if (url === KILO_GATEWAY_BACKUP) {
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '' }, finish_reason: 'length' }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response(JSON.stringify({ message: 'API rate limit exceeded' }), { status: 429 });
  }) as typeof fetch;

  await assert.rejects(
    requestWithFallbackChain({ messages: [{ role: 'user', content: 'Draw heart' }], cooldowns }, mockFetch),
    /Kilo AI ran out of reasoning tokens/i,
  );
  assert.equal(calledUrls[0], POLLINATIONS_TEXT_PRIMARY);
  assert.equal(calledUrls[1], KILO_GATEWAY_BACKUP);
  assert.equal(calledUrls[2], OVH_BACKUP_ENDPOINT);
  assert.ok(!calledUrls.includes(POLLINATIONS_TEXT_FALLBACK));
  assert.ok(calledUrls.includes(LLM7_BACKUP_ENDPOINT));
  assert.ok(calledUrls.includes(MLVOCA_BACKUP_ENDPOINT));
});

test('parseTeacherResponse extracts optional teacher MCQ check-in choices cleanly', () => {
  const raw = JSON.stringify({
    lesson_title: 'Inertia',
    spoken_text: 'Let us check your intuition with a quick question.',
    question_for_student: 'What stays constant if net force is zero?',
    question_options: ['Position only', 'Velocity', 'Acceleration > 0', 'Kinetic energy doubles'],
    question_correct_option: 'Velocity',
    actions: [{ type: 'WRITE_TEXT', content: 'F_net = 0 => a = 0' }],
  });
  const parsed = parseTeacherResponse(raw, 'kilo-backup');
  assert.equal(parsed.questionForStudent, 'What stays constant if net force is zero?');
  assert.equal(parsed.questionOptions?.length, 4);
  assert.equal(parsed.questionCorrectOption, 'Velocity');
});

test('tryExtractJsonObject repairs raw newlines and trailing commas inside Bengali JSON strings', () => {
  const broken = `{
"title": "হার্ট ফেইলিউর",
"sections": [{ "heading": "1. মূল ধারণা", "body": "প্রথম লাইন
দ্বিতীয় লাইন", }],
}`;
  const parsed = tryExtractJsonObject(broken) as { title?: string; sections?: Array<{ body?: string }> } | null;
  assert.ok(parsed);
  assert.equal(parsed?.title, 'হার্ট ফেইলিউর');
  assert.equal(parsed?.sections?.[0]?.body, 'প্রথম লাইন\nদ্বিতীয় লাইন');
});

test('parseStudyNoteFromRawText and repairRawJsonNoteIfNeeded salvage truncated Bengali JSON notes cleanly', () => {
  const truncated = `{
"title": "হার্ট ফেইলিউরের প্যাথোফিজিওলজি: বিস্তারিত একাডেমিক নোট",
"coverSubtitle": "Advanced Medicine study notes on the pathophysiology of heart failure",
"learningObjectives": [
"Cardiac output, stroke volume, preload, contractility এবং afterload-এর পারস্পরিক সম্পর্ক ব্যাখ্যা করা।",
"সিস্টোলিক ও ডায়াস্টোলিক ব্যর্থতার পার্থক্য বোঝা।"
],
"sections": [
{
"heading": "1. মূল ধারণা: অপর্যাপ্ত forward flow",
"body": "Heart failure একটি ক্লিনিক্যাল সিন্ড্রোম।"
},
{
"heading": "2. Neurohormonal compensation",
"body": "RAAS সক্রিয় হলে তরল জমে`;

  const lessonMeta = {
    id: 'l1',
    subjectId: 'medicine' as const,
    topic: 'Heart failure',
    title: 'Heart failure',
    language: 'bn-BD' as const,
  };
  const note = parseStudyNoteFromRawText(truncated, lessonMeta, 'detailed_academic');
  assert.equal(note.title, 'হার্ট ফেইলিউরের প্যাথোফিজিওলজি: বিস্তারিত একাডেমিক নোট');
  assert.equal(note.coverSubtitle, 'Advanced Medicine study notes on the pathophysiology of heart failure');
  assert.equal(note.learningObjectives.length, 2);
  assert.equal(note.sections.length, 2);
  assert.equal(note.sections[0].heading, '1. মূল ধারণা: অপর্যাপ্ত forward flow');
  assert.ok(!note.sections[0].body.includes('"sections"'));
  assert.equal(note.sections[1].heading, '2. Neurohormonal compensation');
  assert.ok(note.sections[1].body.includes('RAAS সক্রিয় হলে'));

  // Simulate an already-saved note whose body accidentally stored raw JSON text
  const brokenSaved: StudyNoteDocument = {
    ...note,
    title: 'Heart failure',
    learningObjectives: [],
    sections: [{ id: 's0', heading: 'Overview', body: truncated }],
  };
  const repaired = repairRawJsonNoteIfNeeded(brokenSaved);
  assert.ok(repaired);
  assert.equal(repaired?.title, 'হার্ট ফেইলিউরের প্যাথোফিজিওলজি: বিস্তারিত একাডেমিক নোট');
  assert.equal(repaired?.sections.length, 2);
  assert.ok(!repaired?.sections[0].body.startsWith('{'));
});

test('requestWithFallbackChain omits broken model alias on Pollinations fallback and recovers from Kilo HTTP 520', async () => {
  const cooldowns = new Map<string, number>();
  const requests: Array<{ url: string; model?: string }> = [];

  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? (JSON.parse(String(init.body)) as { model?: string }) : {};
    requests.push({ url, model: body.model });

    if (url === POLLINATIONS_TEXT_PRIMARY) {
      return new Response('Invalid model or alias', { status: 400 });
    }
    if (url === POLLINATIONS_TEXT_FALLBACK) {
      return new Response('Free limit reached', { status: 402 });
    }
    if (url === KILO_GATEWAY_BACKUP && body.model === KILO_BACKUP_MODEL) {
      return new Response('Cloudflare origin error', { status: 520 });
    }
    if (url === KILO_GATEWAY_BACKUP && body.model === KILO_BACKUP_MODELS[1]) {
      return new Response(
        JSON.stringify({ choices: [{ message: { content: 'Recovered via alternate Kilo model' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response('API rate limit exceeded', { status: 429 });
  }) as typeof fetch;

  const result = await requestWithFallbackChain(
    { messages: [{ role: 'user', content: 'Explain Newton law' }], cooldowns },
    mockFetch,
  );
  assert.equal(result.provider, 'kilo-backup');
  assert.equal(result.text, 'Recovered via alternate Kilo model');
  assert.equal(requests[0].model, POLLINATIONS_DEFAULT_MODEL);
  assert.equal(requests[1].url, POLLINATIONS_TEXT_FALLBACK);
  assert.equal(requests[1].model, undefined);
  assert.equal(requests[2].model, KILO_BACKUP_MODELS[0]);
  assert.equal(requests[3].model, KILO_BACKUP_MODELS[1]);
});

test('AI_BACKUP_ENDPOINTS exposes 20+ unique backup entries across 5 independent keyless providers', () => {
  assert.ok(AI_BACKUP_ENDPOINTS.length >= 25, `Expected 25+ backup endpoints, got ${AI_BACKUP_ENDPOINTS.length}`);
  const uniqueKeys = new Set(AI_BACKUP_ENDPOINTS.map((e) => `${e.url}::${e.model}`));
  assert.equal(uniqueKeys.size, AI_BACKUP_ENDPOINTS.length);
  const groups = new Set(AI_BACKUP_ENDPOINTS.map((e) => e.group));
  assert.equal(groups.size, 5);
  assert.ok(!AI_BACKUP_ENDPOINTS.some((e) => e.model === 'meta/muse-ember-1.1:free'));
});

test('requestWithFallbackChain recovers from per-model Kilo upstream 429 and per-model OVH 429', async () => {
  // 1. Kilo upstream per-model 429 advances to next healthy Kilo model
  const kiloCalls: string[] = [];
  const kiloFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? (JSON.parse(String(init.body)) as { model?: string }) : {};
    if (url === KILO_GATEWAY_BACKUP) {
      kiloCalls.push(String(body.model));
      if (body.model === KILO_BACKUP_MODELS[0]) {
        return new Response(
          JSON.stringify({ error: { metadata: { limit_source: 'upstream_provider_shared_pool' } } }),
          { status: 429 },
        );
      }
      return new Response(
        JSON.stringify({ choices: [{ message: { content: 'Second Kilo model answered' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response('Rate limited', { status: 429 });
  }) as typeof fetch;

  const kiloRecovered = await requestWithFallbackChain(
    { messages: [{ role: 'user', content: 'Hi' }], cooldowns: new Map() },
    kiloFetch,
  );
  assert.equal(kiloRecovered.provider, 'kilo-backup');
  assert.equal(kiloRecovered.model, KILO_BACKUP_MODELS[1]);
  assert.deepEqual(kiloCalls, [KILO_BACKUP_MODELS[0], KILO_BACKUP_MODELS[1]]);

  // 2. OVH per-model 429 (with ratelimit-limit header) advances to next OVH model
  const ovhCalls: string[] = [];
  const ovhFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? (JSON.parse(String(init.body)) as { model?: string }) : {};
    if (url === OVH_BACKUP_ENDPOINT) {
      ovhCalls.push(String(body.model));
      if (body.model === OVH_BACKUP_MODELS[0]) {
        return new Response('API rate limit exceeded', {
          status: 429,
          headers: { 'ratelimit-limit': '1', 'retry-after': '3600' },
        });
      }
      return new Response(
        JSON.stringify({ choices: [{ message: { content: 'Llama on OVH answered' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response('Rate limited', { status: 429 });
  }) as typeof fetch;

  const ovhRecovered = await requestWithFallbackChain(
    { messages: [{ role: 'user', content: 'Explain inertia' }], cooldowns: new Map() },
    ovhFetch,
  );
  assert.equal(ovhRecovered.provider, 'ovh-backup');
  assert.equal(ovhRecovered.model, OVH_BACKUP_MODELS[1]);
  assert.deepEqual(ovhCalls, [OVH_BACKUP_MODELS[0], OVH_BACKUP_MODELS[1]]);
});

test('requestWithFallbackChain falls through to LLM7 and Mlvoca Ollama backup pool and strips think tags', async () => {
  const seenUrls: string[] = [];
  let ollamaPrompt = '';
  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    seenUrls.push(url);
    if (url === LLM7_BACKUP_ENDPOINT) {
      return new Response(
        JSON.stringify({ error: { code: 'quota_exceeded', message: 'Your free token allowance has been reached' } }),
        { status: 429 },
      );
    }
    if (url === MLVOCA_BACKUP_ENDPOINT) {
      const body = init?.body ? (JSON.parse(String(init.body)) as { prompt?: string }) : {};
      ollamaPrompt = String(body.prompt || '');
      return new Response(
        JSON.stringify({ response: '<think>planning</think>\nFinal clean answer from Mlvoca.' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response('Busy', { status: 429 });
  }) as typeof fetch;

  const result = await requestWithFallbackChain(
    {
      messages: [
        { role: 'system', content: 'Be brief.' },
        { role: 'user', content: 'Define force.' },
      ],
      cooldowns: new Map(),
    },
    mockFetch,
  );
  assert.equal(result.provider, 'backup-pool');
  assert.equal(result.text, 'Final clean answer from Mlvoca.');
  assert.ok(ollamaPrompt.includes('System: Be brief.'));
  assert.ok(ollamaPrompt.includes('User: Define force.'));
  assert.ok(seenUrls.includes(LLM7_BACKUP_ENDPOINT));
  assert.ok(seenUrls.includes(MLVOCA_BACKUP_ENDPOINT));
});

test('requestWithFallbackChain prioritizes fast solar-mini after kilo-auto and caches timeout cooldown per model', async () => {
  assert.equal(KILO_BACKUP_MODELS[1], 'upstage/solar-mini-4-5-free');

  const cooldowns = new Map<string, number>();
  const kiloModelsFirst: string[] = [];
  const kiloModelsSecond: string[] = [];
  let run = 1;

  const mockFetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? (JSON.parse(String(init.body)) as { model?: string }) : {};
    if (url === KILO_GATEWAY_BACKUP) {
      (run === 1 ? kiloModelsFirst : kiloModelsSecond).push(String(body.model));
      if (body.model === KILO_BACKUP_MODELS[0]) {
        throw new DOMException('Request timed out', 'AbortError');
      }
      return new Response(
        JSON.stringify({ choices: [{ message: { content: 'Fast reply from solar-mini' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response('Turnstile', { status: 403 });
  }) as typeof fetch;

  const first = await requestWithFallbackChain(
    { messages: [{ role: 'user', content: 'Hi' }], cooldowns },
    mockFetch,
  );
  assert.equal(first.model, 'upstage/solar-mini-4-5-free');
  assert.deepEqual(kiloModelsFirst, [KILO_BACKUP_MODELS[0], 'upstage/solar-mini-4-5-free']);

  run = 2;
  const second = await requestWithFallbackChain(
    { messages: [{ role: 'user', content: 'Follow up' }], cooldowns },
    mockFetch,
  );
  assert.equal(second.model, 'upstage/solar-mini-4-5-free');
  assert.deepEqual(kiloModelsSecond, ['upstage/solar-mini-4-5-free']);
});

test('normalizeDiagramType and isNewtonMotionTopic exclude non-mechanics Physics topics from Newtonian block diagrams', () => {
  // Non-mechanics force/newton terms must NOT coerce to force_vector
  for (const raw of [
    'lorentz_force',
    'magnetic_force',
    'electrostatic_force',
    'coulomb_force',
    'centripetal_force',
    'buoyant_force',
    'gravitational_force',
    'intermolecular_force',
    'newton_rings',
    'newtons_law_of_cooling',
  ]) {
    assert.notEqual(
      normalizeDiagramType(raw),
      'force_vector',
      `Expected ${raw} NOT to map to Newtonian force_vector`,
    );
  }

  // Genuine Newtonian mechanics presets still resolve cleanly
  assert.equal(normalizeDiagramType('force_vector'), 'force_vector');
  assert.equal(normalizeDiagramType('free_body'), 'free_body');
  assert.equal(normalizeDiagramType('fbd_block'), 'free_body');
  assert.equal(normalizeDiagramType('newtons_second_law'), 'force_vector');

  // Starter lesson matcher rejects non-motion Newton topics
  assert.equal(isNewtonMotionTopic("Newton's laws of motion"), true);
  assert.equal(isNewtonMotionTopic('নিউটনের গতিসূত্র'), true);
  assert.equal(isNewtonMotionTopic("Newton's law of cooling"), false);
  assert.equal(isNewtonMotionTopic("Newton's rings"), false);
  assert.equal(isNewtonMotionTopic("Newton's law of universal gravitation"), false);
  assert.equal(isNewtonMotionTopic('Optics: Refraction'), false);
});

test('parseTeacherResponse strips misplaced Newtonian force_vector/free_body diagrams on non-mechanics Physics topics', () => {
  const opticsPayload = JSON.stringify({
    lesson_title: 'Optics: Reflection and Refraction',
    spoken_text: 'Light bends when moving from air into glass.',
    actions: [
      { type: 'WRITE_HEADING', content: 'Snell Law' },
      { type: 'DRAW_DIAGRAM', diagram_type: 'force_vector', label: 'Force vectors on mass m' },
      {
        type: 'RENDER_HTML_DIAGRAM',
        label: 'Refraction ray diagram',
        html: '<svg viewBox="0 0 400 200"><line x1="20" y1="20" x2="200" y2="100" stroke="#f0c969"/></svg>',
      },
    ],
  });
  const opticsParsed = parseTeacherResponse(opticsPayload, 'kilo-backup', 'Optics');
  assert.equal(
    opticsParsed.actions.some((a) => a.diagramType === 'force_vector' || a.diagramType === 'free_body'),
    false,
  );
  assert.equal(opticsParsed.actions.some((a) => a.type === 'RENDER_HTML_DIAGRAM'), true);

  // Also test Bengali non-mechanics topic (thermodynamics / তাপগতিবিদ্যা)
  const thermoPayload = JSON.stringify({
    lesson_title: 'তাপগতিবিদ্যার প্রথম সূত্র',
    spoken_text: 'তাপশক্তি অভ্যন্তরীণ শক্তি ও কাজে রূপান্তরিত হয়।',
    actions: [
      { type: 'WRITE_EQUATION', content: '\\Delta Q = \\Delta U + \\Delta W' },
      { type: 'DRAW_DIAGRAM', diagram_type: 'free_body', label: 'System diagram' },
    ],
  });
  const thermoParsed = parseTeacherResponse(thermoPayload, 'ovh-backup', 'তাপগতিবিদ্যা');
  assert.equal(thermoParsed.actions.length, 1);
  assert.equal(thermoParsed.actions[0].type, 'WRITE_EQUATION');

  // Verify relevant Newtonian mechanics check remains true
  assert.equal(
    isForceDiagramRelevant({
      lessonTitle: "Newton's Second Law of Motion",
      label: 'Forces on sliding block',
    }),
    true,
  );
  assert.equal(
    isForceDiagramRelevant({
      lessonTitle: 'Lorentz Force in Magnetic Field',
      label: 'Force vectors on charge q',
    }),
    false,
  );
});
