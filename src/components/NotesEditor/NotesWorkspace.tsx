import { useEffect, useRef, useState } from 'react';
import {
  FileDown,
  Printer,
  Plus,
  Trash2,
  Eye,
  Edit3,
  Save,
  BookOpen,
} from 'lucide-react';
import {
  SUBJECTS,
  type LessonRecord,
  type NoteSection,
  type NoteStyleId,
  type StudyNoteDocument,
} from '../../types/edusage';
import { generateStudyNotesFromLesson, repairRawJsonNoteIfNeeded } from '../../ai/NoteGenerator';
import { downloadPDFNote } from '../../notes/PDFExporter';
import { downloadDOCXNote } from '../../notes/DOCXExporter';
import { downloadHTMLNote } from '../../notes/HTMLExporter';
import { downloadMarkdownNote } from '../../notes/MarkdownExporter';
import { MathFormula } from '../Blackboard/MathFormula';

interface NotesWorkspaceProps {
  lessons: LessonRecord[];
  notes: StudyNoteDocument[];
  activeNote: StudyNoteDocument | null;
  sourceLesson: LessonRecord | null;
  onSelectNote: (note: StudyNoteDocument) => void;
  onSaveNote: (note: StudyNoteDocument) => void;
  onDeleteNote: (noteId: string) => void;
}

const NOTE_STYLES: { id: NoteStyleId; label: string }[] = [
  { id: 'detailed_academic', label: 'Detailed Academic Notes' },
  { id: 'quick_revision', label: 'Quick Revision Notes' },
  { id: 'exam_oriented', label: 'Exam-Oriented Notes' },
  { id: 'beginner_friendly', label: 'Beginner-Friendly Notes' },
  { id: 'advanced_university', label: 'Advanced University Notes' },
  { id: 'lecture_summary', label: 'Lecture Summary' },
];

