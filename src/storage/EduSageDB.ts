import {
  normalizeLanguageCode,
  type ExamAttempt,
  type FlashcardItem,
  type LessonRecord,
  type StudentProfile,
  type StudyNoteDocument,
  type StudyTask,
} from '../types/edusage';
import { buildInstantBetaBlockerStarterLesson, buildInstantNewtonStarterLesson } from '../ai/TeachingEngine';
import { createBoardActions } from '../ai/BoardCommandEngine';

const DB_NAME = 'edusage_classroom_db';
const DB_VERSION = 1;
const PROFILE_KEY = 'edusage_student_profile_v1';

export const DEFAULT_PROFILE: StudentProfile = {
  name: 'Student',
  academicLevel: 'Undergraduate',
  preferredLanguage: 'en-US',
  preferredMode: 'standard',
  difficulty: 'Standard',
  dailyGoalMinutes: 45,
  favoriteSubjects: ['physics', 'pharmacology', 'mathematics', 'computer_science'],
  studyMinutesToday: 22,
  speechRate: 1.0,
  speechVolume: 1.0,
  autoSpeak: true,
  preferredVoiceName: '',
  imagesEnabled: true,
  theme: 'light',
};

function getProfileKey(learnerId?: string): string {
  return learnerId ? `${PROFILE_KEY}_${learnerId}` : PROFILE_KEY;
}

