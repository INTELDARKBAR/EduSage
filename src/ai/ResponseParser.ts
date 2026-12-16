import { z } from 'zod';
import type { BoardActionType, DiagramPresetType, TeacherTurnResponse } from '../types/edusage';
import { extractHtmlSnippet, sanitizeDiagramHtml } from './DiagramSanitizer';

export const ALLOWED_BOARD_ACTIONS: readonly BoardActionType[] = [
  'WRITE_HEADING',
  'WRITE_SUBHEADING',
  'WRITE_TEXT',
  'WRITE_BULLET',
  'WRITE_EQUATION',
  'CREATE_TABLE',
  'DRAW_DIAGRAM',
  'DRAW_ARROW',
  'DRAW_FLOWCHART',
  'DRAW_GRAPH',
  'HIGHLIGHT',
  'UNDERLINE',
  'CLEAR_BOARD',
  'UPDATE_BOARD',
  'SHOW_IMAGE',
  'RENDER_HTML_DIAGRAM',
] as const;

export const ALLOWED_DIAGRAMS: readonly DiagramPresetType[] = [
  'force_vector',
  'free_body',
  'receptor_pathway',
  'cardiac_cycle',
  'cell_respiration',
  'supply_demand',
  'graph_bfs',
  'circuit_rlc',
  'acid_base_curve',
  'timeline',
  'concept_map',
  'anatomy_plexus',
] as const;

const TableSchema = z.object({
  headers: z.array(z.string().max(120)).min(1).max(8),
  rows: z.array(z.array(z.string().max(240)).max(8)).max(20),
});

const FlowchartSchema = z.object({
  steps: z.array(z.string().max(120)).min(2).max(8),
  direction: z.enum(['horizontal', 'vertical']).optional(),
});

const GraphSchema = z.object({
  title: z.string().max(120),
  xLabel: z.string().max(60),
  yLabel: z.string().max(60),
  curveLabel: z.string().max(60).optional(),
  points: z
    .array(
      z.object({
        x: z.number().finite(),
        y: z.number().finite(),
        label: z.string().max(40).optional(),
      }),
    )
    .min(2)
    .max(24),
});

const RawBoardActionSchema = z.object({
  type: z.enum(ALLOWED_BOARD_ACTIONS as unknown as [BoardActionType, ...BoardActionType[]]),
  content: z.string().max(2000).optional(),
  label: z.string().max(160).optional(),
  accent: z.enum(['default', 'gold', 'sky', 'mint', 'rose']).optional(),
  diagram_type: z.string().optional(),
  diagramType: z.string().optional(),
  table: TableSchema.optional(),
  flowchart: FlowchartSchema.optional(),
  graph: GraphSchema.optional(),
  image_prompt: z.string().max(400).optional(),
  imagePrompt: z.string().max(400).optional(),
  html: z.string().max(48000).optional(),
  section: z.string().max(120).optional(),
});

const RawTeacherPayloadSchema = z.object({
  lesson_title: z.string().max(180).optional(),
  lessonTitle: z.string().max(180).optional(),
  section_title: z.string().max(180).optional(),
  sectionTitle: z.string().max(180).optional(),
  spoken_text: z.string().max(4000).optional(),
  spokenText: z.string().max(4000).optional(),
  question_for_student: z.string().max(600).optional(),
  questionForStudent: z.string().max(600).optional(),
  question_options: z.array(z.string().max(240)).max(6).optional(),
  questionOptions: z.array(z.string().max(240)).max(6).optional(),
  question_correct_option: z.string().max(240).optional(),
  questionCorrectOption: z.string().max(240).optional(),
  evaluation: z
    .object({
      correct: z.boolean(),
      feedback: z.string().max(1000),
      misconception_detected: z.string().max(400).optional(),
      misconceptionDetected: z.string().max(400).optional(),
      mastery_delta: z.number().min(-30).max(30).optional(),
      masteryDelta: z.number().min(-30).max(30).optional(),
    })
    .optional(),
  actions: z.array(RawBoardActionSchema).max(16).optional(),
  image_prompt: z.string().max(400).optional(),
  imagePrompt: z.string().max(400).optional(),
  topic_complete: z.boolean().optional(),
  topicComplete: z.boolean().optional(),
  completion_percent: z.number().min(0).max(100).optional(),
  completionPercent: z.number().min(0).max(100).optional(),
  next_section_hint: z.string().max(200).optional(),
  nextSectionHint: z.string().max(200).optional(),
});

