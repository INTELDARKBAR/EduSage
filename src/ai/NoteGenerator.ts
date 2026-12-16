import { aiClient } from './AIClient';
import { buildNoteGenerationPrompt } from './PromptManager';
import { tryExtractJsonObject } from './ResponseParser';
import type {
  AcademicSubjectId,
  LanguageCode,
  LessonRecord,
  NoteSection,
  NoteStyleId,
  StudyNoteDocument,
} from '../types/edusage';

type RawNoteSection = {
  heading?: string;
  body?: string;
  equations?: string[];
  bullets?: string[];
  table?: { headers: string[]; rows: string[][] };
  highlight?: string;
};

type RawNotePayload = Partial<{
  title: string;
  coverSubtitle: string;
  learningObjectives: string[];
  sections: RawNoteSection[];
  referencesNote?: string;
}>;

function unescapeJsonStringFragment(value: string): string {
  return value
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '')
    .replace(/\\t/g, '\t')
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\')
    .trim();
}

function extractJsonStringField(source: string, fieldName: string): string | undefined {
  const re = new RegExp(`"${fieldName}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`);
  const match = source.match(re);
  return match?.[1] ? unescapeJsonStringFragment(match[1]) : undefined;
}

function extractJsonStringArray(source: string, fieldName: string): string[] {
  const re = new RegExp(`"${fieldName}"\\s*:\\s*\\[([\\s\\S]*?)\\]`);
  const match = source.match(re);
  if (!match?.[1]) return [];
  const items: string[] = [];
  const strRe = /"((?:[^"\\]|\\.)*)"/g;
  let m: RegExpExecArray | null;
  while ((m = strRe.exec(match[1])) !== null) {
    const cleaned = unescapeJsonStringFragment(m[1]);
    if (cleaned) items.push(cleaned);
  }
  return items;
}