export function loadProfile(learnerId?: string): StudentProfile {
  try {
    const raw = localStorage.getItem(getProfileKey(learnerId));
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<StudentProfile>;
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      preferredLanguage: normalizeLanguageCode(parsed.preferredLanguage),
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveProfile(profile: StudentProfile, learnerId?: string) {
  try {
    const normalized: StudentProfile = {
      ...profile,
      preferredLanguage: normalizeLanguageCode(profile.preferredLanguage),
    };
    localStorage.setItem(getProfileKey(learnerId), JSON.stringify(normalized));
  } catch {
    // Ignore storage quota errors
  }
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('lessons')) db.createObjectStore('lessons', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('notes')) db.createObjectStore('notes', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('exams')) db.createObjectStore('exams', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('flashcards')) db.createObjectStore('flashcards', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('tasks')) db.createObjectStore('tasks', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAll<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openDB();
    return await new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result as T[]);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function putItem<T>(storeName: string, item: T): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).put(item);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function deleteItem(storeName: string, id: string): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const req = tx.objectStore(storeName).delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export const eduSageDB = {
  getLessons: () => getAll<LessonRecord>('lessons'),
  saveLesson: (lesson: LessonRecord) => putItem('lessons', lesson),
  deleteLesson: (id: string) => deleteItem('lessons', id),

  getNotes: () => getAll<StudyNoteDocument>('notes'),
  saveNote: (note: StudyNoteDocument) => putItem('notes', note),
  deleteNote: (id: string) => deleteItem('notes', id),

  getExams: () => getAll<ExamAttempt>('exams'),
  saveExam: (exam: ExamAttempt) => putItem('exams', exam),

  getFlashcards: () => getAll<FlashcardItem>('flashcards'),
  saveFlashcard: (card: FlashcardItem) => putItem('flashcards', card),
  deleteFlashcard: (id: string) => deleteItem('flashcards', id),

  getTasks: () => getAll<StudyTask>('tasks'),
  saveTask: (task: StudyTask) => putItem('tasks', task),
  deleteTask: (id: string) => deleteItem('tasks', id),
};

export function createSeedData(ownerId?: string): {
  lessons: LessonRecord[];
  notes: StudyNoteDocument[];
  flashcards: FlashcardItem[];
  tasks: StudyTask[];
} {
  const now = Date.now();
  const newtonStarter = buildInstantNewtonStarterLesson();
  const betaStarter = buildInstantBetaBlockerStarterLesson();

  const newtonLesson: LessonRecord = {
    id: 'seed-lesson-newton',
    subjectId: 'physics',
    topic: "Newton's laws of motion",
    title: "Newton's Laws of Motion",
    mode: 'standard',
    language: 'en-US',
    startedAt: now - 86400000,
    updatedAt: now - 3600000,
    completed: false,
    progressPercent: 45,
    boardActions: createBoardActions(newtonStarter.actions, newtonStarter.sectionTitle).map((a) => ({
      ...a,
      status: 'done',
    })),
    transcript: [
      {
        id: 't-seed-1',
        role: 'teacher',
        text: newtonStarter.spokenText,
        timestamp: now - 3600000,
      },
    ],
    questionsAsked: 1,
    correctAnswers: 1,
    incorrectAnswers: 0,
    misconceptions: [],
    difficultConcepts: ['Normal force vs. action-reaction pairs'],
    completedSections: ['Introduction & Force Fundamentals'],
    bookmarked: true,
  };

  const betaLesson: LessonRecord = {
    id: 'seed-lesson-beta',
    subjectId: 'pharmacology',
    topic: 'Mechanism of action of beta blockers',
    title: 'Beta-Adrenergic Receptor Antagonists',
    mode: 'clinical',
    language: 'en-US',
    startedAt: now - 172800000,
    updatedAt: now - 7200000,
    completed: true,
    progressPercent: 100,
    boardActions: createBoardActions(betaStarter.actions, betaStarter.sectionTitle).map((a) => ({
      ...a,
      status: 'done',
    })),
    transcript: [
      {
        id: 't-seed-2',
        role: 'teacher',
        text: betaStarter.spokenText,
        timestamp: now - 7200000,
      },
    ],
    questionsAsked: 3,
    correctAnswers: 2,
    incorrectAnswers: 1,
    misconceptions: ['Confused β₁ selectivity at high doses'],
    difficultConcepts: ['β₂ bronchospasm risk in asthma'],
    completedSections: ['Adrenergic Receptor Blockade', 'Clinical Indications & Adverse Effects'],
    bookmarked: false,
  };

  const sampleNote: StudyNoteDocument = {
    id: 'seed-note-newton',
    lessonId: 'seed-lesson-newton',
    subjectId: 'physics',
    topic: "Newton's laws of motion",
    title: "Newton's Laws of Motion — Academic Study Guide",
    style: 'detailed_academic',
    language: 'en-US',
    createdAt: now - 1800000,
    updatedAt: now - 1800000,
    coverSubtitle: 'Classical Mechanics · Foundations & Free-Body Analysis',
    learningObjectives: [
      'State and physically interpret Newton’s three laws of motion.',
      'Construct accurate free-body diagrams and sum vector components.',
      'Distinguish balanced forces from action-reaction pairs.',
    ],
    sections: [
      {
        id: 'sn-1',
        heading: '1. Inertia & The First Law',
        body: 'An object remains at rest or moves at constant velocity in a straight line unless acted upon by a net external force. Mass quantifies resistance to acceleration.',
        highlight: 'Zero net force implies zero acceleration, not necessarily zero individual forces.',
      },
      {
        id: 'sn-2',
        heading: '2. Quantitative Dynamics & The Second Law',
        body: 'Acceleration is directly proportional to the net external force and inversely proportional to inertial mass, pointing in the direction of the net force.',
        equations: ['\\vec{F}_{\\text{net}} = m\\vec{a}', 'F_x = m a_x, \\quad F_y = m a_y'],
        bullets: [
          'SI unit of force is the Newton: 1 N = 1 kg·m/s².',
          'Always isolate a single object before writing component equations.',
        ],
      },
      {
        id: 'sn-3',
        heading: '3. Action-Reaction Summary',
        body: 'Whenever object A exerts a force on object B, object B exerts an equal-magnitude, opposite-direction force on object A.',
        table: {
          headers: ['Law', 'Core Principle', 'Common Misconception'],
          rows: [
            ['1st Law', 'Constant velocity when F_net = 0', 'Believing motion requires a continuous push'],
            ['2nd Law', 'a = F_net / m', 'Forgetting to subtract friction from applied force'],
            ['3rd Law', 'F_AB = −F_BA on two objects', 'Assuming action and reaction cancel on one body'],
          ],
        },
      },
    ],
    referencesNote: 'Suggested reading areas: Introductory Newtonian mechanics chapters on dynamics and free-body analysis.',
  };

  const flashcards: FlashcardItem[] = [
    {
      id: 'fc-1',
      subjectId: 'physics',
      topic: "Newton's laws",
      front: 'Why do action and reaction forces never cancel each other out?',
      back: 'Because they act on two different objects; cancellation only happens when forces act on the same free body.',
      mastery: 3,
      nextReviewAt: now + 3600000,
    },
    {
      id: 'fc-2',
      subjectId: 'pharmacology',
      topic: 'Beta Blockers',
      front: 'Which receptor blockade causes lowered heart rate and renin release?',
      back: 'Beta-1 (β₁) adrenergic receptor blockade in the SA/AV node, myocardium, and juxtaglomerular cells.',
      mastery: 2,
      nextReviewAt: now,
    },
    {
      id: 'fc-3',
      subjectId: 'chemistry',
      topic: 'Buffers',
      front: 'State the Henderson-Hasselbalch equation for weak acid buffers.',
      back: 'pH = pKa + log([A⁻] / [HA]). Maximum buffering capacity occurs when pH ≈ pKa.',
      mastery: 1,
      nextReviewAt: now,
    },
  ];

  const tasks: StudyTask[] = [
    { id: 'task-1', title: 'Complete Newton’s 2nd law inclined-plane problems', subjectId: 'physics', dueDate: 'Today', completed: false },
    { id: 'task-2', title: 'Review cardioselective vs. non-selective beta blockers', subjectId: 'pharmacology', dueDate: 'Tomorrow', completed: false },
    { id: 'task-3', title: 'Take a 5-question practice exam on cellular respiration', subjectId: 'biology', dueDate: 'This week', completed: true },
  ];

  return {
    lessons: [newtonLesson, betaLesson].map((l) => (ownerId ? { ...l, ownerId } : l)),
    notes: [sampleNote].map((n) => (ownerId ? { ...n, ownerId } : n)),
    flashcards: flashcards.map((c) => (ownerId ? { ...c, ownerId } : c)),
    tasks: tasks.map((t) => (ownerId ? { ...t, ownerId } : t)),
  };
}