export function extractImageTag(raw: string): { cleanText: string; imagePrompt?: string } {
  const match = raw.match(/\[IMAGE:\s*([^\]]+)\]/i);
  const cleanText = raw.replace(/\[IMAGE:[^\]]*\]/gi, '').trim();
  return {
    cleanText,
    imagePrompt: match ? match[1].trim() : undefined,
  };
}

export function sanitizeText(value: string): string {
  // Strip any accidental script/html tags while preserving math operators like < and >
  return value.replace(/<\/?(?:script|iframe|object|embed|style|img|svg)[^>]*>/gi, '').trim();
}

function escapeControlCharsInJsonStrings(input: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      out += ch;
      if (inString) escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      out += ch;
      continue;
    }
    if (inString) {
      if (ch === '\n') {
        out += '\\n';
        continue;
      }
      if (ch === '\r') {
        out += '\\r';
        continue;
      }
      if (ch === '\t') {
        out += '\\t';
        continue;
      }
    }
    out += ch;
  }
  return out;
}

export function tryExtractJsonObject(raw: string): unknown | null {
  const normalized = raw.replace(/^\uFEFF/, '').trim();
  const fenced = normalized.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : normalized;

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }

  const slice = candidate.slice(firstBrace, lastBrace + 1);
  try {
    return JSON.parse(slice);
  } catch {
    // Attempt safe cleanup for common LLM JSON slips (raw newlines inside strings & trailing commas)
    const repaired = escapeControlCharsInJsonStrings(slice).replace(/,\s*([}\]])/g, '$1');
    try {
      return JSON.parse(repaired);
    } catch {
      return null;
    }
  }
}

const NON_MECHANICS_FORCE_REGEX =
  /lorentz|magnetic|electrostatic|electric\s*field|electromotive|\bemf\b|coulomb|ampere|faraday|maxwell|kirchhoff|ohm|circuit|resistor|capacitor|inductor|voltage|current|optics|light|photon|photoelectric|reflection|refraction|snell|prism|lens|mirror|diffraction|interference|polarization|newton'?s?\s*rings?|wave|sound|acoustic|doppler|thermo|heat|entropy|enthalpy|carnot|ideal\s*gas|cooling|viscosity|fluid|bernoulli|pascal|archimedes|buoyan|pressure|quantum|bohr|schrodinger|de\s*broglie|heisenberg|relativity|time\s*dilation|nuclear|radioactiv|fission|fusion|atom|semiconductor|diode|transistor|laser|gravity|gravitation|orbit|kepler|satellite|pendulum|harmonic|\bshm\b|spring|oscillat|projectile|centripetal|centrifugal|coriolis|circular|rotat|torque|angular|intermolecular|van\s*der\s*waals|london|hydrogen\s*bond|dipole|আলো|প্রতিফলন|প্রতিসরণ|লেন্স|দর্পণ|ব্যতিচার|অপবর্তন|সমবর্তন|তরঙ্গ|শব্দ|ডপলার|তাপগতি|তাপ|এনট্রপি|এনথালপি|কার্নো|শীতলীকরণ|তড়িৎ|বিদ্যুৎ|ওহম|রোধ|ধারক|আবেশক|বর্তনী|চুম্বক|চৌম্বক|লরেন্টজ|কুলম্ব|ফ্যারাডে|কোয়ান্টাম|ফোটন|আলোকতড়িৎ|আপেক্ষিকতা|পরমাণু|নিউক্লিয়|তেজস্ক্রিয়|প্রবাহ|বার্নোলি|প্লবতা|সান্দ্রতা|মহাকর্ষ|কক্ষপথ|দোলক|পর্যাবৃত্ত|প্রাস|বৃত্তাকার|টর্ক|কৌণিক|অর্ধপরিবাহী|ডায়োড|ট্রানজিস্টর|লেজার|রিং/i;

