import { useMemo, useState } from 'react';
import { Code2, Eye, Copy, Check, Download, Sparkles } from 'lucide-react';
import { buildSandboxedDiagramSrcDoc, sanitizeDiagramHtml } from '../../ai/DiagramSanitizer';

interface HtmlDiagramCardProps {
  html: string;
  label?: string;
  onUpdateHtml?: (nextHtml: string) => void;
  onRequestFix?: (currentHtml: string, label?: string) => void;
}

const HEIGHT_PRESETS = [
  { key: 'S', px: 250, title: 'Compact height' },
  { key: 'M', px: 340, title: 'Standard height' },
  { key: 'L', px: 460, title: 'Tall height' },
] as const;

export function HtmlDiagramCard({ html, label, onUpdateHtml, onRequestFix }: HtmlDiagramCardProps) {
  const [viewMode, setViewMode] = useState<'preview' | 'code'>('preview');
  const [draft, setDraft] = useState(html);
  const [heightIdx, setHeightIdx] = useState<0 | 1 | 2>(1);
  const [copied, setCopied] = useState(false);

  const activeHtml = viewMode === 'code' ? draft : html;
  const srcDoc = useMemo(
    () => buildSandboxedDiagramSrcDoc(activeHtml, label || 'EduSage HTML Diagram'),
    [activeHtml, label],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(html);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleDownload = () => {
    const doc = buildSandboxedDiagramSrcDoc(html, label || 'edusage-diagram');
    const blob = new Blob([doc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(label || 'edusage-diagram').toLowerCase().replace(/[^a-z0-9]+/gi, '-').slice(0, 48) || 'diagram'}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApplyEdit = () => {
    const sanitized = sanitizeDiagramHtml(draft);
    onUpdateHtml?.(sanitized);
    setViewMode('preview');
  };

  return (
    <figure className="my-3 overflow-hidden rounded-lg border border-[#2b444d] bg-[#132328]">
      {/* Compact diagram header & tools */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#253c45] bg-[#0f1d22] px-3 py-1.5 text-[11px] text-[#9cb6be]">
        <span className="truncate font-medium text-[#dbe7e4]">
          {label || 'Custom HTML/SVG Diagram'}
        </span>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setDraft(html);
              setViewMode(viewMode === 'preview' ? 'code' : 'preview');
            }}
            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] transition-colors ${
              viewMode === 'code'
                ? 'border-[#7dd3fc] bg-[#1a3440] text-[#7dd3fc]'
                : 'border-[#2f4d57] text-[#b3c7cc] hover:bg-[#1a3037] hover:text-white'
            }`}
          >
            {viewMode === 'preview' ? <Code2 className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
            {viewMode === 'preview' ? 'HTML' : 'Preview'}
          </button>

          {viewMode === 'preview' && (
            <div className="hidden items-center overflow-hidden rounded border border-[#2f4d57] sm:flex">
              {HEIGHT_PRESETS.map((p, idx) => (
                <button
                  key={p.key}
                  type="button"
                  title={p.title}
                  onClick={() => setHeightIdx(idx as 0 | 1 | 2)}
                  className={`px-1.5 py-0.5 text-[10px] font-mono ${
                    heightIdx === idx
                      ? 'bg-[#213942] text-[#f0c969]'
                      : 'text-[#9cb6be] hover:text-white'
                  }`}
                >
                  {p.key}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleCopy()}
            title="Copy diagram HTML"
            aria-label="Copy diagram HTML"
            className="inline-flex items-center gap-1 rounded border border-[#2f4d57] px-1.5 py-0.5 text-[#b3c7cc] hover:bg-[#1a3037] hover:text-white"
          >
            {copied ? <Check className="h-3 w-3 text-[#6ee7b7]" /> : <Copy className="h-3 w-3" />}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            title="Download HTML diagram"
            aria-label="Download HTML diagram"
            className="inline-flex items-center gap-1 rounded border border-[#2f4d57] px-1.5 py-0.5 text-[#b3c7cc] hover:bg-[#1a3037] hover:text-white"
          >
            <Download className="h-3 w-3" />
          </button>

          {onRequestFix && (
            <button
              type="button"
              onClick={() => onRequestFix(html, label)}
              className="inline-flex items-center gap-1 rounded border border-[#f0c969]/40 bg-[#2a3322]/40 px-2 py-0.5 text-[11px] font-medium text-[#f0c969] hover:bg-[#35402a]/60"
              title="Ask AI to redraw or fix this diagram"
            >
              <Sparkles className="h-3 w-3" />
              Fix
            </button>
          )}
        </div>
      </div>

      {/* Sandboxed offline preview iframe (zero JS, zero network, zero same-origin) */}
      {viewMode === 'preview' ? (
        <iframe
          title={label || 'Sandboxed HTML diagram'}
          sandbox=""
          referrerPolicy="no-referrer"
          srcDoc={srcDoc}
          style={{ height: `${HEIGHT_PRESETS[heightIdx].px}px` }}
          className="block w-full border-0 bg-[#132328]"
        />
      ) : (
        <div className="space-y-2 p-3">
          <textarea
            aria-label="Diagram HTML code"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={8}
            spellCheck={false}
            className="w-full rounded-md border border-[#2f4d57] bg-[#0d191e] p-2.5 font-mono text-xs leading-relaxed text-[#e2ecea] focus:border-[#7dd3fc] focus:outline-none"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-[#8ba7b0]">
              Scripts &amp; external requests are stripped automatically for safe offline rendering.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className="rounded border border-[#2f4d57] px-2.5 py-1 text-xs text-[#b3c7cc] hover:text-white"
              >
                Cancel
              </button>
              {onUpdateHtml && (
                <button
                  type="button"
                  onClick={handleApplyEdit}
                  className="rounded bg-[#0f766e] px-3 py-1 text-xs font-medium text-white hover:bg-[#0d9488]"
                >
                  Apply Changes
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </figure>
  );
}