export function NotesWorkspace({
  lessons,
  notes,
  activeNote,
  sourceLesson,
  onSelectNote,
  onSaveNote,
  onDeleteNote,
}: NotesWorkspaceProps) {
  const previewRef = useRef<HTMLDivElement | null>(null);
  const [selectedLessonId, setSelectedLessonId] = useState<string>(sourceLesson?.id ?? lessons[0]?.id ?? '');
  const [selectedStyle, setSelectedStyle] = useState<NoteStyleId>('detailed_academic');
  const [mode, setMode] = useState<'edit' | 'preview'>('preview');
  const [generating, setGenerating] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const currentNote = activeNote ?? notes[0] ?? null;

  // Auto-repair any previously saved note whose body accidentally captured raw JSON text
  useEffect(() => {
    if (!currentNote) return;
    const repaired = repairRawJsonNoteIfNeeded(currentNote);
    if (repaired) {
      onSaveNote(repaired);
      onSelectNote(repaired);
    }
  }, [currentNote?.id]);

  const handleGenerate = async () => {
    const lesson = lessons.find((l) => l.id === selectedLessonId) ?? sourceLesson ?? lessons[0];
    if (!lesson) {
      setFeedback('Start a lesson first so EduSage can synthesize notes from it.');
      return;
    }
    setGenerating(true);
    setFeedback(null);
    try {
      const note = await generateStudyNotesFromLesson(lesson, selectedStyle);
      onSaveNote(note);
      onSelectNote(note);
      setMode('preview');
      setFeedback('Study notes generated from your lesson.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Could not generate study notes right now.');
    } finally {
      setGenerating(false);
    }
  };

  const updateCurrentNote = (patch: Partial<StudyNoteDocument>) => {
    if (!currentNote) return;
    onSaveNote({ ...currentNote, ...patch, updatedAt: Date.now() });
  };

  const updateSection = (secId: string, patch: Partial<NoteSection>) => {
    if (!currentNote) return;
    updateCurrentNote({
      sections: currentNote.sections.map((s) => (s.id === secId ? { ...s, ...patch } : s)),
    });
  };

  const addSection = () => {
    if (!currentNote) return;
    const newSec: NoteSection = {
      id: `sec-${Date.now()}`,
      heading: `${currentNote.sections.length + 1}. New Section`,
      body: 'Write your explanation here…',
    };
    updateCurrentNote({ sections: [...currentNote.sections, newSec] });
    setMode('edit');
  };

  const removeSection = (secId: string) => {
    if (!currentNote || currentNote.sections.length <= 1) return;
    updateCurrentNote({ sections: currentNote.sections.filter((s) => s.id !== secId) });
  };

  const handleExportPDF = async () => {
    if (!currentNote || !previewRef.current) return;
    setMode('preview');
    setExporting('PDF');
    setFeedback(null);
    try {
      // Allow preview frame to settle before rasterizing
      await new Promise((r) => setTimeout(r, 80));
      await downloadPDFNote(currentNote, previewRef.current);
      setFeedback('PDF downloaded.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'PDF export failed.');
    } finally {
      setExporting(null);
    }
  };

  const handleExportDOCX = async () => {
    if (!currentNote) return;
    setExporting('DOCX');
    setFeedback(null);
    try {
      await downloadDOCXNote(currentNote);
      setFeedback('DOCX document downloaded.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'DOCX export failed.');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Note Generator Header */}
      <section className="no-print rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#131c24]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-semibold text-slate-900 dark:text-slate-100">
              Academic Notes Workspace
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Synthesize structured, editable study documents from any lesson—preserving equations, tables, and Bengali Unicode across PDF, DOCX, HTML, and Markdown exports.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Source lesson for note generation"
              value={selectedLessonId}
              onChange={(e) => setSelectedLessonId(e.target.value)}
              className="max-w-[230px] rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {lessons.length === 0 ? (
                <option value="">No lessons yet</option>
              ) : (
                lessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))
              )}
            </select>
            <select
              aria-label="Note format style"
              value={selectedStyle}
              onChange={(e) => setSelectedStyle(e.target.value as NoteStyleId)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {NOTE_STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={generating || lessons.length === 0}
              onClick={() => void handleGenerate()}
              className="rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
            >
              {generating ? 'Synthesizing…' : 'Generate Study Notes'}
            </button>
          </div>
        </div>

        {feedback && (
          <div className="mt-3 text-xs font-medium text-teal-700 dark:text-teal-300">{feedback}</div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        {/* Saved Notes Sidebar */}
        <aside className="no-print space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#131c24] h-fit">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Saved Notes ({notes.length})</div>
          {notes.length === 0 ? (
            <p className="text-xs text-slate-500">Generate your first academic note above.</p>
          ) : (
            <div className="space-y-2">
              {notes.map((n) => {
                const sub = SUBJECTS.find((s) => s.id === n.subjectId);
                const selected = currentNote?.id === n.id;
                return (
                  <div
                    key={n.id}
                    className={`rounded-lg border p-3 transition-colors ${
                      selected
                        ? 'border-teal-600 bg-teal-50/70 dark:border-teal-500 dark:bg-teal-950/30'
                        : 'border-slate-200 hover:border-slate-300 dark:border-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectNote(n)}
                      className="block w-full text-left"
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-2">
                        {n.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {sub?.name} · {n.sections.length} sections
                      </div>
                    </button>
                    {notes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteNote(n.id)}
                        className="mt-2 inline-flex items-center gap-1 text-[11px] text-rose-600 hover:underline dark:text-rose-400"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Main Editor & Print-Ready Document */}
        <div className="space-y-4">
          {!currentNote ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#131c24]">
              <BookOpen className="h-8 w-8 text-slate-400" />
              <p className="mt-3 font-display text-xl text-slate-800 dark:text-slate-200">No note selected</p>
              <p className="mt-1 text-xs text-slate-500">Choose a lesson and click Generate Study Notes.</p>
            </div>
          ) : (
            <>
              {/* Export & Edit Toolbar */}
              <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 dark:border-slate-800 dark:bg-[#131c24]">
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setMode('preview')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                      mode === 'preview'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Print Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('edit')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                      mode === 'edit'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit Notes
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={exporting === 'PDF'}
                    onClick={() => void handleExportPDF()}
                    className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    {exporting === 'PDF' ? 'Building PDF…' : 'Download PDF'}
                  </button>
                  <button
                    type="button"
                    disabled={exporting === 'DOCX'}
                    onClick={() => void handleExportDOCX()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 whitespace-nowrap"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    {exporting === 'DOCX' ? 'Building…' : 'Download DOCX'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadHTMLNote(currentNote);
                      setFeedback('Standalone HTML notes downloaded.');
                    }}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 whitespace-nowrap"
                  >
                    Download HTML
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadMarkdownNote(currentNote);
                      setFeedback('Markdown notes downloaded.');
                    }}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 whitespace-nowrap"
                  >
                    Download Markdown
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('preview');
                      setTimeout(() => window.print(), 100);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 whitespace-nowrap"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print Notes
                  </button>
                </div>
              </div>

              {mode === 'edit' ? (
                <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#131c24]">
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="text-xs text-slate-600 dark:text-slate-400">
                      Document Title
                      <input
                        type="text"
                        value={currentNote.title}
                        onChange={(e) => updateCurrentNote({ title: e.target.value })}
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </label>
                    <label className="text-xs text-slate-600 dark:text-slate-400">
                      Cover Subtitle
                      <input
                        type="text"
                        value={currentNote.coverSubtitle}
                        onChange={(e) => updateCurrentNote({ coverSubtitle: e.target.value })}
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                      />
                    </label>
                  </div>

                  <label className="block text-xs text-slate-600 dark:text-slate-400">
                    Learning Objectives (one per line)
                    <textarea
                      rows={3}
                      value={currentNote.learningObjectives.join('\n')}
                      onChange={(e) =>
                        updateCurrentNote({
                          learningObjectives: e.target.value.split('\n').filter((l) => l.trim().length > 0),
                        })
                      }
                      className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </label>

                  <div className="space-y-4">
                    {currentNote.sections.map((sec) => (
                      <div key={sec.id} className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={sec.heading}
                            onChange={(e) => updateSection(sec.id, { heading: e.target.value })}
                            className="flex-1 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                          />
                          <button
                            type="button"
                            onClick={() => removeSection(sec.id)}
                            aria-label={`Delete section ${sec.heading}`}
                            className="rounded p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <textarea
                          rows={4}
                          value={sec.body}
                          onChange={(e) => updateSection(sec.id, { body: e.target.value })}
                          className="mt-2.5 w-full rounded border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                        />
                        <input
                          type="text"
                          value={sec.highlight ?? ''}
                          onChange={(e) => updateSection(sec.id, { highlight: e.target.value })}
                          placeholder="Optional key takeaway / exam pearl…"
                          className="mt-2 w-full rounded border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={addSection}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-100"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Section
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('preview');
                        setFeedback('Changes saved locally.');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save &amp; Preview
                    </button>
                  </div>
                </div>
              ) : (
                /* Print-Quality A4 Preview Document (always crisp light paper for export accuracy) */
                <article
                  ref={previewRef}
                  className="print-document mx-auto max-w-[820px] rounded-xl border border-slate-200 bg-white px-8 py-12 text-slate-900 shadow-sm md:px-14"
                >
                  {/* Cover Section */}
                  <header className="border-b-2 border-teal-700 pb-7">
                    <div className="text-xs font-semibold tracking-wider text-teal-700">
                      EduSage Academic Study Notes
                    </div>
                    <h1 className="mt-3 font-display text-3xl font-semibold leading-tight text-slate-950 md:text-4xl">
                      {currentNote.title}
                    </h1>
                    <p className="mt-2 text-base text-slate-600">{currentNote.coverSubtitle}</p>
                    <div className="mt-4 text-xs text-slate-500">
                      {SUBJECTS.find((s) => s.id === currentNote.subjectId)?.name} ·{' '}
                      {currentNote.style.replace(/_/g, ' ')} · Updated{' '}
                      {new Date(currentNote.updatedAt).toLocaleDateString()}
                    </div>
                  </header>

                  {/* Objectives */}
                  {currentNote.learningObjectives.length > 0 && (
                    <section className="mt-8">
                      <h2 className="font-display text-lg font-semibold text-slate-900">Learning Objectives</h2>
                      <ul className="mt-2.5 list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-700">
                        {currentNote.learningObjectives.map((obj, idx) => (
                          <li key={idx}>{obj}</li>
                        ))}
                      </ul>
                    </section>
                  )}

                  {/* Auto Table of Contents */}
                  <nav className="mt-8 rounded-lg border border-slate-200 bg-slate-50 p-5">
                    <h2 className="font-display text-base font-semibold text-slate-900">Table of Contents</h2>
                    <ul className="mt-2 space-y-1.5 text-sm text-teal-800">
                      {currentNote.sections.map((sec) => (
                        <li key={sec.id}>
                          <a href={`#note-sec-${sec.id}`} className="hover:underline">
                            {sec.heading}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </nav>

                  {/* Content Chapters */}
                  <div className="mt-9 space-y-8">
                    {currentNote.sections.map((sec) => (
                      <section id={`note-sec-${sec.id}`} key={sec.id} className="space-y-3">
                        <h2 className="border-b border-slate-200 pb-1.5 font-display text-2xl font-semibold text-slate-900">
                          {sec.heading}
                        </h2>
                        {sec.body && (
                          <p className="whitespace-pre-line text-sm leading-7 text-slate-800">{sec.body}</p>
                        )}
                        {sec.highlight && (
                          <div className="rounded-md border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-950">
                            <strong>Key Takeaway: </strong>
                            {sec.highlight}
                          </div>
                        )}
                        {sec.equations?.map((eq, i) => (
                          <div key={i} className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-center text-slate-900">
                            <MathFormula latex={eq} displayMode />
                          </div>
                        ))}
                        {sec.bullets && sec.bullets.length > 0 && (
                          <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-800">
                            {sec.bullets.map((b, i) => (
                              <li key={i}>{b}</li>
                            ))}
                          </ul>
                        )}
                        {sec.table && sec.table.headers.length > 0 && (
                          <div className="overflow-x-auto pt-1">
                            <table className="w-full border-collapse text-left text-sm">
                              <thead>
                                <tr className="bg-slate-100">
                                  {sec.table.headers.map((h, i) => (
                                    <th key={i} className="border border-slate-300 px-3 py-2 font-semibold text-slate-900">
                                      {h}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {sec.table.rows.map((r, rIdx) => (
                                  <tr key={rIdx}>
                                    {r.map((cell, cIdx) => (
                                      <td key={cIdx} className="border border-slate-300 px-3 py-2 text-slate-800">
                                        {cell}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </section>
                    ))}
                  </div>

                  {currentNote.referencesNote && (
                    <section className="mt-10 border-t border-slate-200 pt-5">
                      <h2 className="font-display text-lg font-semibold text-slate-900">Suggested Further Study</h2>
                      <p className="mt-1.5 text-sm text-slate-600">{currentNote.referencesNote}</p>
                    </section>
                  )}
                </article>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
