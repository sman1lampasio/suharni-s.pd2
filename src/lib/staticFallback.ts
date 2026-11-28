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
} from '../types';
import type { BootstrapResponse, SessionInfo } from './api';

interface StaticTeacherCred {
  id: string;
  name: string;
  identifier: string;
  email: string;
  password: string;
  createdAt: string;
}

interface StaticStore {
  teacherCreds: StaticTeacherCred[];
  users: UserAccount[];
  classes: ClassRoom[];
  subjects: Subject[];
  materials: Material[];
  quizzes: Quiz[];
  results: EvaluationResult[];
  sheetsUrl: string;
  sheetsSecret: string;
  lastSyncAt: string | null;
  lastSyncStatus: 'idle' | 'ok' | 'error';
  lastSyncMessage: string;
  spreadsheetName?: string;
  spreadsheetUrl?: string;
}

const STATIC_STORE_KEY = 'lentera_static_store_v1';
const STATIC_SESSION_KEY = 'lentera_static_session_v1';

function createInitialMaterials(): Material[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'mat-1',
      title: 'Simulasi Teori Tumbukan & Faktor Laju Reaksi Kimia',
      subjectId: 'sub-kim-xi',
      subjectName: 'Kimia XI · Termokimia, Laju & Asam-Basa',
      className: 'XI MIPA 1',
      type: 'html',
      fileUrl: '',
      fileName: 'simulasi-laju-reaksi-kimia.html',
      coverImage: './src/assets/images/cover_kimia_titrasi_1795331483382.jpg',
      summary:
        'Eksperimen virtual pengaruh konsentrasi HCl, suhu reaksi, luas permukaan CaCO₃, dan katalis terhadap laju pembentukan gas CO₂.',
      createdBy: 'Suharni, S.Pd.',
      createdAt: now,
    },
    {
      id: 'mat-2',
      title: 'Poster Atlas Struktur Atom, Orbital & Ikatan Kimia',
      subjectId: 'sub-kim-x',
      subjectName: 'Kimia X · Struktur Atom & Ikatan Kimia',
      className: 'X MIPA 1',
      type: 'gambar',
      fileUrl: './src/assets/images/cover_kimia_struktur_1795331483244.jpg',
      fileName: 'poster-struktur-atom-ikatan.jpg',
      coverImage: './src/assets/images/cover_kimia_struktur_1795331483244.jpg',
      summary:
        'Infografis resolusi tinggi lintasan elektron Bohr, geometri molekul kovalen H₂O & CH₄, dan klasifikasi blok s-p-d-f tabel periodik.',
      createdBy: 'Suharni, S.Pd.',
      createdAt: now,
    },
    {
      id: 'mat-3',
      title: 'E-Book Modul Kimia: Termokimia & Perubahan Entalpi (ΔH)',
      subjectId: 'sub-kim-xi',
      subjectName: 'Kimia XI · Termokimia, Laju & Asam-Basa',
      className: 'XI MIPA 1',
      type: 'ebook',
      fileUrl: '',
      fileName: 'modul-kimia-termokimia.html',
      summary:
        'Bahan bacaan lengkap reaksi eksoterm dan endoterm, kalorimetri (q = m·c·ΔT), Hukum Hess, dan energi ikatan rata-rata.',
      createdBy: 'Suharni, S.Pd.',
      createdAt: now,
    },
    {
      id: 'mat-4',
      title: 'Simulasi Laboratorium Virtual: Kurva Titrasi Asam-Basa & pH',
      subjectId: 'sub-kim-xi',
      subjectName: 'Kimia XI · Termokimia, Laju & Asam-Basa',
      className: 'XI MIPA 2',
      type: 'html',
      fileUrl: '',
      fileName: 'simulasi-titrasi-ph.html',
      coverImage: './src/assets/images/cover_kimia_titrasi_1795331483382.jpg',
      summary:
        'Tambahkan volume NaOH 0,1 M ke dalam HCl 0,1 M untuk mengamati lonjakan pH titik ekuivalen dan perubahan warna indikator PP.',
      createdBy: 'Suharni, S.Pd.',
      createdAt: now,
    },
    {
      id: 'mat-5',
      title: 'Video Konsep Sel Volta, Potensial Elektroda & Elektrolisis',
      subjectId: 'sub-kim-xii',
      subjectName: 'Kimia XII · Sifat Koligatif & Elektrokimia',
      className: 'XII MIPA 1',
      type: 'video',
      fileUrl: 'https://www.youtube.com/watch?v=9V-2v2uE0lM',
      fileName: 'video-elektrokimia-sma',
      coverImage: './src/assets/images/cover_kimia_titrasi_1795331483382.jpg',
      summary:
        'Pembahasan prinsip kerja jembatan garam pada sel Volta Zn-Cu, deret Volta, dan perhitungan hukum Faraday pada elektrolisis.',
      createdBy: 'Suharni, S.Pd.',
      createdAt: now,
    },
    {
      id: 'mat-6',
      title: 'LKPD Praktikum Kimia: Stoikiometri & Laju Reaksi',
      subjectId: 'sub-kim-xi',
      subjectName: 'Kimia XI · Termokimia, Laju & Asam-Basa',
      className: 'XI MIPA 1',
      type: 'dokumen',
      fileUrl: '',
      fileName: 'LKPD-Kimia-Stoikiometri.html',
      summary:
        'Lembar kerja praktikum reaksi CaCO₃ + HCl, perhitungan pereaksi pembatas, dan analisis data kenaikan suhu.',
      createdBy: 'Suharni, S.Pd.',
      createdAt: now,
    },
  ];
}

