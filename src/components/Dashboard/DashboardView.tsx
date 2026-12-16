import { useMemo, useState } from 'react';
import { ArrowRight, Bookmark, Check, Cookie, Search, Settings2, UserPlus } from 'lucide-react';
import {
  LANGUAGE_OPTIONS,
  SUBJECTS,
  TEACHING_MODES,
  type AcademicSubjectId,
  type ExamAttempt,
  type LessonRecord,
  type StudentProfile,
  type StudyNoteDocument,
  type StudyTask,
  type TeachingModeId,
} from '../../types/edusage';
import { getShortLearnerBadge, type LearnerCookieProfile } from '../../storage/LearnerCookie';

interface DashboardViewProps {
  profile: StudentProfile;
  lessons: LessonRecord[];
  notes: StudyNoteDocument[];
  exams: ExamAttempt[];
  tasks: StudyTask[];
  learnerId: string;
  knownLearners: LearnerCookieProfile[];
  lastLessonId?: string | null;
  onSwitchLearner: (learnerId: string) => void;
  onCreateNewLearner: () => void;
  onUpdateProfile: (patch: Partial<StudentProfile>) => void;
  onStartLesson: (subjectId: AcademicSubjectId, topic: string, mode: TeachingModeId) => void;
  onResumeLesson: (lesson: LessonRecord) => void;
  onToggleBookmark: (lessonId: string) => void;
  onOpenNote: (note: StudyNoteDocument) => void;
  onToggleTask: (taskId: string) => void;
  onNavigateTab: (tab: 'classroom' | 'exam' | 'notes' | 'planner') => void;
}

const CATEGORIES = ['All', 'Medical Sciences', 'Natural Sciences', 'Math & Computing', 'Humanities & Social'] as const;

