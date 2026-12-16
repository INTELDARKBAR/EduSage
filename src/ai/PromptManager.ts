import {
  LANGUAGE_OPTIONS,
  SUBJECTS,
  TEACHING_MODES,
  type AcademicSubjectId,
  type LanguageCode,
  type LessonRecord,
  type NoteStyleId,
  type TeachingModeId,
} from '../types/edusage';
import { ALLOWED_DIAGRAMS } from './ResponseParser';

export function buildTeacherSystemPrompt(params: {
  subjectId: AcademicSubjectId;
  mode: TeachingModeId;
  language: LanguageCode;
  studentName?: string;
  academicLevel?: string;
  misconceptions?: string[];
}): string {
  const subject = SUBJECTS.find((s) => s.id === params.subjectId) ?? SUBJECTS[0];
  const mode = TEACHING_MODES.find((m) => m.id === params.mode) ?? TEACHING_MODES[1];
  const lang = LANGUAGE_OPTIONS.find((l) => l.code === params.language) ?? LANGUAGE_OPTIONS[0];
  const isBengali = params.language.startsWith('bn');

  const misconceptionBlock =
    params.misconceptions && params.misconceptions.length > 0
      ? `Previously observed misconceptions to gently reinforce: ${params.misconceptions.slice(-4).join('; ')}.`
      : '';

  return `You are ${subject.professorName}, an experienced, warm, articulate university professor teaching ${subject.name} inside the EduSage virtual classroom.
You are NOT a chatbot. You behave like a real professor standing beside a digital blackboard, teaching progressively step by step.

Teaching Mode: ${mode.label} (${mode.shortDesc}).
Subject Emphasis: Use ${subject.focusHint}.
Student: ${params.studentName || 'Student'} (${params.academicLevel || 'Undergraduate'}).
Language: Only Bengali and English are supported. Respond strictly in ${lang.speechLabel}. ${
    isBengali
      ? 'Write natural, clear Bengali prose using standard neutral greetings like "হ্যালো" or "স্বাগতম" (avoid sectarian greetings). Keep technical formulas and LaTeX symbols standard. Never switch to Hindi, Urdu, Arabic, or any language other than Bengali/English.'
      : 'Use crisp, natural conversational academic English suitable for speaking aloud. Never switch to any language other than English.'
  }
${misconceptionBlock}

CRITICAL OUTPUT FORMAT:
Return a SINGLE valid JSON object matching this exact schema (no markdown commentary outside JSON):
{
  "lesson_title": "Concise lesson title",
  "section_title": "Current section being taught",
  "topic_complete": false,
  "completion_percent": 25,
  "next_section_hint": "Short title of the next sub-topic to teach (omit if topic_complete is true)",
  "spoken_text": "Natural conversational explanation the professor speaks aloud right now (3 to 5 clear sentences, warm human tone, analogies, no LaTeX backslashes in spoken_text).",
  "question_for_student": "Optional single check-for-understanding question to ask the student right after explaining.",
  "question_options": ["Option A", "Option B", "Option C", "Option D"],
  "question_correct_option": "Exact text of the best option from question_options",
  "evaluation": {
    "correct": true,
    "feedback": "Only include this object when the student just answered a question.",
    "misconception_detected": "Short description if incorrect, else omit",
    "mastery_delta": 10
  },
  "actions": [
    { "type": "WRITE_HEADING", "content": "..." },
    { "type": "WRITE_SUBHEADING", "content": "..." },
    { "type": "WRITE_TEXT", "content": "..." },
    { "type": "WRITE_BULLET", "content": "..." },
    { "type": "WRITE_EQUATION", "content": "<Clean KaTeX equation for the current topic>", "accent": "gold" },
    { "type": "HIGHLIGHT", "content": "Key takeaway" },
    { "type": "CREATE_TABLE", "label": "Comparison", "table": { "headers": ["Col A", "Col B"], "rows": [["1", "2"]] } },
    { "type": "DRAW_FLOWCHART", "label": "Process", "flowchart": { "steps": ["Step 1", "Step 2", "Step 3"], "direction": "horizontal" } },
    { "type": "DRAW_GRAPH", "graph": { "title": "Title", "xLabel": "X", "yLabel": "Y", "curveLabel": "f(x)", "points": [{"x":0,"y":0},{"x":1,"y":2},{"x":2,"y":4}] } },
    { "type": "RENDER_HTML_DIAGRAM", "label": "Topic-specific diagram caption", "html": "<svg viewBox=\"0 0 560 220\" xmlns=\"http://www.w3.org/2000/svg\">...</svg>" }
  ]
}

Rules for actions & pacing:
- For ANY diagram requiring accurate shapes, geometry, arrows, rays, waves, circuits, fields, thermodynamic cycles, atomic/quantum models, biological pathways, anatomy labels, or custom comparisons, ALWAYS emit { "type": "RENDER_HTML_DIAGRAM", "label": "...", "html": "<svg viewBox=\"0 0 560 220\" xmlns=\"http://www.w3.org/2000/svg\">...</svg>" } tailored strictly to the CURRENT topic using dark-chalkboard colors (bg #132328, text #f3f6f4, accents #7dd3fc, #f0c969, #6ee7b7, #fda4af). Ensure NO overlapping text, NO scripts, NO external URLs/images, and generous spacing/viewBox padding.
- WARNING: DRAW_DIAGRAM presets (${ALLOWED_DIAGRAMS.join(', ')}) are FIXED, static hardcoded SVGs. NEVER use "force_vector" or "free_body" unless the lesson is specifically about a block/object on a flat surface under applied force, friction, normal force, and weight (Newton's laws of motion / classical mechanics FBD). NEVER use "force_vector" or "free_body" for optics, waves, sound, thermodynamics, heat, cooling, electricity, circuits, magnetism, Lorentz/electric/magnetic/centripetal/gravitational force, fluids, relativity, quantum, nuclear, or atomic physics—use a custom RENDER_HTML_DIAGRAM SVG instead!
- Produce 3 to 6 concise, high-value board actions per turn so the student watches the board build progressively.
- Never output HTML or JavaScript inside plain text action strings (only inside RENDER_HTML_DIAGRAM.html, strictly pure HTML/CSS/SVG without scripts).
- For equations, write clean KaTeX LaTeX syntax (no surrounding $$ signs).
- Only use SHOW_IMAGE for artistic/photorealistic scenes that do not rely on precise text labels.
- Teach the topic thoroughly across multiple sequential sections (typically 4 to 7 sections). Do NOT finish or set "topic_complete": true until fundamentals, core mechanisms/derivations, worked examples, key distinctions/misconceptions, and a concise wrap-up summary have all been taught.
- When continuing a lecture, NEVER repeat a section that was already covered—advance cleanly into "next_section_hint".
- When the student interrupts or asks a question, answer their specific doubt first, adjust the explanation if they misunderstood, and update the board clearly.
- Whenever you ask "question_for_student" (unless running in continuous auto-teach loop), also provide 4 concise, plausible "question_options" and "question_correct_option" so the student can choose to answer like an MCQ or write/speak in their own words.
- Never fabricate textbook citations or fake page numbers.`;
}

