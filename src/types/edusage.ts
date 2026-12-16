export type AcademicSubjectId =
  | 'medicine'
  | 'anatomy'
  | 'physiology'
  | 'biochemistry'
  | 'pharmacology'
  | 'pathology'
  | 'microbiology'
  | 'forensic_medicine'
  | 'biology'
  | 'physics'
  | 'mathematics'
  | 'chemistry'
  | 'computer_science'
  | 'programming'
  | 'engineering'
  | 'economics'
  | 'history'
  | 'geography'
  | 'philosophy'
  | 'literature'
  | 'psychology'
  | 'language'
  | 'astronomy'
  | 'general_knowledge';

export interface SubjectDefinition {
  id: AcademicSubjectId;
  name: string;
  category: 'Medical Sciences' | 'Natural Sciences' | 'Math & Computing' | 'Humanities & Social';
  professorName: string;
  starterTopic: string;
  focusHint: string;
}

export const SUBJECTS: SubjectDefinition[] = [
  { id: 'physics', name: 'Physics', category: 'Natural Sciences', professorName: 'Prof. Arthur Bennett', starterTopic: "Newton's laws of motion", focusHint: 'physical models, force diagrams, experiments, and mathematical derivations' },
  { id: 'mathematics', name: 'Mathematics', category: 'Math & Computing', professorName: 'Prof. Clara Lindqvist', starterTopic: 'Derivatives and the chain rule', focusHint: 'theorems, step-by-step derivations, numerical problems, and coordinate graphs' },
  { id: 'chemistry', name: 'Chemistry', category: 'Natural Sciences', professorName: 'Prof. Daniel Okafor', starterTopic: 'Acid-base equilibrium and pH buffers', focusHint: 'balanced chemical equations, reaction mechanisms, molecular geometry, and calculations' },
  { id: 'biology', name: 'Biology', category: 'Natural Sciences', professorName: 'Prof. Nadia Rahman', starterTopic: 'Cellular respiration and ATP synthesis', focusHint: 'biological pathways, labeled illustrations, structure-function links, and cellular mechanisms' },
  { id: 'medicine', name: 'Medicine', category: 'Medical Sciences', professorName: 'Dr. Farhan Chowdhury', starterTopic: 'Pathophysiology of heart failure', focusHint: 'clinical correlations, pathophysiology, differential diagnosis, investigations, and management principles' },
  { id: 'anatomy', name: 'Anatomy', category: 'Medical Sciences', professorName: 'Dr. Helena Kovacs', starterTopic: 'Brachial plexus anatomy and lesions', focusHint: 'regional relations, innervation, vascular supply, anatomical diagrams, and clinical correlations' },
  { id: 'physiology', name: 'Physiology', category: 'Medical Sciences', professorName: 'Dr. Tariq Hasan', starterTopic: 'Cardiac cycle and pressure-volume loops', focusHint: 'homeostatic loops, pressure-volume relationships, membrane transport, and organ integration' },
  { id: 'biochemistry', name: 'Biochemistry', category: 'Medical Sciences', professorName: 'Dr. Claire Beaumont', starterTopic: 'Glycolysis and metabolic regulation', focusHint: 'metabolic pathways, enzyme kinetics, rate-limiting steps, cofactors, and clinical defects' },
  { id: 'pharmacology', name: 'Pharmacology', category: 'Medical Sciences', professorName: 'Dr. Imran Kabir', starterTopic: 'Mechanism of action of beta blockers', focusHint: 'receptor mechanisms, pharmacokinetics, pharmacodynamics, indications, and adverse effects' },
  { id: 'pathology', name: 'Pathology', category: 'Medical Sciences', professorName: 'Dr. Sofia Almeida', starterTopic: 'Acute inflammation and cellular injury', focusHint: 'etiology, pathogenesis, morphological changes, grading, and clinico-pathologic correlations' },
  { id: 'microbiology', name: 'Microbiology', category: 'Medical Sciences', professorName: 'Dr. Kenji Takahashi', starterTopic: 'Bacterial cell wall structure and Gram staining', focusHint: 'classification, virulence factors, pathogenesis, lab diagnosis, and antimicrobial targets' },
  { id: 'forensic_medicine', name: 'Forensic Medicine', category: 'Medical Sciences', professorName: 'Dr. Rashedul Islam', starterTopic: 'Post-mortem changes and estimation of time of death', focusHint: 'medicolegal principles, post-mortem intervals, injury classification, and ethical standards' },
  { id: 'computer_science', name: 'Computer Science', category: 'Math & Computing', professorName: 'Prof. Elena Petrov', starterTopic: 'Graph algorithms and Dijkstra shortest path', focusHint: 'data structures, invariants, complexity analysis, flowcharts, and proofs of correctness' },
  { id: 'programming', name: 'Programming', category: 'Math & Computing', professorName: 'Prof. Marcus Reid', starterTopic: 'Recursion and dynamic programming', focusHint: 'clean code patterns, dry-run traces, memory models, edge cases, and debugging intuition' },
  { id: 'engineering', name: 'Engineering', category: 'Math & Computing', professorName: 'Prof. Martin Keller', starterTopic: 'RLC circuits and resonance', focusHint: 'free-body/circuit models, control loops, design trade-offs, units, and real-world tolerances' },
  { id: 'economics', name: 'Economics', category: 'Humanities & Social', professorName: 'Prof. Hannah Brooks', starterTopic: 'Supply, demand, and price elasticity', focusHint: 'equilibrium graphs, marginal reasoning, market structures, policy effects, and empirical examples' },
  { id: 'history', name: 'History', category: 'Humanities & Social', professorName: 'Prof. Samuel Grant', starterTopic: 'Causes and impacts of the Industrial Revolution', focusHint: 'chronology, timelines, primary context, causation, and historiographical perspectives' },
  { id: 'geography', name: 'Geography', category: 'Humanities & Social', professorName: 'Prof. Amina Yusuf', starterTopic: 'Plate tectonics and seismic zones', focusHint: 'spatial patterns, physical landforms, climate systems, and human-environment interaction' },
  { id: 'philosophy', name: 'Philosophy', category: 'Humanities & Social', professorName: 'Prof. Julian Mercer', starterTopic: 'Epistemology and justified true belief', focusHint: 'logical arguments, premises, counterexamples, thought experiments, and philosophical traditions' },
  { id: 'literature', name: 'Literature', category: 'Humanities & Social', professorName: 'Prof. Rachel Holloway', starterTopic: 'Narrative voice and dramatic irony', focusHint: 'close reading, motif analysis, literary devices, historical context, and thematic synthesis' },
  { id: 'psychology', name: 'Psychology', category: 'Humanities & Social', professorName: 'Prof. David Kim', starterTopic: 'Working memory and cognitive load theory', focusHint: 'cognitive models, behavioral studies, neural correlates, and applied everyday examples' },
  { id: 'language', name: 'Language Learning', category: 'Humanities & Social', professorName: 'Prof. Leila Haddad', starterTopic: 'Active and passive voice across Bengali and English', focusHint: 'grammar structures, contrast tables, natural usage examples, and pronunciation guidance' },
  { id: 'astronomy', name: 'Astronomy', category: 'Natural Sciences', professorName: 'Prof. Owen Gallagher', starterTopic: 'Stellar evolution and the H-R diagram', focusHint: 'astrophysical scales, orbital mechanics, spectral analysis, and evolutionary timelines' },
  { id: 'general_knowledge', name: 'General Knowledge', category: 'Humanities & Social', professorName: 'Prof. EduSage', starterTopic: 'How global supply chains shape everyday prices', focusHint: 'clear mental models, structured comparisons, and practical multidisciplinary connections' },
];

