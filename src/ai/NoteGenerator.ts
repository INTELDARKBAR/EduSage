import { aiClient } from './AIClient';
import { buildNoteGenerationPrompt } from './PromptManager';
import { tryExtractJsonObject } from './ResponseParser';
import type { LessonRecord, NoteSection, NoteStyleId, StudyNoteDocument } from '../types/edusage';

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
    signal,
  });

  const parsed = tryExtractJsonObject(result.text) as Partial<{
    title: string;
    coverSubtitle: string;
    learningObjectives: string[];
    sections: Array<{
      heading?: string;
      body?: string;
      equations?: string[];
      bullets?: string[];
      table?: { headers: string[]; rows: string[][] };
      highlight?: string;
    }>;
    referencesNote?: string;
  }> | null;

  const now = Date.now();

  if (parsed && Array.isArray(parsed.sections) && parsed.sections.length > 0) {
    const sections: NoteSection[] = parsed.sections.map((s, idx) => ({
      id: `sec-${now}-${idx}`,
      heading: s.heading || `Section ${idx + 1}`,
      body: s.body || '',
      equations: Array.isArray(s.equations) ? s.equations : undefined,
      bullets: Array.isArray(s.bullets) ? s.bullets : undefined,
      table: s.table && Array.isArray(s.table.headers) ? s.table : undefined,
      highlight: s.highlight,
    }));

    return {
      id: `note-${now}`,
      lessonId: lesson.id,
      subjectId: lesson.subjectId,
      topic: lesson.topic,
      title: parsed.title || lesson.title || lesson.topic,
      style,
      language: lesson.language,
      createdAt: now,
      updatedAt: now,
      coverSubtitle: parsed.coverSubtitle || `${style.replace(/_/g, ' ')} study notes`,
      learningObjectives: Array.isArray(parsed.learningObjectives) ? parsed.learningObjectives : [],
      sections,
      referencesNote: parsed.referencesNote,
    };
  }

  // Fallback parser if the AI returned clean prose rather than strict JSON
  const paragraphs = result.text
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
