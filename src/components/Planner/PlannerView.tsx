import { useState } from 'react';
import { Check, Plus, RotateCw, Trash2 } from 'lucide-react';
import {
  SUBJECTS,
  type AcademicSubjectId,
  type FlashcardItem,
  type StudyTask,
} from '../../types/edusage';

interface PlannerViewProps {
  tasks: StudyTask[];
  flashcards: FlashcardItem[];
  onSaveTask: (task: StudyTask) => void;
  onDeleteTask: (id: string) => void;
  onSaveFlashcard: (card: FlashcardItem) => void;
  onDeleteFlashcard: (id: string) => void;
}

export function PlannerView({
  tasks,
  flashcards,
  onSaveTask,
  onDeleteTask,
  onSaveFlashcard,
  onDeleteFlashcard,
}: PlannerViewProps) {
  const [taskTitle, setTaskTitle] = useState('');
  const [taskSubject, setTaskSubject] = useState<AcademicSubjectId>('physics');
  const [taskDue, setTaskDue] = useState('Today');

  const [cardFront, setCardFront] = useState('');
  const [cardBack, setCardBack] = useState('');
  const [cardSubject, setCardSubject] = useState<AcademicSubjectId>('physics');
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onSaveTask({
      id: `task-${Date.now()}`,
      title: taskTitle.trim(),
      subjectId: taskSubject,
      dueDate: taskDue.trim() || 'This week',
      completed: false,
    });
    setTaskTitle('');
  };

  const handleAddCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cardFront.trim() || !cardBack.trim()) return;
    onSaveFlashcard({
      id: `fc-${Date.now()}`,
      subjectId: cardSubject,
      topic: SUBJECTS.find((s) => s.id === cardSubject)?.name ?? 'General',
      front: cardFront.trim(),
      back: cardBack.trim(),
      mastery: 1,
      nextReviewAt: Date.now(),
    });
    setCardFront('');
    setCardBack('');
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Study Planner Tasks */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#131c24]">
          <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Study Planner
          </h1>
          <p className="mt-1 text-xs text-slate-500">Organize daily revision goals and exam prep tasks.</p>

          <form onSubmit={handleAddTask} className="mt-4 space-y-2.5">
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Add a study task…"
              aria-label="New study task"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <div className="flex flex-wrap gap-2">
              <select
                value={taskSubject}
                onChange={(e) => setTaskSubject(e.target.value as AcademicSubjectId)}
                aria-label="Task subject"
                className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={taskDue}
                onChange={(e) => setTaskDue(e.target.value)}
                placeholder="Due (e.g. Today)"
                aria-label="Task due date"
                className="w-28 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-md bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
            </div>
          </form>

          <ul className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
            {tasks.map((t) => {
              const sub = SUBJECTS.find((s) => s.id === t.subjectId);
              return (
                <li key={t.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                  <div className="flex items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSaveTask({ ...t, completed: !t.completed })}
                      aria-label={t.completed ? `Uncheck ${t.title}` : `Complete ${t.title}`}
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        t.completed
                          ? 'border-teal-600 bg-teal-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {t.completed && <Check className="h-3 w-3" />}
                    </button>
                    <div>
                      <div className={t.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}>
                        {t.title}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {sub?.name} · {t.dueDate}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(t.id)}
                    aria-label={`Delete task ${t.title}`}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        {/* Create Flashcard */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#131c24]">
          <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Create Revision Card
          </h2>
          <p className="mt-1 text-xs text-slate-500">Build active-recall flashcards for spaced repetition.</p>

          <form onSubmit={handleAddCard} className="mt-4 space-y-2.5">
            <select
              value={cardSubject}
              onChange={(e) => setCardSubject(e.target.value as AcademicSubjectId)}
              aria-label="Flashcard subject"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <textarea
              rows={2}
              value={cardFront}
              onChange={(e) => setCardFront(e.target.value)}
              placeholder="Front (question or concept prompt)…"
              aria-label="Flashcard front"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <textarea
              rows={2}
              value={cardBack}
              onChange={(e) => setCardBack(e.target.value)}
              placeholder="Back (concise explanation or formula)…"
              aria-label="Flashcard back"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-4 py-2 text-xs font-medium text-white hover:bg-teal-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Save Flashcard
            </button>
          </form>
        </section>
      </div>

      {/* Flashcard Deck */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100">
          Revision Deck ({flashcards.length})
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {flashcards.map((card) => {
            const flipped = Boolean(flippedIds[card.id]);
            const sub = SUBJECTS.find((s) => s.id === card.subjectId);
            return (
              <div
                key={card.id}
                className="flex min-h-[190px] flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131c24]"
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {sub?.name} · Mastery {card.mastery}/5
                    </span>
                    <button
                      type="button"
                      onClick={() => onDeleteFlashcard(card.id)}
                      aria-label={`Delete flashcard ${card.front}`}
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100">
                    {flipped ? card.back : card.front}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setFlippedIds((prev) => ({ ...prev, [card.id]: !flipped }))}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
                  >
                    <RotateCw className="h-3.5 w-3.5" />
                    {flipped ? 'Show question' : 'Reveal answer'}
                  </button>
                  {flipped && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onSaveFlashcard({
                            ...card,
                            mastery: Math.max(0, card.mastery - 1),
                            nextReviewAt: Date.now(),
                          })
                        }
                        className="rounded border border-amber-300 px-2 py-1 text-[11px] text-amber-700 dark:text-amber-300"
                      >
                        Again
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSaveFlashcard({
                            ...card,
                            mastery: Math.min(5, card.mastery + 1),
                            nextReviewAt: Date.now() + 86400000,
                          })
                        }
                        className="rounded border border-emerald-300 px-2 py-1 text-[11px] text-emerald-700 dark:text-emerald-300"
                      >
                        Good
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
