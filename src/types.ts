export type UserRole = 'teacher' | 'student';

export type MaterialType = 'ebook' | 'video' | 'gambar' | 'html' | 'dokumen';

export interface UserAccount {
  id: string;
  role: UserRole;
  name: string;
  identifier: string; // NIP for teacher, NIS for student
  className: string; // e.g., "X MIPA 1" or "Pengampu"
  email: string;
  createdAt: string;
}

export interface ClassRoom {
  id: string;
  name: string;
  gradeLevel: 'X' | 'XI' | 'XII';
  homeroomTeacher: string;
  academicYear: string;
  capacity: number;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  gradeLevel: 'X' | 'XI' | 'XII' | 'Semua';
  teacherName: string;
  description: string;
  createdAt: string;
}

export interface Material {
  id: string;
  title: string;
  subjectId: string;
  subjectName: string;
  className: string;
  type: MaterialType;
  fileUrl: string;
  fileName: string;
  htmlContent?: string;
  coverImage?: string;
  summary: string;
  createdBy: string;
  createdAt: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex?: number; // stripped when served to students prior to submission
  explanation?: string;
}

export interface Quiz {
  id: string;
  title: string;
  subjectId: string;
  subjectName: string;
  className: string;
  durationMinutes: number;
  passingScore: number;
  questions: QuizQuestion[];
  createdBy: string;
  createdAt: string;
}

export interface EvaluationResult {
  id: string;
  studentId: string;
  studentName: string;
  studentNis: string;
  className: string;
  subjectId: string;
  subjectName: string;
  quizId: string;
  quizTitle: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  timeSpentSec: number;
  status: 'Tuntas' | 'Remedial';
  submittedAt: string;
}

export interface QuizSubmissionFeedback {
  result: EvaluationResult;
  review: Array<{
    questionId: string;
    prompt: string;
    selectedIndex: number;
    correctIndex: number;
    isCorrect: boolean;
    explanation: string;
    options: string[];
  }>;
  sheetsSynced: boolean;
  sheetsMessage?: string;
}

export interface SheetsStatus {
  configured: boolean;
  url?: string;
  urlMasked: string;
  hasSecret: boolean;
  lastSyncAt: string | null;
  lastSyncStatus: 'idle' | 'ok' | 'error';
  lastSyncMessage: string;
  spreadsheetName?: string;
  spreadsheetUrl?: string;
}

export interface AnalyticsSummary {
  totalStudents: number;
  totalMaterials: number;
  totalQuizzes: number;
  totalSubmissions: number;
  averageScore: number;
  passRate: number;
  bySubject: Array<{
    subjectId: string;
    subjectName: string;
    averageScore: number;
    submissions: number;
    passRate: number;
  }>;
  byClass: Array<{
    className: string;
    averageScore: number;
    submissions: number;
    studentCount: number;
  }>;
}