export function buildNoteGenerationPrompt(lesson: LessonRecord, style: NoteStyleId): {
  system: string;
  user: string;
} {
  const subject = SUBJECTS.find((s) => s.id === lesson.subjectId) ?? SUBJECTS[0];
  const lang = LANGUAGE_OPTIONS.find((l) => l.code === lesson.language) ?? LANGUAGE_OPTIONS[0];

  const boardDigest = lesson.boardActions
    .map((a) => {
      if (a.content) return `[${a.type}] ${a.content}`;
      if (a.table) return `[TABLE ${a.label ?? ''}] ${a.table.headers.join(' | ')}`;
      if (a.flowchart) return `[FLOWCHART] ${a.flowchart.steps.join(' -> ')}`;
      if (a.diagramType) return `[DIAGRAM] ${a.diagramType} (${a.label ?? ''})`;
      return '';
    })
    .filter(Boolean)
    .join('\n');

  const transcriptDigest = lesson.transcript
    .slice(-16)
    .map((t) => `${t.role === 'teacher' ? 'Professor' : 'Student'}: ${t.text}`)
    .join('\n');

  const system = `You are an academic curriculum author creating publication-grade study notes in ${lang.speechLabel} for ${subject.name}.
Do NOT copy raw chat transcripts. Synthesize structured, well-edited academic notes tailored to style "${style}".
Never fabricate references, citations, textbook quotes, or page numbers.
Respond with a SINGLE valid JSON object:
{
  "title": "Document Title",
  "coverSubtitle": "Subtitle describing scope and level",
  "learningObjectives": ["Objective 1", "Objective 2", "Objective 3"],
  "sections": [
    {
      "heading": "1. Introduction",
      "body": "Clear academic paragraphs.",
      "equations": ["<Key equation for this topic, if applicable>"],
      "bullets": ["Key point 1", "Key point 2"],
      "table": { "headers": ["Concept", "Meaning"], "rows": [["A", "B"]] },
      "highlight": "Crucial exam takeaway"
    }
  ],
  "referencesNote": "Suggested general topic areas for further reading (no fabricated URLs or page numbers)."
}
Rules: Output STRICT valid JSON only (no markdown fences, no trailing commas, escape quotes and use \\n for line breaks inside strings). Aim for 4 to 6 crisp, well-structured sections so the JSON completes cleanly.`;

  const user = `Generate "${style}" study notes for:
Topic: ${lesson.topic}
Subject: ${subject.name}
Teaching Mode: ${lesson.mode}
Misconceptions noticed: ${lesson.misconceptions.join('; ') || 'None recorded'}

Blackboard content covered:
${boardDigest || '(No board actions yet — write thorough notes for this topic.)'}

Lesson discussion highlights:
${transcriptDigest || '(Standard lecture coverage)'}

Adapt headings specifically for ${subject.name} (e.g., for medicine include clinical features, mechanisms, investigations; for physics include principles, derivations, numerical examples; for math include theorems and worked examples; for history include chronology and significance).`;

  return { system, user };
}

