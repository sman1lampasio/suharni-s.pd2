import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type { ClassRoom, EvaluationResult, Material, Quiz, Subject, UserAccount } from '../types';

const BOOTSTRAP_ADMIN_EMAIL = 'hamdani.sma3@gmail.com';

function sanitizeId(raw: string, fallbackPrefix = 'doc'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function clamp(val: string | undefined, max: number, fallback = ''): string {
  const str = typeof val === 'string' ? val : fallback;
  return str.slice(0, max);
}

export async function isFirebaseAdminUser(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  if (user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) return true;
  const adminPath = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, adminPath);
  }
}

export async function ensureAdminRecordIfBootstrap(): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.email?.toLowerCase() !== BOOTSTRAP_ADMIN_EMAIL) return;
  const path = `admins/${user.uid}`;
  try {
    await setDoc(doc(db, 'admins', user.uid), {
      uid: sanitizeId(user.uid, 'uid'),
      email: clamp(user.email || BOOTSTRAP_ADMIN_EMAIL, 160),
      createdAt: new Date().toISOString().slice(0, 64),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertFirebaseUserProfile(userAccount: UserAccount): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const uid = sanitizeId(user.uid, 'uid');
  const docId = userAccount.role === 'teacher' ? sanitizeId(userAccount.id, 'usr-t') : uid;
  const path = `users/${docId}`;
  const payload = {
    id: docId,
    uid,
    role: userAccount.role,
    name: clamp(userAccount.name, 120, 'Pengguna'),
    identifier: clamp(userAccount.identifier, 64, '-'),
    className: clamp(userAccount.className, 64, 'Umum'),
    email: clamp(userAccount.email || user.email || '', 160, 'user@example.com'),
    createdAt: clamp(userAccount.createdAt, 64, new Date().toISOString()),
  };
  try {
    await setDoc(doc(db, 'users', docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPublishedCurriculumFromFirestore(): Promise<{
  subjects: Subject[];
  classes: ClassRoom[];
  materials: Material[];
  quizzes: Quiz[];
}> {
  const subjects: Subject[] = [];
  const classes: ClassRoom[] = [];
  const materials: Material[] = [];
  const quizzes: Quiz[] = [];

  try {
    const subSnap = await getDocs(query(collection(db, 'subjects'), where('isPublished', '==', true)));
    subSnap.forEach((d) => {
      const data = d.data() as Subject;
      subjects.push({
        id: data.id || d.id,
        code: data.code || '',
        name: data.name || '',
        gradeLevel: data.gradeLevel || 'Semua',
        teacherName: data.teacherName || 'Guru Pengampu',
        description: data.description || '',
        createdAt: data.createdAt || '',
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'subjects');
  }

  try {
    const clsSnap = await getDocs(query(collection(db, 'classes'), where('isPublished', '==', true)));
    clsSnap.forEach((d) => {
      const data = d.data() as ClassRoom;
      classes.push({
        id: data.id || d.id,
        name: data.name || '',
        gradeLevel: data.gradeLevel || 'X',
        homeroomTeacher: data.homeroomTeacher || 'Suharni, S.Pd',
        academicYear: data.academicYear || '2025/2026',
        capacity: Number(data.capacity) || 32,
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'classes');
  }

  try {
    const matSnap = await getDocs(query(collection(db, 'materials'), where('isPublished', '==', true)));
    matSnap.forEach((d) => {
      const data = d.data() as Material;
      materials.push({
        id: data.id || d.id,
        title: data.title || '',
        subjectId: data.subjectId || 'sub-umum',
        subjectName: data.subjectName || 'Kimia SMA (Umum)',
        className: data.className || 'Semua Kelas',
        type: data.type || 'dokumen',
        fileUrl: data.fileUrl || '',
        fileName: data.fileName || '',
        htmlContent: data.htmlContent,
        coverImage: data.coverImage,
        summary: data.summary || '',
        createdBy: data.createdBy || 'Guru Pengampu',
        createdAt: data.createdAt || '',
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'materials');
  }

  try {
    const qzSnap = await getDocs(query(collection(db, 'quizzes'), where('isPublished', '==', true)));
    qzSnap.forEach((d) => {
      const data = d.data() as Quiz;
      quizzes.push({
        id: data.id || d.id,
        title: data.title || '',
        subjectId: data.subjectId || 'sub-umum',
        subjectName: data.subjectName || 'Kimia SMA (Umum)',
        className: data.className || 'Semua Kelas',
        durationMinutes: Number(data.durationMinutes) || 20,
        passingScore: Number(data.passingScore) || 75,
        questions: Array.isArray(data.questions) ? data.questions : [],
        createdBy: data.createdBy || 'Guru Pengampu',
        createdAt: data.createdAt || '',
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'quizzes');
  }

  return { subjects, classes, materials, quizzes };
}

export async function fetchPrivateDataFromFirestore(isTeacher: boolean): Promise<{
  users: UserAccount[];
  results: EvaluationResult[];
}> {
  const user = auth.currentUser;
  if (!user) return { users: [], results: [] };

  const users: UserAccount[] = [];
  const results: EvaluationResult[] = [];

  try {
    const usersQ = isTeacher
      ? collection(db, 'users')
      : query(collection(db, 'users'), where('uid', '==', user.uid));
    const snap = await getDocs(usersQ);
    snap.forEach((d) => {
      const data = d.data() as UserAccount;
      users.push({
        id: data.id || d.id,
        role: data.role,
        name: data.name,
        identifier: data.identifier,
        className: data.className,
        email: data.email,
        createdAt: data.createdAt,
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }

  try {
    const resultsQ = isTeacher
      ? collection(db, 'results')
      : query(collection(db, 'results'), where('studentUid', '==', user.uid));
    const snap = await getDocs(resultsQ);
    snap.forEach((d) => {
      const data = d.data() as EvaluationResult;
      results.push({
        id: data.id || d.id,
        studentId: data.studentId,
        studentName: data.studentName,
        studentNis: data.studentNis,
        className: data.className,
        subjectId: data.subjectId,
        subjectName: data.subjectName,
        quizId: data.quizId,
        quizTitle: data.quizTitle,
        score: Number(data.score) || 0,
        correctCount: Number(data.correctCount) || 0,
        totalQuestions: Number(data.totalQuestions) || 0,
        timeSpentSec: Number(data.timeSpentSec) || 0,
        status: data.status,
        submittedAt: data.submittedAt,
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'results');
  }

  return { users, results };
}

export async function saveSubjectToFirestore(subject: Subject): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const id = sanitizeId(subject.id, 'sub');
  const path = `subjects/${id}`;
  try {
    await setDoc(doc(db, 'subjects', id), {
      id,
      code: clamp(subject.code, 32, 'KODE'),
      name: clamp(subject.name, 140, 'Mapel'),
      gradeLevel: subject.gradeLevel,
      teacherName: clamp(subject.teacherName, 120, 'Guru Pengampu'),
      description: clamp(subject.description, 500, ''),
      isPublished: true,
      ownerUid: sanitizeId(user.uid, 'uid'),
      createdAt: clamp(subject.createdAt, 64, new Date().toISOString()),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSubjectFromFirestore(id: string): Promise<void> {
  if (!auth.currentUser) return;
  const cleanId = sanitizeId(id, 'sub');
  try {
    await deleteDoc(doc(db, 'subjects', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `subjects/${cleanId}`);
  }
}

export async function saveClassToFirestore(cls: ClassRoom): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const id = sanitizeId(cls.id, 'cls');
  const path = `classes/${id}`;
  try {
    await setDoc(doc(db, 'classes', id), {
      id,
      name: clamp(cls.name, 64, 'Kelas'),
      gradeLevel: cls.gradeLevel,
      homeroomTeacher: clamp(cls.homeroomTeacher, 120, 'Suharni, S.Pd'),
      academicYear: clamp(cls.academicYear, 24, '2025/2026'),
      capacity: Math.min(100, Math.max(1, Number(cls.capacity) || 32)),
      isPublished: true,
      ownerUid: sanitizeId(user.uid, 'uid'),
      createdAt: new Date().toISOString().slice(0, 64),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteClassFromFirestore(id: string): Promise<void> {
  if (!auth.currentUser) return;
  const cleanId = sanitizeId(id, 'cls');
  try {
    await deleteDoc(doc(db, 'classes', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `classes/${cleanId}`);
  }
}

export async function saveMaterialToFirestore(material: Material, isUpdate = false): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const id = sanitizeId(material.id, 'mat');
  const path = `materials/${id}`;
  const docRef = doc(db, 'materials', id);
  const fields = {
    title: clamp(material.title, 200, 'Materi'),
    subjectId: sanitizeId(material.subjectId || 'sub-umum', 'sub'),
    subjectName: clamp(material.subjectName, 140, 'Kimia SMA (Umum)'),
    className: clamp(material.className, 64, 'Semua Kelas'),
    type: material.type,
    fileUrl: clamp(material.fileUrl, 2000, ''),
    fileName: clamp(material.fileName, 240, ''),
    ...(material.htmlContent ? { htmlContent: clamp(material.htmlContent, 350000, '') } : {}),
    ...(material.coverImage ? { coverImage: clamp(material.coverImage, 2000, '') } : {}),
    summary: clamp(material.summary, 2000, ''),
    createdBy: clamp(material.createdBy, 120, 'Suharni, S.Pd'),
    isPublished: true,
  };
  try {
    if (isUpdate) {
      const existingSnap = await getDoc(docRef);
      if (existingSnap.exists()) {
        await updateDoc(docRef, {
          ...fields,
          updatedAt: new Date().toISOString().slice(0, 64),
        });
        return;
      }
    }
    await setDoc(docRef, {
      id,
      ...fields,
      ownerUid: sanitizeId(user.uid, 'uid'),
      createdAt: clamp(material.createdAt, 64, new Date().toISOString()),
    });
  } catch (error) {
    handleFirestoreError(error, isUpdate ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteMaterialFromFirestore(id: string): Promise<void> {
  if (!auth.currentUser) return;
  const cleanId = sanitizeId(id, 'mat');
  try {
    await deleteDoc(doc(db, 'materials', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `materials/${cleanId}`);
  }
}

export async function saveQuizToFirestore(quiz: Quiz): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const id = sanitizeId(quiz.id, 'qz');
  const path = `quizzes/${id}`;
  try {
    await setDoc(doc(db, 'quizzes', id), {
      id,
      title: clamp(quiz.title, 200, 'Kuis'),
      subjectId: sanitizeId(quiz.subjectId || 'sub-umum', 'sub'),
      subjectName: clamp(quiz.subjectName, 140, 'Kimia SMA (Umum)'),
      className: clamp(quiz.className, 64, 'Semua Kelas'),
      durationMinutes: Math.min(300, Math.max(1, Number(quiz.durationMinutes) || 20)),
      passingScore: Math.min(100, Math.max(0, Number(quiz.passingScore) || 75)),
      questions: Array.isArray(quiz.questions) ? quiz.questions.slice(0, 100) : [],
      createdBy: clamp(quiz.createdBy, 120, 'Suharni, S.Pd'),
      isPublished: true,
      ownerUid: sanitizeId(user.uid, 'uid'),
      createdAt: clamp(quiz.createdAt, 64, new Date().toISOString()),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteQuizFromFirestore(id: string): Promise<void> {
  if (!auth.currentUser) return;
  const cleanId = sanitizeId(id, 'qz');
  try {
    await deleteDoc(doc(db, 'quizzes', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `quizzes/${cleanId}`);
  }
}

export async function saveResultToFirestore(result: EvaluationResult): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const id = sanitizeId(result.id, 'res');
  const path = `results/${id}`;
  try {
    await setDoc(doc(db, 'results', id), {
      id,
      studentId: clamp(result.studentId, 128, user.uid),
      studentUid: sanitizeId(user.uid, 'uid'),
      studentName: clamp(result.studentName, 120, 'Siswa'),
      studentNis: clamp(result.studentNis, 64, '-'),
      className: clamp(result.className, 64, 'Umum'),
      subjectId: sanitizeId(result.subjectId || 'sub-umum', 'sub'),
      subjectName: clamp(result.subjectName, 140, 'Kimia SMA (Umum)'),
      quizId: sanitizeId(result.quizId, 'qz'),
      quizTitle: clamp(result.quizTitle, 200, 'Kuis'),
      score: Math.min(100, Math.max(0, Number(result.score) || 0)),
      correctCount: Math.max(0, Number(result.correctCount) || 0),
      totalQuestions: Math.max(1, Number(result.totalQuestions) || 1),
      timeSpentSec: Math.max(0, Number(result.timeSpentSec) || 0),
      status: result.status === 'Tuntas' ? 'Tuntas' : 'Remedial',
      submittedAt: clamp(result.submittedAt, 64, new Date().toISOString()),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