const NEWTON_MOTION_REGEX =
  /newton'?s?\s*(?:first|second|third|1st|2nd|3rd|laws?(?:\s+of\s+motion)?|motion)|free[\s_-]?body|(?:^|[\s_-])fbd(?:$|[\s_-])|force[\s_-]?vector|friction|normal\s+force|applied\s+force|net\s+force|inertia|f\s*=\s*m\s*\*?\s*a|inclined\s+plane|sliding\s+block|block\s+(?:on|resting|moving)|বলবিদ্য|নিউটনের\s*(?:প্রথম|দ্বিতীয়|দ্বিতীয়|তৃতীয়|তৃতীয়|১ম|২য়|২য়|৩য়|৩য়|গতিসূত্র|গতির\s*সূত্র|সূত্র)|গতিসূত্র|জড়তা|জড়তা|ঘর্ষণ|লব্ধি\s*বল|অভিলম্ব\s*বল|প্রযুক্ত\s*বল|মুক্ত\s*বস্তু/i;

export function isNewtonMotionTopic(text?: string): boolean {
  if (!text) return false;
  const trimmed = text.trim();
  if (!trimmed) return false;
  if (/cooling|ring|gravitation|viscosity|fluid|শীতলীকরণ|রিং|মহাকর্ষ|সান্দ্রতা/i.test(trimmed)) {
    return false;
  }
  return /newton'?s?\s*(?:first|second|third|1st|2nd|3rd|laws?(?:\s+of\s+motion)?|motion)|নিউটনের\s*(?:প্রথম|দ্বিতীয়|দ্বিতীয়|তৃতীয়|তৃতীয়|১ম|২য়|২য়|৩য়|৩য়|গতিসূত্র|গতির\s*সূত্র)/i.test(
    trimmed,
  );
}

export function isForceDiagramRelevant(context: {
  lessonTitle?: string;
  fallbackTopic?: string;
  sectionTitle?: string;
  label?: string;
}): boolean {
  const combined = [context.lessonTitle, context.fallbackTopic, context.sectionTitle, context.label]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(' | ');

  // If no context at all is available, be conservative and allow explicit preset usage
  if (!combined) return true;

  // Reject immediately if any part names a non-block-mechanics physics domain
  if (NON_MECHANICS_FORCE_REGEX.test(combined)) {
    return false;
  }

  // Require positive Newtonian mechanics / block-force relevance
  return NEWTON_MOTION_REGEX.test(combined);
}