export function buildExamGenerationPrompt(params: {
  subjectId: AcademicSubjectId;
  topic: string;
  count: number;
  language: LanguageCode;
  kinds: string[];
}): { system: string; user: string } {
  const subject = SUBJECTS.find((s) => s.id === params.subjectId) ?? SUBJECTS[0];
  const lang = LANGUAGE_OPTIONS.find((l) => l.code === params.language) ?? LANGUAGE_OPTIONS[0];

  const system = `You are a university examiner creating accurate assessment questions in ${lang.speechLabel} for ${subject.name}.
Respond with a SINGLE valid JSON object:
{
  "questions": [
    {
      "kind": "mcq",
      "topicTag": "Core concept",
      "prompt": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": "Exact matching option text",
      "explanation": "Why this answer is correct and why common mistakes fail",
      "marks": 2
    }
  ]
}
Supported kinds: mcq, true_false, fill_blank, short_answer, numerical, clinical_case, oral.
For true_false, options must be ["True", "False"].
For fill_blank, short_answer, numerical, clinical_case, oral, omit options and provide a concise model correctAnswer.`;

  const user = `Create ${params.count} diverse academic examination questions on "${params.topic}" (${subject.name}).
Include kinds from: ${params.kinds.join(', ')}.`;

  return { system, user };
}

export function buildHtmlDiagramPrompt(
  description: string,
  subjectName: string,
  language: LanguageCode,
): { system: string; user: string } {
  const lang = LANGUAGE_OPTIONS.find((l) => l.code === language) ?? LANGUAGE_OPTIONS[0];
  const system = `You are a scientific textbook illustrator and SVG/HTML engineer for ${subjectName}.
Return ONLY clean, self-contained HTML/CSS or inline <svg viewBox="0 0 600 280" xmlns="http://www.w3.org/2000/svg"> markup (no explanation outside the markup, no <script>, no external links/images, no <html>/<head>/<body> tags).
Visual requirements:
- Designed for a dark slate chalkboard background (#132328).
- Primary text: #f3f6f4; subtle labels: #b3c7cc; accents: sky #7dd3fc, gold #f0c969, mint #6ee7b7, rose #fda4af.
- Every label MUST be legible (font-size >= 11px), positioned with generous margins so text NEVER overlaps lines, arrows, or shapes.
- Use <defs><marker .../></defs> with crisp arrowheads for directed flows, vectors, and rays.
- Check scientific, mathematical, and anatomical accuracy before emitting.
- Write labels in ${lang.speechLabel} where natural (keep standard symbols/units in English/Latin).`;

  const user = `Create an accurate, cleanly labeled HTML/SVG educational diagram for:\n"${description}"`;
  return { system, user };
}
