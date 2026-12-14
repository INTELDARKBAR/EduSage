import { Play, Pause, Square, Volume2, VolumeX, Mic, Radio } from 'lucide-react';
import type { ClassroomState } from '../../types/edusage';

interface ProfessorStageProps {
  professorName: string;
  subjectName: string;
  classroomState: ClassroomState;
  spokenText: string;
  pendingQuestion?: string;
  speechSupported: boolean;
  autoSpeak: boolean;
  isSpeechPaused: boolean;
  speechRate: number;
  speechVolume: number;
  speechNotice?: string | null;
  voices: SpeechSynthesisVoice[];
  selectedVoiceName: string;
  onAutoSpeakToggle: () => void;
  onSpeechRateChange: (rate: number) => void;
  onSpeechVolumeChange: (volume: number) => void;
  onVoiceChange: (name: string) => void;
  onReplaySpeech: () => void;
  onTestSpeaker: () => void;
  onTogglePauseSpeech: () => void;
  onStopSpeech: () => void;
}

const STATE_LABELS: Record<ClassroomState, { label: string; color: string }> = {
  idle: { label: 'Ready to teach', color: 'text-slate-600 dark:text-slate-300' },
  preparing: { label: 'Preparing lesson', color: 'text-amber-700 dark:text-amber-300' },
  speaking: { label: 'Speaking', color: 'text-teal-700 dark:text-teal-300' },
  listening: { label: 'Listening to you', color: 'text-sky-700 dark:text-sky-300' },
  processing: { label: 'Thinking through response', color: 'text-amber-700 dark:text-amber-300' },
  writing: { label: 'Writing on board', color: 'text-teal-700 dark:text-teal-300' },
  waiting_answer: { label: 'Waiting for your answer', color: 'text-sky-700 dark:text-sky-300' },
  assessment: { label: 'Checking understanding', color: 'text-indigo-700 dark:text-indigo-300' },
  paused: { label: 'Lesson paused', color: 'text-slate-600 dark:text-slate-400' },
  completed: { label: 'Section completed', color: 'text-emerald-700 dark:text-emerald-300' },
};

