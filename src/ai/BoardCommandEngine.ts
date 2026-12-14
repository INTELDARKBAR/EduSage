import type { BoardAction } from '../types/edusage';

let seqCounter = 0;

export function createBoardActions(
  rawActions: Omit<BoardAction, 'id' | 'status' | 'timestamp'>[],
  sectionLabel?: string,
): BoardAction[] {
  const now = Date.now();
  return rawActions.map((action, index) => ({
    ...action,
    id: `ba-${now}-${++seqCounter}-${index}`,
    section: action.section ?? sectionLabel,
    status: 'pending',
    timestamp: now + index,
  }));
}

export function getActionDelayMs(action: BoardAction): number {
  switch (action.type) {
    case 'WRITE_HEADING':
      return 320;
    case 'WRITE_SUBHEADING':
      return 280;
    case 'WRITE_EQUATION':
      return 520;
    case 'DRAW_DIAGRAM':
    case 'DRAW_FLOWCHART':
    case 'DRAW_GRAPH':
    case 'CREATE_TABLE':
      return 680;
    case 'SHOW_IMAGE':
      return 480;
    case 'HIGHLIGHT':
    case 'UNDERLINE':
      return 380;
    default:
      return 420;
  }
}

export function summarizeBoardHistory(actions: BoardAction[]): { section: string; count: number }[] {
  const map = new Map<string, number>();
  for (const action of actions) {
    if (action.type === 'CLEAR_BOARD') continue;
    const key = action.section || 'Lesson Board';
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return Array.from(map.entries()).map(([section, count]) => ({ section, count }));
}