export type TeachingModeId =
  | 'beginner'
  | 'standard'
  | 'advanced'
  | 'interactive'
  | 'socratic'
  | 'exam'
  | 'revision'
  | 'practical'
  | 'clinical';

export interface TeachingModeDefinition {
  id: TeachingModeId;
  label: string;
  shortDesc: string;
}

export const TEACHING_MODES: TeachingModeDefinition[] = [
  { id: 'beginner', label: 'Beginner', shortDesc: 'Start from absolute fundamentals with simple analogies' },
  { id: 'standard', label: 'Standard', shortDesc: 'Balanced university-paced explanation' },
  { id: 'advanced', label: 'Advanced Professor', shortDesc: 'Rigorous derivations, edge cases, and graduate depth' },
  { id: 'interactive', label: 'Interactive', shortDesc: 'Pause after each concept and verify understanding' },
  { id: 'socratic', label: 'Socratic', shortDesc: 'Guide discovery through targeted questions' },
  { id: 'exam', label: 'Exam Prep', shortDesc: 'High-yield points, model answers, and exam traps' },
  { id: 'revision', label: 'Revision', shortDesc: 'Concise recall summaries and rapid checkpoints' },
  { id: 'practical', label: 'Practical', shortDesc: 'Real-world experiments, problems, and case studies' },
  { id: 'clinical', label: 'Clinical Teaching', shortDesc: 'Clinical scenarios, differentials, and mechanisms' },
];

