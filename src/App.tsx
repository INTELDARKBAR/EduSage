import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import {
  type AcademicSubjectId,
  type ExamAttempt,
  type FlashcardItem,
  type LessonRecord,
  type StudentProfile,
  type StudyNoteDocument,
  type StudyTask,
  type TeachingModeId,
} from './types/edusage';
import { createSeedData, eduSageDB, loadProfile, saveProfile } from './storage/EduSageDB';
import { createBoardActions } from './ai/BoardCommandEngine';
import {
  buildInstantBetaBlockerStarterLesson,
  buildInstantNewtonStarterLesson,
} from './ai/TeachingEngine';
import { aiClient } from './ai/AIClient';
import { CaptchaGate } from './components/Common/CaptchaGate';
import { ErrorBoundary } from './components/Common/ErrorBoundary';
import { DashboardView } from './components/Dashboard/DashboardView';
import { ClassroomView } from './components/Classroom/ClassroomView';
import { ExamView } from './components/Quiz/ExamView';
import { NotesWorkspace } from './components/NotesEditor/NotesWorkspace';
import { PlannerView } from './components/Planner/PlannerView';

type AppTab = 'dashboard' | 'classroom' | 'exam' | 'notes' | 'planner';

const NAV_ITEMS: { id: AppTab; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'classroom', label: 'Classroom' },
  { id: 'exam', label: 'Exams' },
  { id: 'notes', label: 'Notes' },
  { id: 'planner', label: 'Planner' },
];