export function normalizeDiagramType(raw?: string): DiagramPresetType | undefined {
  if (!raw) return undefined;
  const lowered = raw.toLowerCase().trim();
  if ((ALLOWED_DIAGRAMS as readonly string[]).includes(lowered)) {
    return lowered as DiagramPresetType;
  }
  if (lowered.includes('free_body') || lowered.includes('free-body') || /(?:^|[\s_-])fbd(?:$|[\s_-])/.test(lowered)) {
    return 'free_body';
  }
  if (
    !NON_MECHANICS_FORCE_REGEX.test(lowered) &&
    (lowered.includes('force_vector') ||
      lowered.includes('force-vector') ||
      lowered.includes('applied_force') ||
      lowered.includes('friction') ||
      /newton'?s?[\s_-]*(?:first|second|third|1st|2nd|3rd|law|motion)/.test(lowered))
  ) {
    return 'force_vector';
  }
  if (lowered.includes('receptor') || lowered.includes('beta') || lowered.includes('pharma')) return 'receptor_pathway';
  if (lowered.includes('cardiac') || lowered.includes('heart')) return 'cardiac_cycle';
  if (lowered.includes('respir') || lowered.includes('atp') || lowered.includes('glycol')) return 'cell_respiration';
  if (lowered.includes('supply') || lowered.includes('demand') || lowered.includes('econ')) return 'supply_demand';
  if (lowered.includes('graph') || lowered.includes('bfs') || lowered.includes('dijkstra')) return 'graph_bfs';
  if (lowered.includes('circuit') || lowered.includes('rlc')) return 'circuit_rlc';
  if (lowered.includes('acid') || lowered.includes('base') || lowered.includes('ph')) return 'acid_base_curve';
  if (lowered.includes('timeline') || lowered.includes('history')) return 'timeline';
  if (lowered.includes('plexus') || lowered.includes('anatom') || lowered.includes('nerve')) return 'anatomy_plexus';
  return 'concept_map';
}

export function parseTeacherResponse(
  raw: string,
  providerUsed: TeacherTurnResponse['providerUsed'],
  fallbackTopic?: string,
): TeacherTurnResponse {
  const { cleanText, imagePrompt: taggedImage } = extractImageTag(raw);
  const jsonCandidate = tryExtractJsonObject(cleanText);

  if (jsonCandidate && typeof jsonCandidate === 'object') {
    const obj = jsonCandidate as Record<string, unknown>;
    const rawActions = Array.isArray(obj.actions) ? obj.actions : [];
    // Validate each action individually so one slightly off field never discards the entire lecture
    const salvagedActions = rawActions
      .slice(0, 16)
      .map((item) => RawBoardActionSchema.safeParse(item))
      .filter((res): res is { success: true; data: z.infer<typeof RawBoardActionSchema> } => res.success)
      .map((res) => res.data);

    const parsed = RawTeacherPayloadSchema.safeParse({
      ...obj,
      actions: salvagedActions,
    });

    if (parsed.success) {
      const d = parsed.data;
      const resolvedLessonTitle = d.lessonTitle ?? d.lesson_title ?? fallbackTopic;
      const resolvedSectionTitle = d.sectionTitle ?? d.section_title;
      const actions = (d.actions ?? [])
        .map((a) => ({
          type: a.type,
          content: a.content ? sanitizeText(a.content) : undefined,
          label: a.label ? sanitizeText(a.label) : undefined,
          accent: a.accent ?? 'default',
          diagramType: a.type === 'DRAW_DIAGRAM' ? normalizeDiagramType(a.diagramType ?? a.diagram_type) : undefined,
          table: a.table,
          flowchart: a.flowchart,
          graph: a.graph,
          imagePrompt: a.imagePrompt ?? a.image_prompt,
          html: a.html ? sanitizeDiagramHtml(a.html) : undefined,
          section: a.section,
        }))
        .filter((a) => {
          if (
            a.type === 'DRAW_DIAGRAM' &&
            (a.diagramType === 'force_vector' || a.diagramType === 'free_body')
          ) {
            return isForceDiagramRelevant({
              lessonTitle: resolvedLessonTitle,
              fallbackTopic,
              sectionTitle: resolvedSectionTitle,
              label: a.label,
            });
          }
          return true;
        });

      const spoken = sanitizeText(d.spokenText ?? d.spoken_text ?? '');
      const question = d.questionForStudent ?? d.question_for_student;
      const rawOpts = d.questionOptions ?? d.question_options;
      const cleanOpts = Array.isArray(rawOpts)
        ? rawOpts.map((o) => sanitizeText(o)).filter(Boolean).slice(0, 6)
        : undefined;
      const correctOpt = d.questionCorrectOption ?? d.question_correct_option;

      return {
        lessonTitle: d.lessonTitle ?? d.lesson_title ?? fallbackTopic,
        sectionTitle: d.sectionTitle ?? d.section_title,
        spokenText:
          spoken ||
          (actions.find((a) => a.type === 'WRITE_TEXT')?.content ??
            'Let us examine the concepts written on the board.'),
        questionForStudent: question ? sanitizeText(question) : undefined,
        questionOptions: cleanOpts && cleanOpts.length >= 2 ? cleanOpts : undefined,
        questionCorrectOption: correctOpt ? sanitizeText(correctOpt) : undefined,
        evaluation: d.evaluation
          ? {
              correct: d.evaluation.correct,
              feedback: sanitizeText(d.evaluation.feedback),
              misconceptionDetected: d.evaluation.misconceptionDetected ?? d.evaluation.misconception_detected,
              masteryDelta: d.evaluation.masteryDelta ?? d.evaluation.mastery_delta ?? (d.evaluation.correct ? 10 : -5),
            }
          : undefined,
        actions,
        imagePrompt: d.imagePrompt ?? d.image_prompt ?? taggedImage,
        topicComplete: d.topicComplete ?? d.topic_complete ?? false,
        completionPercent:
          typeof (d.completionPercent ?? d.completion_percent) === 'number'
            ? Math.round(Math.min(100, Math.max(0, (d.completionPercent ?? d.completion_percent) as number)))
            : undefined,
        nextSectionHint: (d.nextSectionHint ?? d.next_section_hint)
          ? sanitizeText((d.nextSectionHint ?? d.next_section_hint) as string)
          : undefined,
        providerUsed,
      };
    }
  }

  // If the AI emitted a truncated/unparseable JSON payload, salvage readable spoken_text instead of dumping raw JSON
  const looksLikeBrokenJson = /"(?:spoken_text|spokenText|lesson_title|actions)"\s*:/.test(cleanText);
  if (looksLikeBrokenJson) {
    const spokenMatch = cleanText.match(/"(?:spoken_text|spokenText)"\s*:\s*"((?:[^"\\]|\\.)*)/);
    const titleMatch = cleanText.match(/"(?:lesson_title|lessonTitle)"\s*:\s*"((?:[^"\\]|\\.)*)/);
    const salvagedSpoken = spokenMatch?.[1]
      ? sanitizeText(spokenMatch[1].replace(/\\n/g, ' ').replace(/\\"/g, '"'))
      : 'I prepared part of the lesson, though the response was cut short. Click Continue Next Section to proceed.';
    const salvagedTitle = titleMatch?.[1]
      ? sanitizeText(titleMatch[1].replace(/\\"/g, '"'))
      : fallbackTopic;
    const extractedSvg = extractHtmlSnippet(cleanText);
    const fallbackActions: TeacherTurnResponse['actions'] = [
      { type: 'WRITE_TEXT', content: salvagedSpoken },
    ];
    if (extractedSvg) {
      fallbackActions.push({
        type: 'RENDER_HTML_DIAGRAM',
        html: sanitizeDiagramHtml(extractedSvg),
        label: salvagedTitle ? `${salvagedTitle} diagram` : 'Generated diagram',
      });
    }
    return {
      lessonTitle: salvagedTitle,
      spokenText: salvagedSpoken,
      actions: fallbackActions,
      topicComplete: false,
      providerUsed,
    };
  }

  // Auto-detect raw HTML/SVG diagrams in non-JSON responses so diagrams still render crisply
  const extractedHtml = extractHtmlSnippet(cleanText);
  const proseWithoutHtml = extractedHtml
    ? cleanText
        .replace(/```(?:html|svg|htm)\s*[\s\S]*?```/gi, '')
        .replace(/<svg[\s\S]*?<\/svg>/gi, '')
        .trim()
    : cleanText;

  // Graceful fallback: convert clean prose into structured progressive board actions
  const lines = proseWithoutHtml
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const actions: TeacherTurnResponse['actions'] = [];
  for (const line of lines.slice(0, 8)) {
    if (/^\$\$[\s\S]*\$\$$/.test(line) || (/^[A-Za-z_]\w*\s*=/.test(line) && line.length < 48)) {
      actions.push({ type: 'WRITE_EQUATION', content: line.replace(/^\$\$|\$\$$/g, '').trim(), accent: 'gold' });
    } else if (/^#{1,2}\s+/.test(line)) {
      actions.push({ type: 'WRITE_SUBHEADING', content: sanitizeText(line.replace(/^#{1,2}\s+/, '')), accent: 'sky' });
    } else if (/^[-*•]\s+/.test(line)) {
      actions.push({ type: 'WRITE_BULLET', content: sanitizeText(line.replace(/^[-*•]\s+/, '')) });
    } else {
      actions.push({ type: 'WRITE_TEXT', content: sanitizeText(line.replace(/\*\*/g, '')) });
    }
  }

  if (extractedHtml) {
    actions.push({
      type: 'RENDER_HTML_DIAGRAM',
      html: sanitizeDiagramHtml(extractedHtml),
      label: fallbackTopic ? `${fallbackTopic} diagram` : 'Generated diagram',
    });
  }

  if (taggedImage) {
    actions.push({ type: 'SHOW_IMAGE', imagePrompt: taggedImage, label: 'Illustrative reference' });
  }

  return {
    lessonTitle: fallbackTopic,
    spokenText:
      sanitizeText(proseWithoutHtml.replace(/[#*`]/g, '')).slice(0, 900) ||
      (extractedHtml ? 'I have drawn a labeled diagram on the board for you.' : 'Let us continue our lesson.'),
    actions,
    imagePrompt: taggedImage,
    topicComplete: false,
    providerUsed,
  };
}
