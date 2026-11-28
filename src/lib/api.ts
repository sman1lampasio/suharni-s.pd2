import type {
  AnalyticsSummary,
  ClassRoom,
  EvaluationResult,
  Material,
  MaterialType,
  Quiz,
  QuizSubmissionFeedback,
  SheetsStatus,
  Subject,
  UserAccount,
  UserRole,
} from '../types';
import { handleStaticFallback } from './staticFallback';

export interface SessionInfo {
  sub: string;
  role: UserRole;
  name: string;
  identifier: string;
  className: string;
  email: string;
}

export interface BootstrapResponse {
  appUrl?: string;
  classes: ClassRoom[];
  subjects: Subject[];
  materials: Material[];
  quizzes: Quiz[];
  users: UserAccount[];
  results: EvaluationResult[];
  analytics: AnalyticsSummary | null;
  sheetsStatus: SheetsStatus;
}

const AUTH_TOKEN_KEY = 'lentera_auth_token';
const SAVED_STUDENT_KEY = 'lentera_saved_student';
const SAVED_TEACHER_KEY = 'lentera_saved_teacher';

export interface SavedStudentLogin {
  name: string;
  nis: string;
  className: string;
  email: string;
}

export interface SavedTeacherLogin {
  name: string;
  nip: string;
  email: string;
}

function readStoredToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY) || window.sessionStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

let inMemoryToken: string | null = typeof window !== 'undefined' ? readStoredToken() : null;