export default function App() {
  const [tab, setTab] = useState<AppTab>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'classroom' : 'dashboard';
  });
  const [profile, setProfile] = useState<StudentProfile>(() => loadProfile());
  const [lessons, setLessons] = useState<LessonRecord[]>([]);
  const [notes, setNotes] = useState<StudyNoteDocument[]>([]);
  const [exams, setExams] = useState<ExamAttempt[]>([]);
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [captchaPass, setCaptchaPass] = useState<string | null>(null);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (profile.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [profile.theme]);

  // Hydrate IndexedDB on boot (with deterministic seed on first visit)
  useEffect(() => {
    let mounted = true;
    async function hydrate() {
      const [dbLessons, dbNotes, dbExams, dbCards, dbTasks] = await Promise.all([
        eduSageDB.getLessons(),
        eduSageDB.getNotes(),
        eduSageDB.getExams(),
        eduSageDB.getFlashcards(),
        eduSageDB.getTasks(),
      ]);

      if (!mounted) return;

      if (dbLessons.length === 0) {
        const seed = createSeedData();
        setLessons(seed.lessons);
        setNotes(seed.notes);
        setFlashcards(seed.flashcards);
        setTasks(seed.tasks);
        setActiveLessonId(seed.lessons[0]?.id ?? null);
        setActiveNoteId(seed.notes[0]?.id ?? null);
        await Promise.all([
          ...seed.lessons.map((l) => eduSageDB.saveLesson(l)),
          ...seed.notes.map((n) => eduSageDB.saveNote(n)),
          ...seed.flashcards.map((c) => eduSageDB.saveFlashcard(c)),
          ...seed.tasks.map((t) => eduSageDB.saveTask(t)),
        ]);
      } else {
        setLessons(dbLessons);
        setNotes(dbNotes);
        setExams(dbExams);
        setFlashcards(dbCards);
        setTasks(dbTasks);
        setActiveLessonId(dbLessons[0]?.id ?? null);
        setActiveNoteId(dbNotes[0]?.id ?? null);
      }
    }
    void hydrate();
    return () => {
      mounted = false;
    };
  }, []);

  const updateProfile = (patch: Partial<StudentProfile>) => {
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      saveProfile(next);
      return next;
    });
  };

  const saveLesson = (lesson: LessonRecord) => {
    setLessons((prev) => {
      const exists = prev.some((l) => l.id === lesson.id);
      return exists ? prev.map((l) => (l.id === lesson.id ? lesson : l)) : [lesson, ...prev];
    });
    setActiveLessonId(lesson.id);
    void eduSageDB.saveLesson(lesson);
  };

  const saveNote = (note: StudyNoteDocument) => {
    setNotes((prev) => {
      const exists = prev.some((n) => n.id === note.id);
      return exists ? prev.map((n) => (n.id === note.id ? note : n)) : [note, ...prev];
    });
    setActiveNoteId(note.id);
    void eduSageDB.saveNote(note);
  };

  const deleteNote = (noteId: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
    if (activeNoteId === noteId) setActiveNoteId(null);
    void eduSageDB.deleteNote(noteId);
  };

  const saveAttempt = (attempt: ExamAttempt) => {
    setExams((prev) => [...prev, attempt]);
    void eduSageDB.saveExam(attempt);
  };

  const saveTask = (task: StudyTask) => {
    setTasks((prev) => {
      const exists = prev.some((t) => t.id === task.id);
      return exists ? prev.map((t) => (t.id === task.id ? task : t)) : [task, ...prev];
    });
    void eduSageDB.saveTask(task);
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    void eduSageDB.deleteTask(id);
  };

  const saveFlashcard = (card: FlashcardItem) => {
    setFlashcards((prev) => {
      const exists = prev.some((c) => c.id === card.id);
      return exists ? prev.map((c) => (c.id === card.id ? card : c)) : [card, ...prev];
    });
    void eduSageDB.saveFlashcard(card);
  };

  const deleteFlashcard = (id: string) => {
    setFlashcards((prev) => prev.filter((c) => c.id !== id));
    void eduSageDB.deleteFlashcard(id);
  };

  const handleStartLesson = (subjectId: AcademicSubjectId, topic: string, mode: TeachingModeId) => {
    const isNewton = topic.toLowerCase().includes('newton');
    const isBeta = topic.toLowerCase().includes('beta blocker');
    const instantStarter = isNewton
      ? buildInstantNewtonStarterLesson()
      : isBeta
        ? buildInstantBetaBlockerStarterLesson()
        : null;

    const newLesson: LessonRecord = {
      id: `lesson-${Date.now()}`,
      subjectId,
      topic,
      title: instantStarter?.lessonTitle ?? topic,
      mode,
      language: profile.preferredLanguage,
      startedAt: Date.now(),
      updatedAt: Date.now(),
      completed: false,
      progressPercent: instantStarter ? 25 : 0,
      boardActions: instantStarter
        ? createBoardActions(instantStarter.actions, instantStarter.sectionTitle)
        : [],
      transcript: instantStarter
        ? [
            {
              id: `tr-init-${Date.now()}`,
              role: 'teacher',
              text: instantStarter.spokenText,
              timestamp: Date.now(),
            },
          ]
        : [],
      questionsAsked: instantStarter?.questionForStudent ? 1 : 0,
      correctAnswers: 0,
      incorrectAnswers: 0,
      misconceptions: [],
      difficultConcepts: [],
      completedSections: instantStarter?.sectionTitle ? [instantStarter.sectionTitle] : [],
    };
    saveLesson(newLesson);
    setTab('classroom');
  };

  const activeLesson = lessons.find((l) => l.id === activeLessonId) ?? lessons[0] ?? null;
  const activeNote = notes.find((n) => n.id === activeNoteId) ?? notes[0] ?? null;

  if (!captchaPass) {
    return (
      <CaptchaGate
        onVerified={(token) => {
          aiClient.setCaptchaPassToken(token);
          setCaptchaPass(token);
        }}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--canvas)] text-[var(--ink)]">
      {/* Clean 3-zone Top Navigation Bar */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-[#0f171f]/95">
        <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-8 px-5 py-3.5 md:px-7">
          <button
            type="button"
            onClick={() => setTab('dashboard')}
            className="font-display text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            EduSage
          </button>

          <nav aria-label="Primary navigation" className="hidden items-center gap-6 md:flex">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  tab === item.id
                    ? 'text-teal-700 underline underline-offset-8 decoration-2 dark:text-teal-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => updateProfile({ theme: profile.theme === 'dark' ? 'light' : 'dark' })}
              aria-label={profile.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="rounded-md border border-slate-200 p-2 text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:text-white"
            >
              {profile.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setTab('classroom')}
              className="rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              Start Lesson
            </button>
          </div>
        </div>

        {/* Compact mobile navigation row */}
        <nav
          aria-label="Mobile navigation"
          className="flex items-center gap-4 overflow-x-auto border-t border-slate-100 px-5 py-2 md:hidden dark:border-slate-800"
        >
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                tab === item.id
                  ? 'text-teal-700 underline underline-offset-4 dark:text-teal-400'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-[1380px] flex-1 px-5 py-6 md:px-7">
        <ErrorBoundary>
          {tab === 'dashboard' && (
            <DashboardView
              profile={profile}
              lessons={lessons}
              notes={notes}
              exams={exams}
              tasks={tasks}
              onUpdateProfile={updateProfile}
              onStartLesson={handleStartLesson}
              onResumeLesson={(l) => {
                setActiveLessonId(l.id);
                setTab('classroom');
              }}
              onToggleBookmark={(id) => {
                const target = lessons.find((l) => l.id === id);
                if (target) saveLesson({ ...target, bookmarked: !target.bookmarked });
              }}
              onOpenNote={(n) => {
                setActiveNoteId(n.id);
                setTab('notes');
              }}
              onToggleTask={(id) => {
                const target = tasks.find((t) => t.id === id);
                if (target) saveTask({ ...target, completed: !target.completed });
              }}
              onNavigateTab={(next) => setTab(next)}
            />
          )}

          {tab === 'classroom' && (
            <ClassroomView
              lesson={activeLesson}
              profile={profile}
              onUpdateProfile={updateProfile}
              onSaveLesson={saveLesson}
              onOpenNotesForLesson={(l) => {
                setActiveLessonId(l.id);
                setTab('notes');
              }}
              onStartNewLesson={handleStartLesson}
            />
          )}

          {tab === 'exam' && (
            <ExamView profile={profile} attempts={exams} onSaveAttempt={saveAttempt} />
          )}

          {tab === 'notes' && (
            <NotesWorkspace
              lessons={lessons}
              notes={notes}
              activeNote={activeNote}
              sourceLesson={activeLesson}
              onSelectNote={(n) => setActiveNoteId(n.id)}
              onSaveNote={saveNote}
              onDeleteNote={deleteNote}
            />
          )}

          {tab === 'planner' && (
            <PlannerView
              tasks={tasks}
              flashcards={flashcards}
              onSaveTask={saveTask}
              onDeleteTask={deleteTask}
              onSaveFlashcard={saveFlashcard}
              onDeleteFlashcard={deleteFlashcard}
            />
          )}
        </ErrorBoundary>
      </main>

      <footer className="no-print border-t border-slate-200 bg-white/60 py-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-[#0f171f]/60 dark:text-slate-400">
        EduSage Virtual Classroom · Pollinations AI endpoints · Web Speech API · Built-in anti-bot check · Local IndexedDB storage
      </footer>
    </div>
  );
}
