import { useMemo, useState } from 'react';
import { X, Sparkles, Plus, Code2, AlertCircle } from 'lucide-react';
import { aiClient } from '../../ai/AIClient';
import {
  buildSandboxedDiagramSrcDoc,
  extractHtmlSnippet,
  sanitizeDiagramHtml,
} from '../../ai/DiagramSanitizer';
import { buildHtmlDiagramPrompt } from '../../ai/PromptManager';
import type { LanguageCode } from '../../types/edusage';

interface HtmlDiagramStudioModalProps {
  open: boolean;
  subjectName: string;
  language: LanguageCode;
  onClose: () => void;
  onInsertDiagram: (html: string, label: string) => void;
}

const SAMPLE_HTML = `<svg viewBox="0 0 540 200" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
      <path d="M0,0 L8,4 L0,8 Z" fill="#f0c969" />
    </marker>
  </defs>
  <rect x="28" y="64" width="126" height="68" rx="8" fill="#1d353e" stroke="#7dd3fc" stroke-width="2" />
  <text x="91" y="94" text-anchor="middle" fill="#7dd3fc" font-size="14" font-weight="600">Input</text>
  <text x="91" y="114" text-anchor="middle" fill="#cbd5e1" font-size="11">Data / Energy</text>

  <line x1="154" y1="98" x2="202" y2="98" stroke="#f0c969" stroke-width="2.5" marker-end="url(#arrow)" />

  <rect x="208" y="54" width="128" height="88" rx="8" fill="#213942" stroke="#f0c969" stroke-width="2" />
  <text x="272" y="93" text-anchor="middle" fill="#f0c969" font-size="14" font-weight="600">Process</text>
  <text x="272" y="114" text-anchor="middle" fill="#e2e8f0" font-size="11">Mechanism</text>

  <line x1="336" y1="98" x2="384" y2="98" stroke="#f0c969" stroke-width="2.5" marker-end="url(#arrow)" />

  <rect x="390" y="64" width="122" height="68" rx="8" fill="#1d353e" stroke="#6ee7b7" stroke-width="2" />
  <text x="451" y="94" text-anchor="middle" fill="#6ee7b7" font-size="14" font-weight="600">Output</text>
  <text x="451" y="114" text-anchor="middle" fill="#cbd5e1" font-size="11">Observed Result</text>
</svg>`;