function defaultStaticStore(): StaticStore {
  const envUrl = (import.meta.env?.VITE_APPS_SCRIPT_URL as string | undefined)?.trim() || '';
  return {
    teacherCreds: [],
    users: [],
    classes: [],
    subjects: [],
    materials: createInitialMaterials(),
    quizzes: [],
    results: [],
    sheetsUrl: envUrl,
    sheetsSecret: '',
    lastSyncAt: null,
    lastSyncStatus: 'idle',
    lastSyncMessage: envUrl
      ? 'Terhubung ke Google Apps Script (mode statis)'
      : 'Mode statis aktif · Hubungkan Web App URL Apps Script di tab Apps Script & Sheets',
  };
}

function loadStaticStore(): StaticStore {
  try {
    const raw = window.localStorage.getItem(STATIC_STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StaticStore>;
      return {
        ...defaultStaticStore(),
        ...parsed,
        materials: Array.isArray(parsed.materials) && parsed.materials.length > 0 ? parsed.materials : createInitialMaterials(),
      };
    }
  } catch {
    // Ignore storage parse error
  }
  const initial = defaultStaticStore();
  saveStaticStore(initial);
  return initial;
}

function saveStaticStore(store: StaticStore): void {
  try {
    window.localStorage.setItem(STATIC_STORE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota error
  }
}

export function getStaticSession(): SessionInfo | null {
  try {
    const raw = window.localStorage.getItem(STATIC_SESSION_KEY) || window.sessionStorage.getItem(STATIC_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SessionInfo;
  } catch {
    return null;
  }
}

function setStaticSession(session: SessionInfo | null, remember = true): void {
  try {
    if (!session) {
      window.localStorage.removeItem(STATIC_SESSION_KEY);
      window.sessionStorage.removeItem(STATIC_SESSION_KEY);
    } else if (remember) {
      window.localStorage.setItem(STATIC_SESSION_KEY, JSON.stringify(session));
    } else {
      window.sessionStorage.setItem(STATIC_SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage error
  }
}

function buildStaticAnalytics(store: StaticStore): AnalyticsSummary {
  const students = store.users.filter((u) => u.role === 'student');
  const results = store.results;
  const totalSubmissions = results.length;
  const avg = totalSubmissions
    ? Math.round((results.reduce((acc, r) => acc + r.score, 0) / totalSubmissions) * 10) / 10
    : 0;
  const passCount = results.filter((r) => r.status === 'Tuntas').length;
  const passRate = totalSubmissions ? Math.round((passCount / totalSubmissions) * 100) : 0;

  return {
    totalStudents: students.length,
    totalMaterials: store.materials.length,
    totalQuizzes: store.quizzes.length,
    totalSubmissions,
    averageScore: avg,
    passRate,
    bySubject: store.subjects.map((sub) => {
      const subRes = results.filter((r) => r.subjectId === sub.id);
      const subAvg = subRes.length
        ? Math.round((subRes.reduce((acc, r) => acc + r.score, 0) / subRes.length) * 10) / 10
        : 0;
      const subPass = subRes.length
        ? Math.round((subRes.filter((r) => r.status === 'Tuntas').length / subRes.length) * 100)
        : 0;
      return {
        subjectId: sub.id,
        subjectName: sub.name,
        averageScore: subAvg,
        submissions: subRes.length,
        passRate: subPass,
      };
    }),
    byClass: store.classes.map((cls) => {
      const clsRes = results.filter((r) => r.className === cls.name);
      const clsAvg = clsRes.length
        ? Math.round((clsRes.reduce((acc, r) => acc + r.score, 0) / clsRes.length) * 10) / 10
        : 0;
      return {
        className: cls.name,
        averageScore: clsAvg,
        submissions: clsRes.length,
        studentCount: students.filter((s) => s.className === cls.name).length,
      };
    }),
  };
}

function getStaticSheetsStatus(store: StaticStore, includeUrl: boolean): SheetsStatus {
  const url = store.sheetsUrl || '';
  const masked = url ? `${url.slice(0, 42)}...${url.slice(-10)}` : '';
  return {
    configured: Boolean(url),
    url: includeUrl ? url : undefined,
    urlMasked: masked,
    hasSecret: Boolean(store.sheetsSecret),
    lastSyncAt: store.lastSyncAt,
    lastSyncStatus: store.lastSyncStatus,
    lastSyncMessage: store.lastSyncMessage,
    spreadsheetName: store.spreadsheetName,
    spreadsheetUrl: store.spreadsheetUrl,
  };
}

async function callAppsScriptFromBrowserGet(store: StaticStore, action: string): Promise<Record<string, unknown>> {
  const target = new URL(store.sheetsUrl);
  target.searchParams.set('action', action);
  if (store.sheetsSecret) target.searchParams.set('secret', store.sheetsSecret);
  const res = await fetch(target.toString(), { method: 'GET', redirect: 'follow' });
  const json = (await res.json()) as Record<string, unknown>;
  if (!json.ok) throw new Error(String(json.error || 'Apps Script mengembalikan error'));
  return json;
}

async function callAppsScriptFromBrowserPost(
  store: StaticStore,
  body: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const res = await fetch(store.sheetsUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...body, secret: store.sheetsSecret || '' }),
    redirect: 'follow',
  });
  const json = (await res.json()) as Record<string, unknown>;
  if (!json.ok) throw new Error(String(json.error || 'Apps Script mengembalikan error'));
  return json;
}

async function tryStaticSheetsUpsert(store: StaticStore, sheet: string, item: unknown): Promise<{ synced: boolean; message?: string }> {
  if (!store.sheetsUrl) return { synced: false };
  try {
    await callAppsScriptFromBrowserPost(store, { action: 'upsert', sheet, item });
    store.lastSyncAt = new Date().toISOString();
    store.lastSyncStatus = 'ok';
    store.lastSyncMessage = `Tersinkron ke sheet ${sheet}`;
    saveStaticStore(store);
    return { synced: true, message: `Tersimpan di Google Sheets (${sheet})` };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal sinkronisasi ke Apps Script';
    store.lastSyncStatus = 'error';
    store.lastSyncMessage = msg;
    saveStaticStore(store);
    return { synced: false, message: msg };
  }
}

async function pullStaticFromSheets(store: StaticStore): Promise<void> {
  if (!store.sheetsUrl) return;
  const response = await callAppsScriptFromBrowserGet(store, 'getAll');
  const data = response.data as Record<string, Array<Record<string, unknown>>> | undefined;
  if (data) {
    if (Array.isArray(data.Users) && data.Users.length > 0) {
      store.users = data.Users.filter((u) => u && u.id && u.name) as unknown as UserAccount[];
    }
    if (Array.isArray(data.Mapel) && data.Mapel.length > 0) {
      store.subjects = data.Mapel.filter((s) => s && s.id && s.name) as unknown as Subject[];
    }
    if (Array.isArray(data.Kelas) && data.Kelas.length > 0) {
      store.classes = data.Kelas.filter((c) => c && c.id && c.name).map((c) => ({
        ...(c as unknown as ClassRoom),
        capacity: Number(c.capacity) || 32,
      }));
    }
    if (Array.isArray(data.Materi) && data.Materi.length > 0) {
      const existingById = new Map(store.materials.map((m) => [m.id, m]));
      const pulledMaterials = data.Materi.filter((r) => r && r.id && r.title).map((row) => {
        const id = String(row.id);
        const existing = existingById.get(id);
        const rowHtml = typeof row.htmlContent === 'string' && row.htmlContent.trim() ? row.htmlContent : undefined;
        const type = String(row.type || existing?.type || 'dokumen') as MaterialType;
        const fileUrl = String(row.fileUrl || existing?.fileUrl || '');
        return {
          id,
          title: String(row.title || ''),
          subjectId: String(row.subjectId || 'sub-umum'),
          subjectName: String(row.subjectName || 'Kimia SMA (Umum)'),
          className: String(row.className || 'Semua Kelas'),
          type,
          fileUrl,
          fileName: String(row.fileName || row.title || ''),
          htmlContent: rowHtml || existing?.htmlContent,
          coverImage: existing?.coverImage || (type === 'gambar' && fileUrl ? fileUrl : undefined),
          summary: String(row.summary || ''),
          createdBy: String(row.createdBy || 'Guru Pengampu'),
          createdAt: String(row.createdAt || new Date().toISOString()),
        } satisfies Material;
      });
      const pulledIds = new Set(pulledMaterials.map((m) => m.id));
      const fallback = store.materials.filter((m) => !pulledIds.has(m.id) && /^mat-[1-6]$/.test(m.id));
      store.materials = [...pulledMaterials, ...fallback];
    }
    if (Array.isArray(data.Kuis) && data.Kuis.length > 0) {
      store.quizzes = data.Kuis.filter((r) => r && r.id && r.title).map((row) => {
        let questions: Quiz['questions'] = [];
        try {
          const parsed = typeof row.questionsJson === 'string' ? JSON.parse(row.questionsJson) : row.questionsJson;
          if (Array.isArray(parsed)) questions = parsed;
        } catch {
          questions = [];
        }
        return {
          id: String(row.id),
          title: String(row.title || ''),
          subjectId: String(row.subjectId || 'sub-umum'),
          subjectName: String(row.subjectName || 'Kimia SMA (Umum)'),
          className: String(row.className || 'Semua Kelas'),
          durationMinutes: Number(row.durationMinutes) || 30,
          passingScore: Number(row.passingScore) || 75,
          questions,
          createdBy: String(row.createdBy || 'Guru Pengampu'),
          createdAt: String(row.createdAt || new Date().toISOString()),
        } satisfies Quiz;
      });
    }
    if (Array.isArray(data.HasilEvaluasi) && data.HasilEvaluasi.length > 0) {
      store.results = data.HasilEvaluasi.filter((r) => r && r.id).map((r) => ({
        ...(r as unknown as EvaluationResult),
        score: Number(r.score) || 0,
        correctCount: Number(r.correctCount) || 0,
        totalQuestions: Number(r.totalQuestions) || 0,
        timeSpentSec: Number(r.timeSpentSec) || 0,
      }));
    }
  }
  store.lastSyncAt = new Date().toISOString();
  store.lastSyncStatus = 'ok';
  store.lastSyncMessage = 'Data disinkronkan dari Google Sheets';
  saveStaticStore(store);
}

function genId(prefix: string): string {
  const rand = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}

export async function handleStaticFallback<T>(path: string, init: RequestInit = {}): Promise<T> {
  const store = loadStaticStore();
  const method = (init.method || 'GET').toUpperCase();
  const cleanPath = path.split('?')[0];
  const session = getStaticSession();
  let body: Record<string, unknown> = {};
  if (typeof init.body === 'string') {
    try {
      body = JSON.parse(init.body) as Record<string, unknown>;
    } catch {
      body = {};
    }
  }

  if (cleanPath === '/api/auth/status') {
    return {
      session,
      hasEnvPasscode: false,
      needsFirstRunSetup: store.teacherCreds.length === 0,
    } as T;
  }

  if (cleanPath === '/api/auth/teacher/setup' && method === 'POST') {
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const nip = String(body.nip || '198501012010011001').trim();
    const password = String(body.password || '');
    if (!name || !email || password.length < 6) {
      throw new Error('Nama, email, dan kata sandi (min. 6 karakter) wajib diisi.');
    }
    const id = genId('usr-t');
    const createdAt = new Date().toISOString();
    store.teacherCreds.push({ id, name, identifier: nip, email, password, createdAt });
    const user: UserAccount = { id, role: 'teacher', name, identifier: nip, className: 'Pengampu', email, createdAt };
    store.users.unshift(user);
    saveStaticStore(store);
    const nextSession: SessionInfo = { sub: id, role: 'teacher', name, identifier: nip, className: 'Pengampu', email };
    setStaticSession(nextSession, body.rememberMe !== false);
    return { token: `static-${id}`, user } as T;
  }

  if (cleanPath === '/api/auth/teacher/login' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const cred = store.teacherCreds.find((c) => c.email === email && c.password === password);
    if (!cred) throw new Error('Email atau kata sandi guru tidak sesuai.');
    const user: UserAccount = {
      id: cred.id,
      role: 'teacher',
      name: cred.name,
      identifier: cred.identifier,
      className: 'Pengampu',
      email: cred.email,
      createdAt: cred.createdAt,
    };
    const nextSession: SessionInfo = {
      sub: user.id,
      role: 'teacher',
      name: user.name,
      identifier: user.identifier,
      className: 'Pengampu',
      email: user.email,
    };
    setStaticSession(nextSession, body.rememberMe !== false);
    return { token: `static-${user.id}`, user } as T;
  }

  if (cleanPath === '/api/auth/student/login' && method === 'POST') {
    const name = String(body.name || '').trim();
    const nis = String(body.nis || '').trim();
    const className = String(body.className || '').trim();
    const email = String(body.email || `${nis}@siswa.sch.id`).trim().toLowerCase();
    if (!name || !nis || !className) throw new Error('Nama lengkap, NIS, dan kelas wajib diisi.');
    const id = genId('usr-s');
    const user: UserAccount = { id, role: 'student', name, identifier: nis, className, email, createdAt: new Date().toISOString() };
    store.users.unshift(user);
    saveStaticStore(store);
    const syncInfo = await tryStaticSheetsUpsert(store, 'Users', user);
    setStaticSession({ sub: id, role: 'student', name, identifier: nis, className, email }, body.rememberMe !== false);
    return { token: `static-${id}`, user, sheetsSynced: syncInfo.synced } as T;
  }

  if (cleanPath === '/api/bootstrap') {
    if (store.sheetsUrl && path.includes('sync=1')) {
      try {
        await pullStaticFromSheets(store);
      } catch {
        // Keep cached static store if Sheets request fails
      }
    }
    const isTeacher = session?.role === 'teacher';
    const resp: BootstrapResponse = {
      appUrl: window.location.origin + window.location.pathname,
      classes: store.classes,
      subjects: store.subjects,
      materials: store.materials,
      quizzes: store.quizzes,
      users: isTeacher ? store.users : [],
      results: isTeacher ? store.results : [],
      analytics: isTeacher ? buildStaticAnalytics(store) : null,
      sheetsStatus: getStaticSheetsStatus(store, isTeacher),
    };
    return resp as T;
  }

  if (cleanPath === '/api/subjects' && method === 'POST') {
    const code = String(body.code || '').trim().toUpperCase();
    const name = String(body.name || '').trim();
    if (!code || !name) throw new Error('Kode dan nama mata pelajaran wajib diisi.');
    const subject: Subject = {
      id: genId('sub'),
      code,
      name,
      gradeLevel: (String(body.gradeLevel || 'Semua') as Subject['gradeLevel']),
      teacherName: String(body.teacherName || session?.name || 'Guru Pengampu'),
      description: String(body.description || ''),
      createdAt: new Date().toISOString(),
    };
    store.subjects.push(subject);
    saveStaticStore(store);
    const syncInfo = await tryStaticSheetsUpsert(store, 'Mapel', subject);
    return { subject, sheetsSynced: syncInfo.synced, sheetsMessage: syncInfo.message } as T;
  }

  if (cleanPath.startsWith('/api/subjects/') && method === 'DELETE') {
    const id = decodeURIComponent(cleanPath.slice('/api/subjects/'.length));
    store.subjects = store.subjects.filter((s) => s.id !== id);
    saveStaticStore(store);
    return { ok: true } as T;
  }

  if (cleanPath === '/api/classes' && method === 'POST') {
    const name = String(body.name || '').trim();
    if (!name) throw new Error('Nama kelas wajib diisi.');
    const classRoom: ClassRoom = {
      id: genId('cls'),
      name,
      gradeLevel: (String(body.gradeLevel || 'X') as ClassRoom['gradeLevel']),
      homeroomTeacher: String(body.homeroomTeacher || session?.name || 'Suharni, S.Pd'),
      academicYear: String(body.academicYear || '2025/2026'),
      capacity: Number(body.capacity) || 32,
    };
    store.classes.push(classRoom);
    saveStaticStore(store);
    const syncInfo = await tryStaticSheetsUpsert(store, 'Kelas', classRoom);
    return { classRoom, sheetsSynced: syncInfo.synced, sheetsMessage: syncInfo.message } as T;
  }

  if (cleanPath.startsWith('/api/classes/') && method === 'DELETE') {
    const id = decodeURIComponent(cleanPath.slice('/api/classes/'.length));
    store.classes = store.classes.filter((c) => c.id !== id);
    saveStaticStore(store);
    return { ok: true } as T;
  }

  if (cleanPath === '/api/students' && method === 'POST') {
    const name = String(body.name || '').trim();
    const nis = String(body.nis || '').trim();
    const className = String(body.className || '').trim();
    if (!name || !nis || !className) throw new Error('Nama, NIS, dan kelas siswa wajib diisi.');
    const student: UserAccount = {
      id: genId('usr-s'),
      role: 'student',
      name,
      identifier: nis,
      className,
      email: String(body.email || `${nis}@siswa.sch.id`).trim().toLowerCase(),
      createdAt: new Date().toISOString(),
    };
    store.users.unshift(student);
    saveStaticStore(store);
    const syncInfo = await tryStaticSheetsUpsert(store, 'Users', student);
    return { student, sheetsSynced: syncInfo.synced, sheetsMessage: syncInfo.message } as T;
  }

  if (cleanPath.startsWith('/api/students/') && method === 'DELETE') {
    const id = decodeURIComponent(cleanPath.slice('/api/students/'.length));
    store.users = store.users.filter((u) => u.id !== id);
    saveStaticStore(store);
    return { ok: true } as T;
  }

  if (cleanPath === '/api/materials' && method === 'POST') {
    const title = String(body.title || '').trim();
    const type = String(body.type || 'dokumen') as MaterialType;
    if (!title) throw new Error('Judul dan tipe materi wajib diisi.');
    const matchedSub = store.subjects.find((s) => s.id === body.subjectId);
    const material: Material = {
      id: genId('mat'),
      title,
      subjectId: matchedSub?.id || String(body.subjectId || 'sub-umum'),
      subjectName: matchedSub?.name || String(body.subjectName || 'Kimia SMA (Umum)'),
      className: String(body.className || 'Semua Kelas'),
      type,
      fileUrl: String(body.fileUrl || ''),
      fileName: String(body.fileName || title),
      htmlContent: typeof body.htmlContent === 'string' && body.htmlContent.trim() ? body.htmlContent : undefined,
      summary: String(body.summary || ''),
      createdBy: session?.name || 'Suharni, S.Pd.',
      createdAt: new Date().toISOString(),
    };
    store.materials.unshift(material);
    saveStaticStore(store);
    const syncInfo = await tryStaticSheetsUpsert(store, 'Materi', material);
    return { material, sheetsSynced: syncInfo.synced, sheetsMessage: syncInfo.message } as T;
  }

  if (cleanPath.startsWith('/api/materials/') && method === 'PUT') {
    const id = decodeURIComponent(cleanPath.slice('/api/materials/'.length));
    const idx = store.materials.findIndex((m) => m.id === id);
    if (idx === -1) throw new Error('Materi tidak ditemukan.');
    const existing = store.materials[idx];
    const updated: Material = {
      ...existing,
      title: String(body.title || existing.title),
      subjectId: String(body.subjectId || existing.subjectId),
      subjectName: String(body.subjectName || existing.subjectName),
      className: String(body.className || existing.className),
      type: (String(body.type || existing.type) as MaterialType),
      fileUrl: String(body.fileUrl ?? existing.fileUrl),
      fileName: String(body.fileName || existing.fileName),
      htmlContent: typeof body.htmlContent === 'string' && body.htmlContent.trim() ? body.htmlContent : undefined,
      summary: String(body.summary ?? existing.summary),
    };
    store.materials[idx] = updated;
    saveStaticStore(store);
    const syncInfo = await tryStaticSheetsUpsert(store, 'Materi', updated);
    return { material: updated, sheetsSynced: syncInfo.synced, sheetsMessage: syncInfo.message } as T;
  }

  if (cleanPath.startsWith('/api/materials/') && method === 'DELETE') {
    const id = decodeURIComponent(cleanPath.slice('/api/materials/'.length));
    store.materials = store.materials.filter((m) => m.id !== id);
    saveStaticStore(store);
    return { ok: true } as T;
  }

  if (cleanPath === '/api/quizzes' && method === 'POST') {
    const sub = store.subjects.find((s) => s.id === body.subjectId);
    const quiz: Quiz = {
      id: genId('qz'),
      title: String(body.title || ''),
      subjectId: sub?.id || String(body.subjectId || 'sub-umum'),
      subjectName: sub?.name || 'Kimia SMA (Umum)',
      className: String(body.className || 'Semua Kelas'),
      durationMinutes: Number(body.durationMinutes) || 20,
      passingScore: Number(body.passingScore) || 75,
      questions: (Array.isArray(body.questions) ? body.questions : []).map((q: Record<string, unknown>) => ({
        id: genId('q'),
        prompt: String(q.prompt || ''),
        options: Array.isArray(q.options) ? q.options.map(String) : [],
        correctIndex: Number(q.correctIndex) || 0,
        explanation: String(q.explanation || ''),
      })),
      createdBy: session?.name || 'Suharni, S.Pd.',
      createdAt: new Date().toISOString(),
    };
    store.quizzes.unshift(quiz);
    saveStaticStore(store);
    const syncInfo = await tryStaticSheetsUpsert(store, 'Kuis', {
      ...quiz,
      questionsJson: JSON.stringify(quiz.questions),
    });
    return { quiz, sheetsSynced: syncInfo.synced, sheetsMessage: syncInfo.message } as T;
  }

  if (cleanPath.startsWith('/api/quizzes/') && cleanPath.endsWith('/submit') && method === 'POST') {
    const quizId = decodeURIComponent(cleanPath.slice('/api/quizzes/'.length, -'/submit'.length));
    const quiz = store.quizzes.find((q) => q.id === quizId);
    if (!quiz) throw new Error('Paket kuis tidak ditemukan.');
    const answers = (body.answers || {}) as Record<string, number>;
    let correctCount = 0;
    const review = quiz.questions.map((q) => {
      const selectedIndex = Number(answers[q.id] ?? -1);
      const correctIndex = Number(q.correctIndex ?? 0);
      const isCorrect = selectedIndex === correctIndex;
      if (isCorrect) correctCount++;
      return {
        questionId: q.id,
        prompt: q.prompt,
        selectedIndex,
        correctIndex,
        isCorrect,
        explanation: q.explanation || '',
        options: q.options,
      };
    });
    const score = quiz.questions.length ? Math.round((correctCount / quiz.questions.length) * 100) : 0;
    const result: EvaluationResult = {
      id: genId('res'),
      studentId: session?.sub || 'guest',
      studentName: session?.name || 'Siswa',
      studentNis: session?.identifier || '-',
      className: session?.className || quiz.className,
      subjectId: quiz.subjectId,
      subjectName: quiz.subjectName,
      quizId: quiz.id,
      quizTitle: quiz.title,
      score,
      correctCount,
      totalQuestions: quiz.questions.length,
      timeSpentSec: Number(body.timeSpentSec) || 0,
      status: score >= quiz.passingScore ? 'Tuntas' : 'Remedial',
      submittedAt: new Date().toISOString(),
    };
    store.results.unshift(result);
    saveStaticStore(store);
    const syncInfo = await tryStaticSheetsUpsert(store, 'HasilEvaluasi', result);
    const feedback: QuizSubmissionFeedback = {
      result,
      review,
      sheetsSynced: syncInfo.synced,
      sheetsMessage: syncInfo.message,
    };
    return feedback as T;
  }

  if (cleanPath.startsWith('/api/quizzes/') && method === 'DELETE') {
    const id = decodeURIComponent(cleanPath.slice('/api/quizzes/'.length));
    store.quizzes = store.quizzes.filter((q) => q.id !== id);
    saveStaticStore(store);
    return { ok: true } as T;
  }

  if (cleanPath === '/api/sheets/config' && method === 'POST') {
    if (body.clear) {
      store.sheetsUrl = '';
      store.sheetsSecret = '';
      store.lastSyncStatus = 'idle';
      store.lastSyncMessage = 'Integrasi diputuskan.';
    } else {
      store.sheetsUrl = String(body.url || store.sheetsUrl || '').trim();
      if (typeof body.secret === 'string' && body.secret.trim()) {
        store.sheetsSecret = body.secret.trim();
      }
      store.lastSyncStatus = 'idle';
      store.lastSyncMessage = 'Konfigurasi tersimpan di browser.';
    }
    saveStaticStore(store);
    return { status: getStaticSheetsStatus(store, true) } as T;
  }

  if (cleanPath === '/api/sheets/test' && method === 'POST') {
    if (!store.sheetsUrl) throw new Error('Masukkan URL Web App Apps Script terlebih dahulu.');
    const info = await callAppsScriptFromBrowserPost(store, { action: 'init' });
    store.lastSyncAt = new Date().toISOString();
    store.lastSyncStatus = 'ok';
    store.spreadsheetName = String(info.spreadsheetName || 'Google Sheets');
    store.spreadsheetUrl = String(info.spreadsheetUrl || '');
    store.lastSyncMessage = `Terhubung ke "${store.spreadsheetName}"`;
    saveStaticStore(store);
    return { status: getStaticSheetsStatus(store, true), info } as T;
  }

  if (cleanPath === '/api/sheets/pull' && method === 'POST') {
    if (!store.sheetsUrl) throw new Error('URL Web App Apps Script belum dikonfigurasi.');
    await pullStaticFromSheets(store);
    return { status: getStaticSheetsStatus(store, true), analytics: buildStaticAnalytics(store) } as T;
  }

  if (cleanPath === '/api/sheets/sync-all' && method === 'POST') {
    if (!store.sheetsUrl) throw new Error('URL Web App Apps Script belum dikonfigurasi.');
    const result = await callAppsScriptFromBrowserPost(store, {
      action: 'syncAll',
      payload: {
        Users: store.users,
        Mapel: store.subjects,
        Kelas: store.classes,
        Materi: store.materials,
        Kuis: store.quizzes.map((q) => ({ ...q, questionsJson: JSON.stringify(q.questions) })),
        HasilEvaluasi: store.results,
      },
    });
    store.lastSyncAt = new Date().toISOString();
    store.lastSyncStatus = 'ok';
    store.lastSyncMessage = 'Seluruh data tersinkron ke Google Sheets';
    saveStaticStore(store);
    return { status: getStaticSheetsStatus(store, true), result } as T;
  }

  if (cleanPath === '/api/upload' && method === 'POST') {
    throw new Error('Unggah file langsung memerlukan server Node.js. Gunakan tautan URL atau tempel kode HTML.');
  }

  throw new Error('Layanan backend belum tersedia pada mode hosting statis ini.');
}
