import { useEffect, useState } from 'react';
import { RefreshCw, Image as ImageIcon } from 'lucide-react';
import { loadImageWithFallback } from '../../ai/ImageGenerator';

interface PollinationsBoardImageProps {
  prompt: string;
  label?: string;
}

export function PollinationsBoardImage({ prompt, label }: PollinationsBoardImageProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attemptKey, setAttemptKey] = useState(0);

  useEffect(() => {
    let active = true;
    setStatus('loading');
    setSrc(null);

    loadImageWithFallback(prompt, { width: 768, height: 512 })
      .then((loadedSrc) => {
        if (!active) return;
        setSrc(loadedSrc);
        setStatus('ready');
      })
      .catch(() => {
        if (!active) return;
        setStatus('error');
      });

    return () => {
      active = false;
    };
  }, [prompt, attemptKey]);

  return (
    <figure className="my-3 rounded-lg border border-[#2b444d] bg-[#16272d] p-3">
      {status === 'loading' && (
        <div className="flex aspect-[3/2] w-full max-w-[460px] mx-auto flex-col items-center justify-center gap-2 rounded bg-[#1d3239] text-xs text-[#b3c7cc]">
          <ImageIcon className="h-5 w-5 opacity-70" />
          <span>Generating educational illustration…</span>
        </div>
      )}
      {status === 'error' && (
        <div className="flex aspect-[3/2] w-full max-w-[460px] mx-auto flex-col items-center justify-center gap-3 rounded bg-[#1d3239] p-4 text-center text-xs text-[#b3c7cc]">
          <span>Could not load illustration from Pollinations right now.</span>
          <button
            type="button"
            onClick={() => setAttemptKey((k) => k + 1)}
            className="inline-flex items-center gap-1.5 rounded border border-[#3a5964] px-3 py-1.5 text-xs font-medium text-[#f3f6f4] hover:bg-[#27414a]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry image
          </button>
        </div>
      )}
      {status === 'ready' && src && (
        <img
          src={src}
          alt={label || prompt}
          referrerPolicy="no-referrer"
          className="mx-auto aspect-[3/2] w-full max-w-[480px] rounded object-cover"
        />
      )}
      {label && <figcaption className="mt-2 text-center text-xs text-[#b3c7cc]">{label}</figcaption>}
    </figure>
  );
}
