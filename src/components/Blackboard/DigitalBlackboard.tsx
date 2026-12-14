import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Pause,
  Play,
  Trash2,
  FileText,
  History,
  FastForward,
} from 'lucide-react';
import type { BoardAction } from '../../types/edusage';
import { MathFormula } from './MathFormula';
import { CoordinateGraphSVG, FlowchartSVG, ScientificDiagramSVG } from './ScientificDiagrams';
import { PollinationsBoardImage } from './PollinationsBoardImage';
import { summarizeBoardHistory } from '../../ai/BoardCommandEngine';

interface DigitalBlackboardProps {
  lessonTitle: string;
  subjectName: string;
  actions: BoardAction[];
  visibleCount: number;
  isWriting: boolean;
  isQueuePaused: boolean;
  imagesEnabled: boolean;
  onToggleQueuePause: () => void;
  onRevealAll: () => void;
  onClearBoard: () => void;
  onGenerateNotes: () => void;
}

const ACCENT_MAP: Record<string, string> = {
  default: 'text-[#f3f6f4]',
  gold: 'text-[#f0c969]',
  sky: 'text-[#7dd3fc]',
  mint: 'text-[#6ee7b7]',
  rose: 'text-[#fda4af]',
};

export function DigitalBlackboard({
  lessonTitle,
  subjectName,
  actions,
  visibleCount,
  isWriting,
  isQueuePaused,
  imagesEnabled,
  onToggleQueuePause,
  onRevealAll,
  onClearBoard,
  onGenerateNotes,
}: DigitalBlackboardProps) {
  const [zoom, setZoom] = useState(1);
  const [showHistory, setShowHistory] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const visibleActions = useMemo(
    () => actions.slice(0, visibleCount),
    [actions, visibleCount],
  );

  // Only show items after the most recent CLEAR_BOARD for active canvas view,
  // while keeping full lesson history accessible in the history drawer.
  const activeCanvasActions = useMemo(() => {
    let lastClear = -1;
    visibleActions.forEach((a, i) => {
      if (a.type === 'CLEAR_BOARD') lastClear = i;
    });
    return lastClear >= 0 ? visibleActions.slice(lastClear + 1) : visibleActions;
  }, [visibleActions]);

  const sections = useMemo(() => summarizeBoardHistory(actions), [actions]);

  useEffect(() => {
    if (isWriting && !isQueuePaused && endRef.current) {
      endRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [activeCanvasActions.length, isWriting, isQueuePaused]);

  const scrollToSection = (sectionName: string) => {
    const idx = actions.findIndex((a) => a.section === sectionName);
    if (idx >= 0) {
      const el = document.getElementById(`board-item-${actions[idx].id}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    setShowHistory(false);
  };

  return (
    <section
      aria-label="Digital Blackboard"
      data-testid="digital-blackboard"
      className="flex min-h-[380px] flex-1 flex-col overflow-hidden rounded-xl border border-[#2b444d] bg-[#122126] shadow-sm"
    >
      {/* Blackboard Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#253c45] bg-[#0f1c20] px-4 py-2.5 text-[#dbe7e4]">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-[#9cb6be]">
            <span className="truncate">{subjectName}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {Math.min(visibleCount, actions.length)}/{actions.length} steps
            </span>
            {isWriting && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#f0c969]">{isQueuePaused ? 'Paused' : 'Writing'}</span>
              </>
            )}
          </div>
          <h2 className="truncate font-display text-base font-semibold text-[#f3f6f4]">
            {lessonTitle || 'Digital Blackboard'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {actions.length > visibleCount && (
            <>
              <button
                type="button"
                onClick={onToggleQueuePause}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#2f4d57] px-2.5 py-1.5 text-xs font-medium text-[#e6f0ee] hover:bg-[#1a3037] whitespace-nowrap shrink-0"
                title={isQueuePaused ? 'Resume board updates' : 'Pause board updates'}
              >
                {isQueuePaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                {isQueuePaused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={onRevealAll}
                className="inline-flex items-center gap-1 rounded-md border border-[#2f4d57] px-2 py-1.5 text-xs text-[#b3c7cc] hover:bg-[#1a3037] hover:text-white whitespace-nowrap shrink-0"
                title="Show all queued board steps"
                aria-label="Show all queued board steps"
              >
                <FastForward className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.1).toFixed(1))))}
            className="rounded-md border border-[#2f4d57] p-1.5 text-[#b3c7cc] hover:bg-[#1a3037] hover:text-white"
            aria-label="Zoom out blackboard"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[40px] text-center font-mono text-[11px] tabular-nums text-[#b3c7cc]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.4, Number((z + 0.1).toFixed(1))))}
            className="rounded-md border border-[#2f4d57] p-1.5 text-[#b3c7cc] hover:bg-[#1a3037] hover:text-white"
            aria-label="Zoom in blackboard"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs whitespace-nowrap shrink-0 ${
              showHistory
                ? 'border-[#f0c969] bg-[#223941] text-[#f0c969]'
                : 'border-[#2f4d57] text-[#b3c7cc] hover:bg-[#1a3037] hover:text-white'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Sections
          </button>
          <button
            type="button"
            onClick={onClearBoard}
            className="rounded-md border border-[#2f4d57] p-1.5 text-[#b3c7cc] hover:bg-[#1a3037] hover:text-[#fda4af]"
            aria-label="Clear board display (history preserved)"
            title="Clear board display (history preserved)"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onGenerateNotes}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#0f766e] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0d9488] whitespace-nowrap shrink-0"
          >
            <FileText className="h-3.5 w-3.5" />
            Study Notes
          </button>
        </div>
      </div>

      {/* Optional Section History Bar */}
      {showHistory && (
        <div className="border-b border-[#253c45] bg-[#16272d] px-4 py-2.5 text-xs text-[#dbe7e4]">
          <div className="mb-1.5 font-medium text-[#b3c7cc]">Revisit Lesson Sections (history is always preserved)</div>
          {sections.length === 0 ? (
            <p className="text-[#8ba7b0]">No sections written yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {sections.map((s) => (
                <button
                  key={s.section}
                  type="button"
                  onClick={() => scrollToSection(s.section)}
                  className="rounded border border-[#2f4d57] bg-[#122126] px-2.5 py-1 text-xs text-[#e2ecea] hover:border-[#7dd3fc]"
                >
                  {s.section} ({s.count})
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Chalkboard Writing Surface */}
      <div className="chalkboard-surface flex-1 overflow-y-auto px-6 py-6 md:px-9 md:py-7">
        <div
          className="mx-auto max-w-[780px] space-y-4 transition-transform duration-150 origin-top"
          style={{ fontSize: `${zoom * 100}%` }}
        >
          {activeCanvasActions.length === 0 ? (
            <div className="flex min-h-[340px] flex-col items-center justify-center text-center text-[#9cb6be]">
              <p className="font-display text-2xl font-medium text-[#dbe7e4]">Ready to begin class</p>
              <p className="mt-2 max-w-md text-sm leading-relaxed">
                Enter a topic or pick a subject starter to watch the professor write headings, equations, tables, flowcharts, and labeled diagrams step by step.
              </p>
            </div>
          ) : (
            activeCanvasActions.map((action) => {
              const colorClass = ACCENT_MAP[action.accent ?? 'default'] ?? ACCENT_MAP.default;

              switch (action.type) {
                case 'WRITE_HEADING':
                  return (
                    <h3
                      id={`board-item-${action.id}`}
                      key={action.id}
                      className="chalk-item-enter border-b border-[#3a5862] pb-2 font-display text-2xl font-semibold tracking-tight text-[#f3f6f4] md:text-3xl"
                    >
                      {action.content}
                    </h3>
                  );
                case 'WRITE_SUBHEADING':
                  return (
                    <h4
                      id={`board-item-${action.id}`}
                      key={action.id}
                      className={`chalk-item-enter pt-2 font-display text-lg font-semibold md:text-xl ${
                        action.accent === 'default' ? 'text-[#7dd3fc]' : colorClass
                      }`}
                    >
                      {action.content}
                    </h4>
                  );
                case 'WRITE_TEXT':
                  return (
                    <p
                      id={`board-item-${action.id}`}
                      key={action.id}
                      className={`chalk-item-enter leading-relaxed ${colorClass}`}
                    >
                      {action.content}
                    </p>
                  );
                case 'WRITE_BULLET':
                  return (
                    <div
                      id={`board-item-${action.id}`}
                      key={action.id}
                      className="chalk-item-enter flex items-start gap-3 pl-2 leading-relaxed text-[#e6eeec]"
                    >
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#f0c969]" aria-hidden="true" />
                      <span>{action.content}</span>
                    </div>
                  );
                case 'WRITE_EQUATION':
                  return (
                    <div
                      id={`board-item-${action.id}`}
                      key={action.id}
                      className="chalk-item-enter my-3 rounded-lg border border-[#32515c] bg-[#16282e] px-5 py-3 text-center"
                    >
                      <MathFormula latex={action.content ?? ''} displayMode />
                    </div>
                  );
                case 'HIGHLIGHT':
                  return (
                    <div
                      id={`board-item-${action.id}`}
                      key={action.id}
                      className="chalk-item-enter rounded-lg border border-[#f0c969]/45 bg-[#2a3322]/45 px-4 py-3 text-sm font-medium text-[#fae4a0]"
                    >
                      {action.content}
                    </div>
                  );
                case 'UNDERLINE':
                  return (
                    <p
                      id={`board-item-${action.id}`}
                      key={action.id}
                      className="chalk-item-enter underline decoration-[#7dd3fc] decoration-2 underline-offset-4 text-[#f3f6f4]"
                    >
                      {action.content}
                    </p>
                  );
                case 'DRAW_ARROW':
                  return (
                    <div
                      id={`board-item-${action.id}`}
                      key={action.id}
                      className="chalk-item-enter flex items-center gap-2 font-mono text-sm text-[#7dd3fc]"
                    >
                      <span>⟶</span>
                      <span>{action.content}</span>
                    </div>
                  );
                case 'CREATE_TABLE':
                  return action.table ? (
                    <div id={`board-item-${action.id}`} key={action.id} className="chalk-item-enter my-3 overflow-x-auto">
                      {action.label && (
                        <div className="mb-1.5 text-xs font-medium text-[#9cb6be]">{action.label}</div>
                      )}
                      <table className="w-full border-collapse text-left text-sm tabular-nums">
                        <thead>
                          <tr className="border-b border-[#3a5862] bg-[#1a3037]">
                            {action.table.headers.map((h, i) => (
                              <th key={i} className="px-3.5 py-2 font-semibold text-[#f0c969]">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {action.table.rows.map((row, rIdx) => (
                            <tr key={rIdx} className="border-b border-[#253d46]">
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="px-3.5 py-2 text-[#e6eeec]">
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null;
                case 'DRAW_DIAGRAM':
                  return action.diagramType ? (
                    <div id={`board-item-${action.id}`} key={action.id} className="chalk-item-enter">
                      <ScientificDiagramSVG diagramType={action.diagramType} label={action.label} />
                    </div>
                  ) : null;
                case 'DRAW_FLOWCHART':
                  return action.flowchart ? (
                    <div id={`board-item-${action.id}`} key={action.id} className="chalk-item-enter">
                      <FlowchartSVG payload={action.flowchart} label={action.label} />
                    </div>
                  ) : null;
                case 'DRAW_GRAPH':
                  return action.graph ? (
                    <div id={`board-item-${action.id}`} key={action.id} className="chalk-item-enter">
                      <CoordinateGraphSVG payload={action.graph} />
                    </div>
                  ) : null;
                case 'SHOW_IMAGE':
                  return action.imagePrompt && imagesEnabled ? (
                    <div id={`board-item-${action.id}`} key={action.id} className="chalk-item-enter">
                      <PollinationsBoardImage prompt={action.imagePrompt} label={action.label} />
                    </div>
                  ) : null;
                case 'UPDATE_BOARD':
                  return (
                    <p
                      id={`board-item-${action.id}`}
                      key={action.id}
                      className="chalk-item-enter text-sm italic text-[#b3c7cc]"
                    >
                      {action.content}
                    </p>
                  );
                default:
                  return null;
              }
            })
          )}
          <div ref={endRef} className="h-4" />
        </div>
      </div>
    </section>
  );
}
