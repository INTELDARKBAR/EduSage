import { z } from 'zod';
import type { BoardActionType, DiagramPresetType, TeacherTurnResponse } from '../types/edusage';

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

export function tryExtractJsonObject(raw: string): unknown | null {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : raw.trim();

  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }

  const slice = candidate.slice(firstBrace, lastBrace + 1);
  try {
    return JSON.parse(slice);
  } catch {
    return null;
  }
}

export function normalizeDiagramType(raw?: string): DiagramPresetType | undefined {
  if (!raw) return undefined;
  const lowered = raw.toLowerCase().trim();
  if ((ALLOWED_DIAGRAMS as readonly string[]).includes(lowered)) {
    return lowered as DiagramPresetType;
  }
  if (lowered.includes('force') || lowered.includes('newton')) return 'force_vector';
  if (lowered.includes('free_body') || lowered.includes('fbd')) return 'free_body';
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

  if (jsonCandidate) {
    const parsed = RawTeacherPayloadSchema.safeParse(jsonCandidate);
    if (parsed.success) {
      const d = parsed.data;
      const actions = (d.actions ?? []).map((a) => ({
        type: a.type,
        content: a.content ? sanitizeText(a.content) : undefined,
        label: a.label ? sanitizeText(a.label) : undefined,
        accent: a.accent ?? 'default',
        diagramType: a.type === 'DRAW_DIAGRAM' ? normalizeDiagramType(a.diagramType ?? a.diagram_type) : undefined,
        table: a.table,
        flowchart: a.flowchart,
        graph: a.graph,
        imagePrompt: a.imagePrompt ?? a.image_prompt,
        section: a.section,
      }));

      const spoken = sanitizeText(d.spokenText ?? d.spoken_text ?? '');
      const question = d.questionForStudent ?? d.question_for_student;

      return {
        lessonTitle: d.lessonTitle ?? d.lesson_title ?? fallbackTopic,
        sectionTitle: d.sectionTitle ?? d.section_title,
        spokenText:
          spoken ||
          (actions.find((a) => a.type === 'WRITE_TEXT')?.content ??
            'Let us examine the concepts written on the board.'),
        questionForStudent: question ? sanitizeText(question) : undefined,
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

  // Graceful fallback: convert clean prose into structured progressive board actions
  const lines = cleanText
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

  if (taggedImage) {
    actions.push({ type: 'SHOW_IMAGE', imagePrompt: taggedImage, label: 'Illustrative reference' });
  }

  return {
    lessonTitle: fallbackTopic,
    spokenText: sanitizeText(cleanText.replace(/[#*`]/g, '')).slice(0, 900) || 'Let us continue our lesson.',
    actions,
    imagePrompt: taggedImage,
    topicComplete: false,
    providerUsed,
  };
}
