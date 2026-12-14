import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, Calculator, Type, AlertCircle } from 'lucide-react';

interface CaptchaGateProps {
  onVerified: (passToken: string) => void;
}

type CaptchaMode = 'code' | 'math';

interface ChallengeData {
  challengeToken: string;
  svg: string;
  mode: CaptchaMode;
}

export function CaptchaGate({ onVerified }: CaptchaGateProps) {
  const [mode, setMode] = useState<CaptchaMode>('code');
  const [challenge, setChallenge] = useState<ChallengeData | null>(null);
  const [answer, setAnswer] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadChallenge = useCallback(async (targetMode: CaptchaMode, preserveError = false) => {
    setLoading(true);
    if (!preserveError) {
      setError(null);
    }
    setAnswer('');
    try {
      const res = await fetch(`/api/captcha/challenge?mode=${targetMode}`);
      const data = (await res.json()) as ChallengeData & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not load security check.');
      }
      setChallenge({ challengeToken: data.challengeToken, svg: data.svg, mode: data.mode });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load security check.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadChallenge(mode);
  }, [mode, loadChallenge]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge || !answer.trim()) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/captcha/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeToken: challenge.challengeToken,
          answer: answer.trim(),
          website: honeypot,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; passToken?: string; error?: string };
      if (!res.ok || !data.ok || !data.passToken) {
        setError(data.error || 'Incorrect code. Please try again.');
        void loadChallenge(mode, true);
        return;
      }
      onVerified(data.passToken);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed. Please retry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--canvas)] px-5 py-12 text-[var(--ink)]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-[#131c24] md:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="font-display text-2xl font-semibold leading-none text-slate-900 dark:text-slate-100">
              EduSage
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Quick human check before entering class
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Complete this quick verification to protect the classroom from automated bots and scraping. No account or login is required.
        </p>

        {/* Mode toggle: Visual code vs Math */}
        <div className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setMode('code')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors ${
              mode === 'code'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Type className="h-3.5 w-3.5" />
            Letter Code
          </button>
          <button
            type="button"
            onClick={() => setMode('math')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors ${
              mode === 'math'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Calculator className="h-3.5 w-3.5" />
            Quick Math
          </button>
        </div>

        {/* SVG Challenge Container */}
        <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-900/60">
          <div className="flex h-[68px] flex-1 items-center justify-center overflow-hidden rounded-md border border-slate-200/80 bg-[#f1f5f9] dark:border-slate-700/80 dark:bg-slate-800">
            {loading || !challenge ? (
              <span className="text-xs text-slate-500">Loading challenge…</span>
            ) : (
              <img
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(challenge.svg)}`}
                alt="Anti-bot verification challenge"
                className="h-[68px] w-full max-w-[260px] object-contain select-none"
                draggable={false}
              />
            )}
          </div>
          <button
            type="button"
            onClick={() => void loadChallenge(mode)}
            aria-label="Refresh verification challenge"
            title="New challenge"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-3">
          {/* Hidden honeypot field to catch automated bots */}
          <div className="hidden" aria-hidden="true">
            <label>
              Leave this field empty
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              {mode === 'code' ? 'Enter the 5 characters shown above' : 'Solve the arithmetic shown above'}
            </span>
            <input
              type="text"
              required
              autoComplete="off"
              autoFocus
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder={mode === 'code' ? 'e.g. K7M4P' : 'e.g. 18'}
              aria-label="Verification answer"
              className="w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm tracking-wider text-slate-900 placeholder:font-sans placeholder:tracking-normal focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </label>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900 dark:border-rose-900/60 dark:bg-rose-950/35 dark:text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || loading || !answer.trim()}
            className="w-full rounded-md bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-55"
          >
            {submitting ? 'Verifying…' : 'Verify & Enter EduSage'}
          </button>
        </form>
      </div>
    </div>
  );
}