export function DashboardView({
  profile,
  lessons,
  notes,
  exams,
  tasks,
  learnerId,
  knownLearners,
  lastLessonId,
  onSwitchLearner,
  onCreateNewLearner,
  onUpdateProfile,
  onStartLesson,
  onResumeLesson,
  onToggleBookmark,
  onOpenNote,
  onToggleTask,
  onNavigateTab,
}: DashboardViewProps) {
  const [selectedSubject, setSelectedSubject] = useState<AcademicSubjectId>('physics');
  const [topicInput, setTopicInput] = useState("Newton's laws of motion");
  const [categoryFilter, setCategoryFilter] = useState<(typeof CATEGORIES)[number]>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showProfilePanel, setShowProfilePanel] = useState(false);

  const filteredSubjects = useMemo(() => {
    return SUBJECTS.filter((s) => categoryFilter === 'All' || s.category === categoryFilter);
  }, [categoryFilter]);

  const recentLessons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...lessons]
      .sort((a, b) => {
        if (lastLessonId) {
          if (a.id === lastLessonId && b.id !== lastLessonId) return -1;
          if (b.id === lastLessonId && a.id !== lastLessonId) return 1;
        }
        return b.updatedAt - a.updatedAt;
      })
      .filter((l) => !q || l.title.toLowerCase().includes(q) || l.topic.toLowerCase().includes(q));
  }, [lessons, searchQuery, lastLessonId]);

  const weakTopics = useMemo(() => {
    const set = new Set<string>();
    lessons.forEach((l) => l.misconceptions.forEach((m) => set.add(m)));
    lessons.forEach((l) => l.difficultConcepts.forEach((c) => set.add(c)));
    exams.forEach((e) => e.weakTopics.forEach((w) => set.add(w)));
    return Array.from(set).slice(0, 6);
  }, [lessons, exams]);

  const goalPct = Math.min(100, Math.round((profile.studyMinutesToday / Math.max(10, profile.dailyGoalMinutes)) * 100));
  const completedCount = lessons.filter((l) => l.completed).length;

  return (
    <div className="space-y-8">
      {/* Editorial Hero Split */}
      <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-stretch">
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-7 dark:border-slate-800 dark:bg-[#131c24] md:p-9">
          <div>
            <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
              Welcome back, {profile.name} · {profile.academicLevel}
            </p>
            <h1 className="balance-text mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 md:text-4xl">
              Step into a living classroom, not a chat box.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Learn any university discipline with an AI professor who speaks aloud, writes equations and diagrams progressively on a digital chalkboard, evaluates your reasoning, and prepares downloadable academic notes.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const clean = topicInput.trim();
              if (!clean) return;
              onStartLesson(selectedSubject, clean, profile.preferredMode);
            }}
            className="mt-6 grid gap-2.5 sm:grid-cols-[175px_1fr_auto]"
          >
            <select
              aria-label="Choose subject"
              value={selectedSubject}
              onChange={(e) => {
                const id = e.target.value as AcademicSubjectId;
                setSelectedSubject(id);
                const def = SUBJECTS.find((s) => s.id === id);
                if (def) setTopicInput(def.starterTopic);
              }}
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
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              placeholder="Enter any topic to learn…"
              aria-label="Lesson topic"
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-teal-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap"
            >
              Enter Class
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            <button
              type="button"
              onClick={() => onStartLesson('physics', "Newton's laws of motion", 'standard')}
              className="hover:text-teal-700 hover:underline dark:hover:text-teal-300"
            >
              Physics: Newton&apos;s laws
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onStartLesson('pharmacology', 'Mechanism of action of beta blockers', 'clinical')}
              className="hover:text-teal-700 hover:underline dark:hover:text-teal-300"
            >
              Pharmacology: Beta blockers
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setShowProfilePanel((v) => !v)}
              className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Preferences
            </button>
          </div>
        </div>

        <div className="relative min-h-[260px] overflow-hidden rounded-xl border border-slate-200 bg-slate-900 dark:border-slate-800">
          <img
            src="/src/assets/images/dashboard_campus_hero_1797218629839.jpg"
            alt="Modern university library atrium with study desks"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-6 text-white">
            <p className="text-xs text-slate-200">Daily study goal</p>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="font-display text-2xl font-semibold tabular-nums">
                {profile.studyMinutesToday} / {profile.dailyGoalMinutes} min
              </span>
              <span className="font-mono text-xs tabular-nums text-teal-300">{goalPct}%</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/25">
              <div className="h-full bg-teal-400 transition-transform duration-300" style={{ width: `${goalPct}%` }} />
            </div>
          </div>
        </div>
      </section>

      {/* Profile Preferences Drawer (inline expandable) */}
      {showProfilePanel && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#131c24]">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
              Student Preferences
            </h2>
            <button
              type="button"
              onClick={() => setShowProfilePanel(false)}
              className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
            >
              Done
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Name
              <input
                type="text"
                value={profile.name}
                onChange={(e) => onUpdateProfile({ name: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Academic Level
              <select
                value={profile.academicLevel}
                onChange={(e) =>
                  onUpdateProfile({ academicLevel: e.target.value as StudentProfile['academicLevel'] })
                }
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option>High School</option>
                <option>Undergraduate</option>
                <option>Medical Student</option>
                <option>Postgraduate</option>
                <option>Self-Learner</option>
              </select>
            </label>
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Language
              <select
                value={profile.preferredLanguage}
                onChange={(e) =>
                  onUpdateProfile({ preferredLanguage: e.target.value as StudentProfile['preferredLanguage'] })
                }
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {LANGUAGE_OPTIONS.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Default Mode
              <select
                value={profile.preferredMode}
                onChange={(e) =>
                  onUpdateProfile({ preferredMode: e.target.value as StudentProfile['preferredMode'] })
                }
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {TEACHING_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Daily Goal (minutes)
              <input
                type="number"
                min={10}
                max={240}
                value={profile.dailyGoalMinutes}
                onChange={(e) => onUpdateProfile({ dailyGoalMinutes: Number(e.target.value) || 45 })}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </label>
          </div>
        </section>
      )}

      {/* Full-Width Key Progress Row */}
      <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[
          { label: 'Lessons Recorded', value: lessons.length, sub: `${completedCount} completed` },
          { label: 'Saved Study Notes', value: notes.length, sub: 'PDF, DOCX, HTML, MD' },
          { label: 'Exams Taken', value: exams.length, sub: exams[0] ? `Latest ${Math.round((exams[0].score / Math.max(1, exams[0].totalMarks)) * 100)}%` : 'Ready when you are' },
          { label: 'Open Study Tasks', value: tasks.filter((t) => !t.completed).length, sub: `${tasks.filter((t) => t.completed).length} done` },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-[#131c24]"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">{item.label}</div>
            <div className="mt-1 font-display text-2xl font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {item.value}
            </div>
            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{item.sub}</div>
          </div>
        ))}
      </section>

      {/* Continue Learning + Tasks & Weak Areas */}
      <section className="grid gap-6 lg:grid-cols-[1.4fr_0.9fr]">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
                Continue Learning
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span
                  data-testid="learner-cookie-badge"
                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-300"
                >
                  <Cookie className="h-3 w-3 text-teal-600 dark:text-teal-400" />
                  History saved for {getShortLearnerBadge(learnerId)}
                </span>
                {knownLearners.length > 1 && (
                  <select
                    aria-label="Switch saved learner cookie"
                    value={learnerId}
                    onChange={(e) => onSwitchLearner(e.target.value)}
                    className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {knownLearners.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={onCreateNewLearner}
                  className="inline-flex items-center gap-1 font-medium text-teal-700 hover:underline dark:text-teal-400"
                  title="Start a separate browser cookie history for a different person"
                >
                  <UserPlus className="h-3 w-3" />
                  New Person
                </button>
              </div>
            </div>
            <label className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search lessons…"
                aria-label="Search previous lessons"
                className="rounded-md border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-800 dark:border-slate-700 dark:bg-[#131c24] dark:text-slate-100"
              />
            </label>
          </div>

          <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#131c24]">
            {recentLessons.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">
                No personal history for cookie profile {getShortLearnerBadge(learnerId)} yet. Start a lesson above and it will be remembered for you.
              </p>
            ) : (
              recentLessons.map((l) => {
                const sub = SUBJECTS.find((s) => s.id === l.subjectId);
                const isLastVisited = Boolean(lastLessonId && l.id === lastLessonId);
                return (
                  <div key={l.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                    <div className="min-w-0 flex-1">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {sub?.name} · {l.mode} · {l.completed ? 'Completed' : `${l.progressPercent}%`}
                        {isLastVisited ? ' · Last opened' : ''}
                      </div>
                      <button
                        type="button"
                        onClick={() => onResumeLesson(l)}
                        className="mt-0.5 text-left font-display text-lg font-semibold text-slate-900 hover:text-teal-700 dark:text-slate-100 dark:hover:text-teal-400"
                      >
                        {l.title}
                      </button>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(l.id)}
                        aria-label={l.bookmarked ? `Remove bookmark on ${l.title}` : `Bookmark ${l.title}`}
                        className={`rounded-md border p-2 ${
                          l.bookmarked
                            ? 'border-amber-400 text-amber-600 dark:text-amber-400'
                            : 'border-slate-200 text-slate-400 hover:text-slate-700 dark:border-slate-700'
                        }`}
                      >
                        <Bookmark className="h-3.5 w-3.5" fill={l.bookmarked ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onResumeLesson(l)}
                        className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-teal-700 dark:hover:bg-teal-600 whitespace-nowrap"
                      >
                        Resume
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right rail: Tasks, Weak Areas & Saved Notes */}
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131c24]">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Upcoming Study Tasks
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('planner')}
                className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
              >
                Open planner
              </button>
            </div>
            <ul className="space-y-2.5">
              {tasks.slice(0, 4).map((t) => (
                <li key={t.id} className="flex items-start gap-2.5 text-sm">
                  <button
                    type="button"
                    onClick={() => onToggleTask(t.id)}
                    aria-label={t.completed ? `Mark "${t.title}" incomplete` : `Mark "${t.title}" complete`}
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                      t.completed
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {t.completed && <Check className="h-3 w-3" />}
                  </button>
                  <div className="min-w-0">
                    <span className={t.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}>
                      {t.title}
                    </span>
                    <div className="text-[11px] text-slate-500">{t.dueDate}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131c24]">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Topics to Reinforce
            </h3>
            {weakTopics.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">No weak areas flagged yet. Take a short quiz to diagnose gaps.</p>
            ) : (
              <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                {weakTopics.map((w) => (
                  <li key={w} className="flex items-center justify-between border-b border-slate-100 pb-1.5 last:border-0 dark:border-slate-800">
                    <span>{w}</span>
                    <button
                      type="button"
                      onClick={() => onStartLesson('general_knowledge', w, 'beginner')}
                      className="font-medium text-teal-700 hover:underline dark:text-teal-400 whitespace-nowrap"
                    >
                      Review
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {notes.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131c24]">
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Saved Study Notes
              </h3>
              <div className="mt-2.5 space-y-2">
                {notes.slice(0, 3).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => onOpenNote(n)}
                    className="block w-full rounded-md border border-slate-200 px-3 py-2 text-left text-xs hover:border-teal-600 dark:border-slate-700"
                  >
                    <div className="font-semibold text-slate-900 dark:text-slate-100">{n.title}</div>
                    <div className="text-slate-500">{n.style.replace(/_/g, ' ')}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* All 24 Academic Disciplines */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Academic Disciplines (24)
          </h2>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800/80">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {filteredSubjects.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onStartLesson(s.id, s.starterTopic, s.category === 'Medical Sciences' ? 'clinical' : profile.preferredMode)}
              className="group rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-teal-600 dark:border-slate-800 dark:bg-[#131c24] dark:hover:border-teal-500"
            >
              <div className="text-[11px] text-slate-500 dark:text-slate-400">{s.category}</div>
              <div className="mt-1 font-display text-lg font-semibold text-slate-900 group-hover:text-teal-700 dark:text-slate-100 dark:group-hover:text-teal-400">
                {s.name}
              </div>
              <div className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{s.starterTopic}</div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