export function setAuthToken(token: string | null, remember = true): void {
  inMemoryToken = token;
  try {
    if (!token) {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
      window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
    } else if (remember) {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token);
      window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
    } else {
      window.sessionStorage.setItem(AUTH_TOKEN_KEY, token);
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export function getSavedStudentLogin(): SavedStudentLogin | null {
  try {
    const raw = window.localStorage.getItem(SAVED_STUDENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedStudentLogin>;
    if (!parsed.name && !parsed.nis) return null;
    return {
      name: String(parsed.name || ''),
      nis: String(parsed.nis || ''),
      className: String(parsed.className || ''),
      email: String(parsed.email || ''),
    };
  } catch {
    return null;
  }
}

export function saveStudentLogin(data: SavedStudentLogin): void {
  try {
    window.localStorage.setItem(SAVED_STUDENT_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

export function clearSavedStudentLogin(): void {
  try {
    window.localStorage.removeItem(SAVED_STUDENT_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getSavedTeacherLogin(): SavedTeacherLogin | null {
  try {
    const raw = window.localStorage.getItem(SAVED_TEACHER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedTeacherLogin>;
    if (!parsed.email && !parsed.name) return null;
    return {
      name: String(parsed.name || ''),
      nip: String(parsed.nip || ''),
      email: String(parsed.email || ''),
    };
  } catch {
    return null;
  }
}

export function saveTeacherLogin(data: SavedTeacherLogin): void {
  try {
    window.localStorage.setItem(SAVED_TEACHER_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

export function clearSavedTeacherLogin(): void {
  try {
    window.localStorage.removeItem(SAVED_TEACHER_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isSafeDisplayUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/uploads/') || url.startsWith('/src/assets/') || url.startsWith('./src/assets/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function resolveAssetUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('/src/assets/')) {
    return `.${url}`;
  }
  return url;
}

export function getYoutubeEmbedUrl(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,20}$/.test(v)) {
        return `https://www.youtube.com/embed/${v}`;
      }
      if (u.pathname.startsWith('/embed/')) {
        const id = u.pathname.split('/')[2];
        if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
          return `https://www.youtube.com/embed/${id}`;
        }
      }
    }
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.slice(1);
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return `https://www.youtube.com/embed/${id}`;
      }
    }
  } catch {
    return null;
  }
  return null;
}

let useStaticMode = false;

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (useStaticMode) {
    return handleStaticFallback<T>(path, init);
  }
  const headers = new Headers(init.headers);
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  let res: Response;
  try {
    res = await fetch(path, { cache: 'no-store', ...init, headers });
  } catch (err) {
    if (path.startsWith('/api/')) {
      useStaticMode = true;
      return handleStaticFallback<T>(path, init);
    }
    throw err;
  }
  const contentType = res.headers.get('content-type') || '';
  if (path.startsWith('/api/') && !contentType.includes('application/json')) {
    useStaticMode = true;
    return handleStaticFallback<T>(path, init);
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(String(data.error || `Permintaan gagal (HTTP ${res.status})`));
  }
  return data as T;
}

export async function fetchAuthStatus() {
  return apiFetch<{
    session: SessionInfo | null;
    hasEnvPasscode: boolean;
    needsFirstRunSetup: boolean;
  }>('/api/auth/status');
}

export async function setupFirstTeacher(payload: {
  name: string;
  email: string;
  nip: string;
  password: string;
  rememberMe?: boolean;
}) {
  return apiFetch<{ token: string; user: UserAccount }>('/api/auth/teacher/setup', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function loginTeacher(payload: {
  email: string;
  password: string;
  name?: string;
  nip?: string;
  rememberMe?: boolean;
}) {
  return apiFetch<{ token: string; user: UserAccount }>('/api/auth/teacher/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function loginStudent(payload: {
  name: string;
  nis: string;
  className: string;
  email?: string;
  rememberMe?: boolean;
}) {
  return apiFetch<{ token: string; user: UserAccount; sheetsSynced: boolean }>('/api/auth/student/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchBootstrap(sync = false) {
  return apiFetch<BootstrapResponse>(sync ? '/api/bootstrap?sync=1' : '/api/bootstrap');
}

export async function createSubject(payload: {
  code: string;
  name: string;
  gradeLevel: 'X' | 'XI' | 'XII' | 'Semua';
  teacherName: string;
  description: string;
}) {
  return apiFetch<{ subject: Subject; sheetsSynced: boolean; sheetsMessage?: string }>('/api/subjects', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteSubject(id: string) {
  return apiFetch<{ ok: boolean }>(`/api/subjects/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function createClassRoom(payload: {
  name: string;
  gradeLevel: 'X' | 'XI' | 'XII';
  homeroomTeacher: string;
  academicYear: string;
  capacity: number;
}) {
  return apiFetch<{ classRoom: ClassRoom; sheetsSynced: boolean; sheetsMessage?: string }>('/api/classes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteClassRoom(id: string) {
  return apiFetch<{ ok: boolean }>(`/api/classes/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function createStudent(payload: {
  name: string;
  nis: string;
  className: string;
  email?: string;
}) {
  return apiFetch<{ student: UserAccount; sheetsSynced: boolean; sheetsMessage?: string }>('/api/students', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteStudent(id: string) {
  return apiFetch<{ ok: boolean }>(`/api/students/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function uploadMaterialFile(file: File) {
  const form = new FormData();
  form.append('file', file);
  return apiFetch<{ fileUrl: string; fileName: string; size: number; htmlContent?: string }>('/api/upload', {
    method: 'POST',
    body: form,
  });
}

export async function createMaterial(payload: {
  title: string;
  subjectId: string;
  subjectName?: string;
  className: string;
  type: MaterialType;
  fileUrl: string;
  fileName: string;
  htmlContent?: string;
  summary: string;
}) {
  return apiFetch<{ material: Material; sheetsSynced: boolean; sheetsMessage?: string }>('/api/materials', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateMaterial(
  id: string,
  payload: {
    title: string;
    subjectId: string;
    subjectName?: string;
    className: string;
    type: MaterialType;
    fileUrl: string;
    fileName: string;
    htmlContent?: string;
    summary: string;
  }
) {
  return apiFetch<{ material: Material; sheetsSynced: boolean; sheetsMessage?: string }>(
    `/api/materials/${encodeURIComponent(id)}`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    }
  );
}

export async function deleteMaterial(id: string) {
  return apiFetch<{ ok: boolean }>(`/api/materials/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function createQuiz(payload: {
  title: string;
  subjectId: string;
  className: string;
  durationMinutes: number;
  passingScore: number;
  questions: Array<{ prompt: string; options: string[]; correctIndex: number; explanation: string }>;
}) {
  return apiFetch<{ quiz: Quiz; sheetsSynced: boolean; sheetsMessage?: string }>('/api/quizzes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteQuiz(id: string) {
  return apiFetch<{ ok: boolean }>(`/api/quizzes/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function submitQuizAnswers(
  quizId: string,
  answers: Record<string, number>,
  timeSpentSec: number
) {
  return apiFetch<QuizSubmissionFeedback>(`/api/quizzes/${encodeURIComponent(quizId)}/submit`, {
    method: 'POST',
    body: JSON.stringify({ answers, timeSpentSec }),
  });
}

export async function saveSheetsConfig(payload: { url: string; secret: string; clear?: boolean }) {
  return apiFetch<{ status: SheetsStatus }>('/api/sheets/config', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function testSheetsConnection() {
  return apiFetch<{ status: SheetsStatus; info: Record<string, unknown> }>('/api/sheets/test', {
    method: 'POST',
  });
}

export async function syncAllToSheets() {
  return apiFetch<{ status: SheetsStatus; result: Record<string, unknown> }>('/api/sheets/sync-all', {
    method: 'POST',
  });
}

export async function pullFromSheets() {
  return apiFetch<{ status: SheetsStatus; analytics: AnalyticsSummary }>('/api/sheets/pull', {
    method: 'POST',
  });
}