export type LanguageCode = 'en-US' | 'bn-BD';

export const LANGUAGE_OPTIONS: { code: LanguageCode; label: string; speechLabel: string }[] = [
  { code: 'en-US', label: 'English', speechLabel: 'English' },
  { code: 'bn-BD', label: 'বাংলা', speechLabel: 'Bengali' },
];

export function normalizeLanguageCode(raw?: string | null): LanguageCode {
  if (typeof raw === 'string' && raw.toLowerCase().startsWith('bn')) {
    return 'bn-BD';
  }
  return 'en-US';
}

export type ClassroomState =
  | 'idle'
  | 'preparing'
  | 'speaking'
  | 'listening'
  | 'processing'
  | 'writing'
  | 'waiting_answer'
  | 'assessment'
  | 'paused'
  | 'completed';

export type BoardActionType =
  | 'WRITE_HEADING'
  | 'WRITE_SUBHEADING'
  | 'WRITE_TEXT'
  | 'WRITE_BULLET'
  | 'WRITE_EQUATION'
  | 'CREATE_TABLE'
  | 'DRAW_DIAGRAM'
  | 'DRAW_ARROW'
  | 'DRAW_FLOWCHART'
  | 'DRAW_GRAPH'
  | 'HIGHLIGHT'
  | 'UNDERLINE'
  | 'CLEAR_BOARD'
  | 'UPDATE_BOARD'
  | 'SHOW_IMAGE'
  | 'RENDER_HTML_DIAGRAM';

export type DiagramPresetType =
  | 'force_vector'
  | 'free_body'
  | 'receptor_pathway'
  | 'cardiac_cycle'
  | 'cell_respiration'
  | 'supply_demand'
  | 'graph_bfs'
  | 'circuit_rlc'
  | 'acid_base_curve'
  | 'timeline'
  | 'concept_map'
  | 'anatomy_plexus';

export interface TablePayload {
  headers: string[];
  rows: string[][];
}

export interface FlowchartPayload {
  steps: string[];
  direction?: 'horizontal' | 'vertical';
}

export interface GraphPoint {
  x: number;
  y: number;
  label?: string;
}

export interface GraphPayload {
  title: string;
  xLabel: string;
  yLabel: string;
  points: GraphPoint[];
  curveLabel?: string;
}

export interface BoardAction {
  id: string;
  type: BoardActionType;
  content?: string;
  label?: string;
  accent?: 'default' | 'gold' | 'sky' | 'mint' | 'rose';
  diagramType?: DiagramPresetType;
  table?: TablePayload;
  flowchart?: FlowchartPayload;
  graph?: GraphPayload;
  imagePrompt?: string;
  html?: string;
  section?: string;
  status: 'pending' | 'executing' | 'done';
  timestamp: number;
}

