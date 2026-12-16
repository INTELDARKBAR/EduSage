import type { LessonRecord } from '../types/edusage';

export const LEARNER_ID_COOKIE = 'edusage_learner_id';
export const LAST_LESSON_COOKIE = 'edusage_last_lesson_id';
const KNOWN_PROFILES_KEY = 'edusage_known_cookie_profiles_v1';
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;
const VALID_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;

export interface LearnerCookieProfile {
  id: string;
  label: string;
  createdAt: number;
}

export function isValidLearnerId(value: string | null | undefined): value is string {
  return typeof value === 'string' && VALID_ID_RE.test(value);
}

export function generateLearnerId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `lrn_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  const partA = Math.random().toString(36).slice(2, 10);
  const partB = Date.now().toString(36).slice(-8);
  return `lrn_${partA}${partB}`;
}

export function getShortLearnerBadge(learnerId: string): string {
  const raw = learnerId.replace(/^lrn_/, '').toUpperCase();
  return `#${raw.slice(-4).padStart(4, '0')}`;
}

export function parseCookieValue(cookieHeader: string, name: string): string | null {
  if (!cookieHeader || !name) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(eqIdx + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function buildCookieString(
  name: string,
  value: string,
  options?: { maxAgeSeconds?: number; isHttps?: boolean },
): string {
  const maxAge = options?.maxAgeSeconds ?? ONE_YEAR_SECONDS;
  const secureFlag = options?.isHttps ? '; Secure' : '';
  return `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secureFlag}`;
}

function writeBrowserCookie(name: string, value: string, maxAgeSeconds = ONE_YEAR_SECONDS): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
    document.cookie = buildCookieString(name, value, { maxAgeSeconds, isHttps });
    return parseCookieValue(document.cookie, name) === value;
  } catch {
    return false;
  }
}

export function getKnownLearnerProfiles(): LearnerCookieProfile[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(KNOWN_PROFILES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is LearnerCookieProfile =>
        Boolean(item && typeof item === 'object' && isValidLearnerId((item as LearnerCookieProfile).id)),
      )
      .slice(0, 8);
  } catch {
    return [];
  }
}

function rememberLearnerProfile(id: string, label?: string): LearnerCookieProfile[] {
  if (typeof localStorage === 'undefined') return [];
  const current = getKnownLearnerProfiles();
  if (current.some((p) => p.id === id)) return current;
  const next: LearnerCookieProfile[] = [
    ...current,
    {
      id,
      label: label?.trim() || `Person ${getShortLearnerBadge(id)}`,
      createdAt: Date.now(),
    },
  ].slice(-8);
  try {
    localStorage.setItem(KNOWN_PROFILES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

function clearBrowserCookie(name: string) {
  if (typeof document === 'undefined') return;
  try {
    const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
    const secureFlag = isHttps ? '; Secure' : '';
    document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax${secureFlag}`;
  } catch {
    // Ignore cookie errors
  }
}

let inMemoryFallbackLearnerId: string | null = null;

export function getOrCreateLearnerId(): string {
  if (typeof document !== 'undefined') {
    const fromCookie = parseCookieValue(document.cookie, LEARNER_ID_COOKIE);
    if (isValidLearnerId(fromCookie)) {
      inMemoryFallbackLearnerId = fromCookie;
      rememberLearnerProfile(fromCookie);
      return fromCookie;
    }

    // No valid browser cookie present (first visit or cookies were cleared):
    // always mint a fresh learner identity instead of resurrecting another session from localStorage.
    const nextId = generateLearnerId();
    const persisted = writeBrowserCookie(LEARNER_ID_COOKIE, nextId);
    if (persisted) {
      inMemoryFallbackLearnerId = nextId;
      rememberLearnerProfile(nextId);
      return nextId;
    }

    // Restricted sandbox where document.cookie writes are blocked: keep stable only for this page lifecycle.
    if (!inMemoryFallbackLearnerId) {
      inMemoryFallbackLearnerId = nextId;
    }
    return inMemoryFallbackLearnerId;
  }

  if (!inMemoryFallbackLearnerId) {
    inMemoryFallbackLearnerId = generateLearnerId();
  }
  return inMemoryFallbackLearnerId;
}

export function switchToLearnerId(targetId: string): string {
  const safeId = isValidLearnerId(targetId) ? targetId : generateLearnerId();
  writeBrowserCookie(LEARNER_ID_COOKIE, safeId);
  inMemoryFallbackLearnerId = safeId;
  rememberLearnerProfile(safeId);
  return safeId;
}

export function createNewLearnerCookie(): string {
  const nextId = generateLearnerId();
  clearLastLessonCookie();
  return switchToLearnerId(nextId);
}

export function getLastLessonCookie(): string | null {
  if (typeof document === 'undefined') return null;
  const raw = parseCookieValue(document.cookie, LAST_LESSON_COOKIE);
  return raw && raw.length <= 120 ? raw : null;
}

export function setLastLessonCookie(lessonId: string) {
  if (!lessonId || lessonId.length > 120) return;
  writeBrowserCookie(LAST_LESSON_COOKIE, lessonId);
}

export function clearLastLessonCookie() {
  clearBrowserCookie(LAST_LESSON_COOKIE);
}

export function filterRecordsForLearner<T extends { ownerId?: string }>(
  records: T[],
  learnerId: string,
): T[] {
  if (!isValidLearnerId(learnerId)) return [];
  return records.filter((record) => record.ownerId === learnerId);
}

export function filterLessonsForLearner(
  lessons: LessonRecord[],
  learnerId: string,
  lastLessonId?: string | null,
): LessonRecord[] {
  return filterRecordsForLearner(lessons, learnerId).sort((a, b) => {
    if (lastLessonId) {
      if (a.id === lastLessonId && b.id !== lastLessonId) return -1;
      if (b.id === lastLessonId && a.id !== lastLessonId) return 1;
    }
    return b.updatedAt - a.updatedAt;
  });
}