export function HtmlDiagramStudioModal({
  open,
  subjectName,
  language,
  onClose,
  onInsertDiagram,
}: HtmlDiagramStudioModalProps) {
  const [prompt, setPrompt] = useState('');
  const [label, setLabel] = useState('');
  const [htmlCode, setHtmlCode] = useState(SAMPLE_HTML);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [providerUsed, setProviderUsed] = useState<string | null>(null);

  const srcDoc = useMemo(
    () => buildSandboxedDiagramSrcDoc(htmlCode, label || 'Diagram Preview'),
    [htmlCode, label],
  );

  if (!open) return null;

  const handleGenerateWithAI = async () => {
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt) return;
    setGenerating(true);
    setError(null);
    setProviderUsed(null);

    try {
      const { system, user } = buildHtmlDiagramPrompt(cleanPrompt, subjectName, language);
      const res = await aiClient.sendTextRequest({
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        maxTokens: 6000,
      });
      const extracted = extractHtmlSnippet(res.text) ?? sanitizeDiagramHtml(res.text);
      if (!extracted.trim() || !/<(?:svg|div|table|section|figure)\b/i.test(extracted)) {
        throw new Error('AI did not return valid HTML/SVG diagram markup. Try describing it more specifically.');
      }
      setHtmlCode(sanitizeDiagramHtml(extracted));
      if (!label.trim()) setLabel(cleanPrompt.slice(0, 72));
      setProviderUsed(
        res.provider === 'kilo-backup'
          ? 'Kilo AI (backup)'
          : res.provider === 'ovh-backup'
            ? 'OVH AI (backup)'
            : res.provider === 'backup-pool'
              ? 'Backup AI pool'
              : res.provider === 'pollinations-fallback'
                ? 'Pollinations (fallback)'
                : 'Pollinations',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate HTML diagram right now.');
    } finally {
      setGenerating(false);
    }
  };

  const handleInsert = () => {
    const safe = sanitizeDiagramHtml(htmlCode);
    if (!safe.trim()) {
      setError('Paste or generate valid HTML/SVG diagram code first.');
      return;
    }
    onInsertDiagram(safe, label.trim() || prompt.trim() || 'Custom HTML/SVG Diagram');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Built-in HTML Diagram Builder"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#2b444d] bg-[#122126] text-[#e6eeec] shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#253c45] bg-[#0f1c20] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Code2 className="h-4.5 w-4.5 text-[#7dd3fc]" />
            <div>
              <h3 className="font-display text-lg font-semibold leading-none text-[#f3f6f4]">
                HTML Diagram Builder
              </h3>
              <p className="mt-1 text-xs text-[#9cb6be]">
                Generate diagrams with AI or paste HTML/SVG code to render accurately inside the blackboard.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close diagram builder"
            className="rounded-md border border-[#2f4d57] p-1.5 text-[#9cb6be] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* AI Prompt Row */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleGenerateWithAI();
                }
              }}
              placeholder="Describe a diagram (e.g. Right triangle Pythagoras theorem, Human heart valves, নিউটনের ২য় সূত্র)..."
              aria-label="Describe diagram to generate"
              className="h-10 min-w-[240px] flex-1 rounded-md border border-[#2f4d57] bg-[#0d191e] px-3 text-sm text-[#f3f6f4] placeholder:text-[#7896a0] focus:border-[#7dd3fc] focus:outline-none"
            />
            <button
              type="button"
              disabled={generating || !prompt.trim()}
              onClick={() => void handleGenerateWithAI()}
              className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#0f766e] px-4 text-xs font-medium text-white hover:bg-[#0d9488] disabled:opacity-55 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {generating ? 'Drawing…' : 'Generate with AI'}
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Label + Provider */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Diagram caption / title"
              aria-label="Diagram caption"
              className="h-9 min-w-[220px] flex-1 rounded-md border border-[#2f4d57] bg-[#0d191e] px-3 text-xs text-[#f3f6f4] placeholder:text-[#7896a0] focus:border-[#7dd3fc] focus:outline-none"
            />
            {providerUsed && (
              <span className="text-[11px] text-[#9cb6be]">Generated via {providerUsed}</span>
            )}
            <button
              type="button"
              onClick={() => setHtmlCode(SAMPLE_HTML)}
              className="rounded border border-[#2f4d57] px-2.5 py-1.5 text-[11px] text-[#b3c7cc] hover:text-white"
            >
              Load Sample SVG
            </button>
          </div>

          {/* Side-by-side Code Editor & Sandboxed Live Preview */}
          <div className="grid gap-3 md:grid-cols-2">
            <div className="flex flex-col">
              <span className="mb-1.5 text-[11px] font-medium text-[#9cb6be]">HTML / SVG Code</span>
              <textarea
                aria-label="HTML or SVG source code"
                value={htmlCode}
                onChange={(e) => setHtmlCode(e.target.value)}
                spellCheck={false}
                className="min-h-[260px] flex-1 rounded-lg border border-[#2f4d57] bg-[#0d191e] p-3 font-mono text-xs leading-relaxed text-[#e2ecea] focus:border-[#7dd3fc] focus:outline-none"
              />
            </div>

            <div className="flex flex-col">
              <span className="mb-1.5 text-[11px] font-medium text-[#9cb6be]">
                Live Sandboxed Preview (offline, scripts blocked)
              </span>
              <div className="flex-1 overflow-hidden rounded-lg border border-[#2f4d57] bg-[#132328]">
                <iframe
                  title="HTML diagram live preview"
                  sandbox=""
                  referrerPolicy="no-referrer"
                  srcDoc={srcDoc}
                  className="block h-full min-h-[260px] w-full border-0 bg-[#132328]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[#253c45] bg-[#0f1c20] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[#2f4d57] px-4 py-2 text-xs font-medium text-[#b3c7cc] hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleInsert}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0f766e] px-4 py-2 text-xs font-medium text-white hover:bg-[#0d9488]"
          >
            <Plus className="h-3.5 w-3.5" />
            Insert onto Blackboard
          </button>
        </div>
      </div>
    </div>
  );
}