export function ProfessorStage({
  professorName,
  subjectName,
  classroomState,
  spokenText,
  pendingQuestion,
  speechSupported,
  autoSpeak,
  isSpeechPaused,
  speechRate,
  speechVolume,
  speechNotice,
  voices,
  selectedVoiceName,
  onAutoSpeakToggle,
  onSpeechRateChange,
  onSpeechVolumeChange,
  onVoiceChange,
  onReplaySpeech,
  onTestSpeaker,
  onTogglePauseSpeech,
  onStopSpeech,
}: ProfessorStageProps) {
  const status = STATE_LABELS[classroomState];
  const isSpeaking = classroomState === 'speaking';

  return (
    <aside
      aria-label="Professor Stage"
      className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131c24]"
    >
      {/* Professor Portrait & Live State */}
      <div className="flex items-center gap-3.5">
        <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
          <img
            src="/src/assets/images/professor_avatar_portrait_1797218630362.jpg"
            alt={professorName}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-top"
          />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            {professorName}
          </h3>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
            <span>{subjectName}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-medium ${status.color}`}>{status.label}</span>
          </div>

          {isSpeaking && (
            <div className="mt-2 flex h-4 items-center gap-1" aria-hidden="true">
              {[0, 120, 240, 80, 180].map((delay, i) => (
                <span
                  key={i}
                  className="voice-bar h-3.5 w-1 rounded-full bg-teal-600 dark:bg-teal-400"
                  style={{ animationDelay: `${delay}ms` }}
                />
              ))}
              <span className="ml-1.5 text-[11px] text-teal-700 dark:text-teal-300">Speaker active</span>
            </div>
          )}
          {classroomState === 'listening' && (
            <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 dark:text-sky-300">
              <Mic className="h-3.5 w-3.5" />
              Speak your question now
            </div>
          )}
        </div>
      </div>

      {/* Current Spoken Explanation */}
      <div className="border-t border-slate-200 pt-3.5 dark:border-slate-800">
        <div className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">Current Explanation</div>
        <p className="max-h-52 overflow-y-auto pr-1 pb-1 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
          {spokenText || 'Select a topic to begin the spoken walkthrough and progressive blackboard notes.'}
        </p>

        {pendingQuestion && (
          <div className="mt-3 rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs leading-relaxed text-sky-950 dark:border-sky-900/60 dark:bg-sky-950/35 dark:text-sky-100">
            <span className="font-semibold">Professor asks: </span>
            {pendingQuestion}
          </div>
        )}
      </div>

      {/* AI Speaker Output Controls (Browser Web Speech API) */}
      <div className="space-y-2.5 border-t border-slate-200 pt-3.5 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
            {autoSpeak && speechVolume > 0 ? (
              <Volume2 className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-slate-400" />
            )}
            AI Speaker
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onTestSpeaker}
              disabled={!speechSupported}
              className="rounded border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:border-teal-600 hover:text-teal-700 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:text-teal-300"
              title="Play a short speaker test"
            >
              Test
            </button>
            <button
              type="button"
              onClick={onAutoSpeakToggle}
              disabled={!speechSupported}
              aria-pressed={autoSpeak}
              className={`rounded border px-2 py-0.5 text-[11px] font-medium transition-colors disabled:opacity-50 ${
                autoSpeak
                  ? 'border-teal-600/40 bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:text-teal-200'
                  : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
              }`}
              title="Toggle automatic AI speaker output"
            >
              {autoSpeak ? 'Auto On' : 'Muted'}
            </button>
          </div>
        </div>

        {!speechSupported ? (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
            This browser does not support built-in speaker synthesis. Try Chrome, Edge, or Safari.
          </p>
        ) : (
          <>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onReplaySpeech}
                disabled={!spokenText.trim()}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors disabled:opacity-50 ${
                  isSpeaking
                    ? 'border-teal-700 bg-teal-700 text-white hover:bg-teal-800'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {isSpeaking ? <Radio className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isSpeaking ? 'Speaking' : 'Speak'}
              </button>
              <button
                type="button"
                onClick={onTogglePauseSpeech}
                disabled={!isSpeaking && !isSpeechPaused}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                {isSpeechPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                {isSpeechPaused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={onStopSpeech}
                disabled={!isSpeaking && !isSpeechPaused}
                aria-label="Stop speaking"
                className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Square className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-0.5">
              <label className="block">
                <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Volume</span>
                  <span className="font-mono tabular-nums">{Math.round(speechVolume * 100)}%</span>
                </div>
                <input
                  type="range"
                  aria-label="Speaker volume"
                  min="0"
                  max="1"
                  step="0.05"
                  value={speechVolume}
                  onChange={(e) => onSpeechVolumeChange(Number(e.target.value))}
                  className="w-full accent-teal-700 dark:accent-teal-400"
                />
              </label>

              <label className="block">
                <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Speed</span>
                  <span className="font-mono tabular-nums">{speechRate.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  aria-label="Speech speed"
                  min="0.7"
                  max="1.4"
                  step="0.1"
                  value={speechRate}
                  onChange={(e) => onSpeechRateChange(Number(e.target.value))}
                  className="w-full accent-teal-700 dark:accent-teal-400"
                />
              </label>
            </div>

            {voices.length > 0 && (
              <label className="block">
                <span className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                  Speaker Voice
                </span>
                <select
                  aria-label="Speaker voice"
                  value={selectedVoiceName}
                  onChange={(e) => onVoiceChange(e.target.value)}
                  className="w-full rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  <option value="">Auto (match lesson language)</option>
                  {voices.map((v) => (
                    <option key={`${v.name}-${v.lang}`} value={v.name}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              </label>
            )}

            {speechNotice && (
              <p
                role="status"
                className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
              >
                {speechNotice}
              </p>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
