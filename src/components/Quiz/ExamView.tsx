import { useState } from 'react';
import { Mic, CheckCircle2, XCircle, Volume2 } from 'lucide-react';
import {
  SUBJECTS,
  type AcademicSubjectId,
  type ExamAttempt,
  type ExamQuestion,
  type QuestionKind,
  type StudentProfile,
} from '../../types/edusage';
import {
  evaluateExamAttempt,
  generateExamQuestions,
  gradeObjectiveOrShortAnswer,
} from '../../assessment/ExamEngine';
import { voiceController } from '../../voice/VoiceController';

interface ExamViewProps {
  profile: StudentProfile;
  attempts: ExamAttempt[];
  onSaveAttempt: (attempt: ExamAttempt) => void;
}

const QUESTION_KINDS: { id: QuestionKind; label: string }[] = [
  { id: 'mcq', label: 'MCQ' },
  { id: 'true_false', label: 'True / False' },
  { id: 'fill_blank', label: 'Fill in blank' },
  { id: 'short_answer', label: 'Short answer' },
  { id: 'numerical', label: 'Numerical' },
  { id: 'clinical_case', label: 'Clinical case' },
  { id: 'oral', label: 'Oral exam' },
];

export function ExamView({ profile, attempts, onSaveAttempt }: ExamViewProps) {
  const [subjectId, setSubjectId] = useState<AcademicSubjectId>('physics');
  const [topic, setTopic] = useState("Newton's laws of motion");
  const [count, setCount] = useState(5);
  const [selectedKinds, setSelectedKinds] = useState<QuestionKind[]>(['mcq', 'true_false', 'short_answer']);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string | number[]>>({});
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<ExamAttempt | null>(null);
  const [listeningId, setListeningId] = useState<string | null>(null);

  const toggleKind = (kind: QuestionKind) => {
    setSelectedKinds((prev) =>
      prev.includes(kind) ? (prev.length > 1 ? prev.filter((k) => k !== kind) : prev) : [...prev, kind],
    );
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setLoading(true);
    setErrorMsg(null);
    setLatestResult(null);
    setAnswers({});

    try {
      const qs = await generateExamQuestions({
        subjectId,
        topic: topic.trim(),
        count,
        language: profile.preferredLanguage,
        kinds: selectedKinds,
      });
      setQuestions(qs);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate examination.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitExam = () => {
    const attempt = evaluateExamAttempt({
      subjectId,
      topic: topic.trim(),
      questions,
      answers,
    });
    setLatestResult(attempt);
    onSaveAttempt(attempt);
  };

  const handleOralRecord = (qId: string) => {
    if (listeningId === qId) {
      voiceController.recognition.stop();
      setListeningId(null);
      return;
    }
    setListeningId(qId);
    voiceController.interruptAndListen(profile.preferredLanguage, {
      onFinal: (text) => {
        setAnswers((prev) => ({ ...prev, [qId]: text }));
        setListeningId(null);
      },
      onError: (msg) => {
        setErrorMsg(msg);
        setListeningId(null);
      },
      onEnd: () => setListeningId(null),
    });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#131c24]">
        <h1 className="font-display text-3xl font-semibold text-slate-900 dark:text-slate-100">
          Interactive Examination Hall
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Generate custom MCQs, clinical cases, numerical problems, written responses, or spoken oral exams graded honestly against the expected answer criteria.
        </p>

        <form onSubmit={(e) => void handleGenerate(e)} className="mt-5 space-y-4">
          <div className="grid gap-3 md:grid-cols-[190px_1fr_90px_auto]">
            <select
              aria-label="Exam subject"
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value as AcademicSubjectId)}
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
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Exam topic"
              aria-label="Exam topic"
              className="rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <input
              type="number"
              min={2}
              max={12}
              value={count}
              onChange={(e) => setCount(Math.max(2, Math.min(12, Number(e.target.value) || 5)))}
              aria-label="Number of questions"
              className="rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-md bg-teal-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap"
            >
              {loading ? 'Generating…' : 'Generate Exam'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500">Formats:</span>
            {QUESTION_KINDS.map((k) => {
              const active = selectedKinds.includes(k.id);
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => toggleKind(k.id)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'border-teal-600 bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:text-teal-200'
                      : 'border-slate-200 text-slate-600 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400'
                  }`}
                >
                  {k.label}
                </button>
              );
            })}
          </div>
        </form>

        {errorMsg && (
          <div className="mt-4 rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/35 dark:text-rose-200">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Active Questions */}
      {questions.length > 0 && (
        <div className="space-y-4">
          {questions.map((q, idx) => {
            const graded = latestResult ? gradeObjectiveOrShortAnswer(q, answers[q.id]) : null;
            return (
              <div
                key={q.id}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131c24]"
              >
                <div className="mb-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    Question {idx + 1} · {q.kind.replace(/_/g, ' ')} · {q.topicTag}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums">{q.marks} marks</span>
                    <button
                      type="button"
                      onClick={() =>
                        voiceController.speakTeacher(q.prompt, {
                          lang: profile.preferredLanguage,
                          rate: profile.speechRate,
                          volume: profile.speechVolume,
                          voiceName: profile.preferredVoiceName || undefined,
                        })
                      }
                      aria-label={`Read question ${idx + 1} aloud`}
                      className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-sm font-medium leading-relaxed text-slate-900 dark:text-slate-100">{q.prompt}</p>

                {q.options && q.options.length > 0 ? (
                  <div className="mt-3 space-y-2">
                    {q.options.map((opt) => (
                      <label
                        key={opt}
                        className="flex cursor-pointer items-center gap-2.5 rounded-md border border-slate-200 px-3 py-2 text-sm hover:border-teal-600 dark:border-slate-700"
                      >
                        <input
                          type="radio"
                          name={q.id}
                          checked={answers[q.id] === opt}
                          disabled={Boolean(latestResult)}
                          onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                          className="accent-teal-700"
                        />
                        <span className="text-slate-800 dark:text-slate-200">{opt}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <div className="mt-3 flex flex-col gap-2">
                    <textarea
                      rows={q.kind === 'long_answer' || q.kind === 'clinical_case' ? 4 : 2}
                      disabled={Boolean(latestResult)}
                      value={String(answers[q.id] ?? '')}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder={q.kind === 'oral' ? 'Click Record Oral Answer or type your response…' : 'Type your answer…'}
                      className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                    {q.kind === 'oral' && !latestResult && (
                      <button
                        type="button"
                        onClick={() => handleOralRecord(q.id)}
                        className="inline-flex w-fit items-center gap-1.5 rounded-md border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-medium text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200"
                      >
                        <Mic className="h-3.5 w-3.5" />
                        {listeningId === q.id ? 'Stop Recording' : 'Record Oral Answer'}
                      </button>
                    )}
                  </div>
                )}

                {graded && (
                  <div
                    className={`mt-3 rounded-md border px-3.5 py-2.5 text-xs ${
                      graded.isCorrect
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/35 dark:text-emerald-200'
                        : 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-900/50 dark:bg-rose-950/35 dark:text-rose-200'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold">
                      {graded.isCorrect ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                      {graded.earnedMarks}/{q.marks} marks · Model answer: {q.correctAnswer}
                    </div>
                    <p className="mt-1 leading-relaxed">{q.explanation}</p>
                  </div>
                )}
              </div>
            );
          })}

          {!latestResult ? (
            <button
              type="button"
              onClick={handleSubmitExam}
              className="rounded-md bg-teal-700 px-6 py-2.5 text-sm font-medium text-white hover:bg-teal-800"
            >
              Submit &amp; Grade Exam
            </button>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#131c24]">
              <h2 className="font-display text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                Score: {latestResult.score} / {latestResult.totalMarks}
              </h2>
              <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">{latestResult.feedbackSummary}</p>
              {latestResult.weakTopics.length > 0 && (
                <p className="mt-2 text-xs text-slate-500">
                  Weak areas to revise: {latestResult.weakTopics.join(', ')}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Attempt History */}
      {attempts.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#131c24]">
          <h2 className="mb-3 font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
            Assessment History
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-4">Topic</th>
                  <th className="py-2 pr-4">Score</th>
                  <th className="py-2 pr-4">Weak Areas</th>
                  <th className="py-2">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {[...attempts].reverse().map((a) => (
                  <tr key={a.id}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">{a.topic}</td>
                    <td className="py-2.5 pr-4">
                      {a.score}/{a.totalMarks} ({Math.round((a.score / Math.max(1, a.totalMarks)) * 100)}%)
                    </td>
                    <td className="py-2.5 pr-4 text-slate-500">{a.weakTopics.join(', ') || 'None'}</td>
                    <td className="py-2.5 text-slate-500">{new Date(a.createdAt).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