export interface TeacherTurnResponse {
  lessonTitle?: string;
  sectionTitle?: string;
  spokenText: string;
  questionForStudent?: string;
  questionOptions?: string[];
  questionCorrectOption?: string;
  evaluation?: {
    correct: boolean;
    feedback: string;
    misconceptionDetected?: string;
    masteryDelta: number;
  };
  actions: Omit<BoardAction, 'id' | 'status' | 'timestamp'>[];
  imagePrompt?: string;
  topicComplete?: boolean;
  completionPercent?: number;
  nextSectionHint?: string;
  providerUsed: 'pollinations-primary' | 'pollinations-fallback' | 'kilo-backup' | 'ovh-backup' | 'backup-pool' | 'gemini-thinking' | 'starter-lesson';
}

export interface TranscriptEntry {
  id: string;
  role: 'teacher' | 'student';
  text: string;
  timestamp: number;
  tag?: 'question' | 'answer' | 'feedback' | 'deep-reasoning' | 'interruption';
}

export interface LessonRecord {
  id: string;
  subjectId: AcademicSubjectId;
  topic: string;
  title: string;
  mode: TeachingModeId;
  language: LanguageCode;
  startedAt: number;
  updatedAt: number;
  completed: boolean;
  progressPercent: number;
  boardActions: BoardAction[];
  transcript: TranscriptEntry[];
  questionsAsked: number;
  correctAnswers: number;
  incorrectAnswers: number;
  misconceptions: string[];
  difficultConcepts: string[];
  completedSections: string[];
  bookmarked?: boolean;
  ownerId?: string;
}

export type NoteStyleId =
  | 'quick_revision'
  | 'detailed_academic'
  | 'exam_oriented'
  | 'beginner_friendly'
  | 'advanced_university'
  | 'lecture_summary';

export interface NoteSection {
  id: string;
  heading: string;
  body: string;
  equations?: string[];
  bullets?: string[];
  table?: TablePayload;
  highlight?: string;
}

export interface StudyNoteDocument {
  id: string;
  lessonId?: string;
  subjectId: AcademicSubjectId;
  topic: string;
  title: string;
  style: NoteStyleId;
  language: LanguageCode;
  createdAt: number;
  updatedAt: number;
  authorNote?: string;
  coverSubtitle: string;
  learningObjectives: string[];
  sections: NoteSection[];
  referencesNote?: string;
  ownerId?: string;
}

export type QuestionKind =
  | 'mcq'
  | 'multi_select'
  | 'true_false'
  | 'fill_blank'
  | 'short_answer'
  | 'long_answer'
  | 'numerical'
  | 'clinical_case'
  | 'oral';

export interface ExamQuestion {
  id: string;
  kind: QuestionKind;
  topicTag: string;
  prompt: string;
  options?: string[];
  correctAnswer: string;
  correctIndices?: number[];
  explanation: string;
  marks: number;
}

export interface ExamAttempt {
  id: string;
  subjectId: AcademicSubjectId;
  topic: string;
  createdAt: number;
  questions: ExamQuestion[];
  answers: Record<string, string | number[]>;
  score: number;
  totalMarks: number;
  weakTopics: string[];
  feedbackSummary: string;
  ownerId?: string;
}

export interface FlashcardItem {
  id: string;
  subjectId: AcademicSubjectId;
  topic: string;
  front: string;
  back: string;
  mastery: number; // 0..5
  nextReviewAt: number;
  ownerId?: string;
}

export interface StudyTask {
  id: string;
  title: string;
  subjectId: AcademicSubjectId;
  dueDate: string;
  completed: boolean;
  ownerId?: string;
}

export interface StudentProfile {
  name: string;
  academicLevel: 'High School' | 'Undergraduate' | 'Medical Student' | 'Postgraduate' | 'Self-Learner';
  preferredLanguage: LanguageCode;
  preferredMode: TeachingModeId;
  difficulty: 'Foundational' | 'Standard' | 'Rigorous';
  dailyGoalMinutes: number;
  favoriteSubjects: AcademicSubjectId[];
  studyMinutesToday: number;
  speechRate: number;
  speechVolume: number;
  autoSpeak: boolean;
  preferredVoiceName?: string;
  imagesEnabled: boolean;
  theme: 'light' | 'dark';
}