function salvageTruncatedNoteJson(rawText: string): RawNotePayload | null {
  const looksLikeNoteJson =
    /"(?:title|coverSubtitle|learningObjectives|sections)"\s*:/.test(rawText) &&
    rawText.trimStart().replace(/^```(?:json)?\s*/i, '').startsWith('{');
  if (!looksLikeNoteJson) return null;

  const title = extractJsonStringField(rawText, 'title');
  const coverSubtitle = extractJsonStringField(rawText, 'coverSubtitle');
  const learningObjectives = extractJsonStringArray(rawText, 'learningObjectives');
  const referencesNote = extractJsonStringField(rawText, 'referencesNote');

  const sections: RawNoteSection[] = [];
  const secKeyIdx = rawText.indexOf('"sections"');
  const arrStart = secKeyIdx >= 0 ? rawText.indexOf('[', secKeyIdx) : -1;

  if (arrStart >= 0) {
    let i = arrStart + 1;
    while (i < rawText.length) {
      const objStart = rawText.indexOf('{', i);
      if (objStart === -1) break;

      // Scan forward matching braces while respecting JSON strings
      let depth = 0;
      let inStr = false;
      let escaped = false;
      let objEnd = -1;
      for (let j = objStart; j < rawText.length; j++) {
        const ch = rawText[j];
        if (escaped) {
          escaped = false;
          continue;
        }
        if (ch === '\\' && inStr) {
          escaped = true;
          continue;
        }
        if (ch === '"') {
          inStr = !inStr;
          continue;
        }
        if (inStr) continue;
        if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) {
            objEnd = j;
            break;
          }
        }
      }

      if (objEnd !== -1) {
        const slice = rawText.slice(objStart, objEnd + 1);
        const parsedSec = tryExtractJsonObject(slice) as RawNoteSection | null;
        if (parsedSec && (parsedSec.heading || parsedSec.body)) {
          sections.push(parsedSec);
        } else {
          const h = extractJsonStringField(slice, 'heading');
          const b = extractJsonStringField(slice, 'body');
          if (h || b) sections.push({ heading: h, body: b });
        }
        i = objEnd + 1;
      } else {
        // Final truncated section object: salvage readable heading/body without raw JSON braces
        const tail = rawText.slice(objStart);
        const h = extractJsonStringField(tail, 'heading');
        const bodyMatch = tail.match(/"body"\s*:\s*"((?:[^"\\]|\\.)*)/);
        const b = bodyMatch?.[1] ? unescapeJsonStringFragment(bodyMatch[1]) : undefined;
        if (h || b) {
          sections.push({
            heading: h || `Section ${sections.length + 1}`,
            body: b || '',
            bullets: extractJsonStringArray(tail, 'bullets'),
          });
        }
        break;
      }
    }
  }

  if (!title && sections.length === 0 && learningObjectives.length === 0) {
    return null;
  }

  return {
    title,
    coverSubtitle,
    learningObjectives,
    sections,
    referencesNote,
  };
}

function buildDocumentFromPayload(
  payload: RawNotePayload,
  meta: {
    id?: string;
    lessonId?: string;
    subjectId: AcademicSubjectId;
    topic: string;
    fallbackTitle: string;
    style: NoteStyleId;
    language: LanguageCode;
    createdAt?: number;
  },
): StudyNoteDocument {
  const now = Date.now();
  const rawSections = Array.isArray(payload.sections) ? payload.sections : [];
  const sections: NoteSection[] = rawSections.map((s, idx) => ({
    id: `sec-${now}-${idx}`,
    heading: s.heading || `Section ${idx + 1}`,
    body: s.body || '',
    equations: Array.isArray(s.equations) && s.equations.length > 0 ? s.equations : undefined,
    bullets: Array.isArray(s.bullets) && s.bullets.length > 0 ? s.bullets : undefined,
    table:
      s.table && Array.isArray(s.table.headers) && Array.isArray(s.table.rows)
        ? s.table
        : undefined,
    highlight: s.highlight,
  }));

  return {
    id: meta.id || `note-${now}`,
    lessonId: meta.lessonId,
    subjectId: meta.subjectId,
    topic: meta.topic,
    title: payload.title || meta.fallbackTitle || meta.topic,
    style: meta.style,
    language: meta.language,
    createdAt: meta.createdAt ?? now,
    updatedAt: now,
    coverSubtitle: payload.coverSubtitle || `${meta.style.replace(/_/g, ' ')} study notes`,
    learningObjectives: Array.isArray(payload.learningObjectives) ? payload.learningObjectives : [],
    sections:
      sections.length > 0
        ? sections
        : [{ id: `sec-${now}-0`, heading: 'Overview', body: 'Study note content could not be fully formatted. Please regenerate.' }],
    referencesNote: payload.referencesNote,
  };
}

export function parseStudyNoteFromRawText(
  rawText: string,
  lesson: Pick<LessonRecord, 'id' | 'subjectId' | 'topic' | 'title' | 'language'>,
  style: NoteStyleId,
): StudyNoteDocument {
  const now = Date.now();
  const parsed = tryExtractJsonObject(rawText) as RawNotePayload | null;
  if (parsed && Array.isArray(parsed.sections) && parsed.sections.length > 0) {
    return buildDocumentFromPayload(parsed, {
      lessonId: lesson.id,
      subjectId: lesson.subjectId,
      topic: lesson.topic,
      fallbackTitle: lesson.title || lesson.topic,
      style,
      language: lesson.language,
      createdAt: now,
    });
  }

  const salvaged = salvageTruncatedNoteJson(rawText);
  if (salvaged) {
    return buildDocumentFromPayload(salvaged, {
      lessonId: lesson.id,
      subjectId: lesson.subjectId,
      topic: lesson.topic,
      fallbackTitle: lesson.title || lesson.topic,
      style,
      language: lesson.language,
      createdAt: now,
    });
  }

  // Fallback parser if the AI returned clean prose rather than JSON
  const paragraphs = rawText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return {
    id: `note-${now}`,
    lessonId: lesson.id,
    subjectId: lesson.subjectId,
    topic: lesson.topic,
    title: lesson.title || lesson.topic,
    style,
    language: lesson.language,
    createdAt: now,
    updatedAt: now,
    coverSubtitle: `Academic study notes generated from classroom session`,
    learningObjectives: [`Master the core principles of ${lesson.topic}`],
    sections: paragraphs.slice(0, 10).map((body, idx) => ({
      id: `sec-${now}-${idx}`,
      heading: idx === 0 ? 'Overview' : `Section ${idx + 1}`,
      body,
    })),
  };
}

/**
 * Automatically repairs an already-saved note whose body accidentally captured raw JSON text
 * (e.g., generated before the truncated-JSON salvager was added).
 */
export function repairRawJsonNoteIfNeeded(note: StudyNoteDocument): StudyNoteDocument | null {
  if (!note.sections.length) return null;
  const combined = note.sections.map((s) => s.body).join('\n\n').trim();
  const looksRawJson =
    combined.replace(/^```(?:json)?\s*/i, '').startsWith('{') &&
    /"(?:title|coverSubtitle|learningObjectives|sections)"\s*:/.test(combined);
  if (!looksRawJson) return null;

  const payload = (tryExtractJsonObject(combined) as RawNotePayload | null) ?? salvageTruncatedNoteJson(combined);
  if (!payload || (!payload.title && (!payload.sections || payload.sections.length === 0))) {
    return null;
  }

  return buildDocumentFromPayload(payload, {
    id: note.id,
    lessonId: note.lessonId,
    subjectId: note.subjectId,
    topic: note.topic,
    fallbackTitle: note.title || note.topic,
    style: note.style,
    language: note.language,
    createdAt: note.createdAt,
  });
}

export async function generateStudyNotesFromLesson(
  lesson: LessonRecord,
  style: NoteStyleId,
  signal?: AbortSignal,
): Promise<StudyNoteDocument> {
  const { system, user } = buildNoteGenerationPrompt(lesson, style);
  const result = await aiClient.sendTextRequest({
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    maxTokens: 8192,
    signal,
  });

  return parseStudyNoteFromRawText(result.text, lesson, style);
}
