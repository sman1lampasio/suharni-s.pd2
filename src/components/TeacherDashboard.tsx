import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Upload,
  Plus,
  Trash2,
  Download,
  Copy,
  RefreshCw,
  Database,
  BarChart3,
  BookOpen,
  Layers,
  FileCheck2,
  Eye,
  Users,
  UserPlus,
  Pencil,
  X,
} from 'lucide-react';
import type {
  AnalyticsSummary,
  ClassRoom,
  EvaluationResult,
  Material,
  MaterialType,
  Quiz,
  SheetsStatus,
  Subject,
  UserAccount,
} from '../types';
import {
  createClassRoom,
  createMaterial,
  createQuiz,
  createStudent,
  createSubject,
  deleteClassRoom,
  deleteMaterial,
  deleteQuiz,
  deleteStudent,
  deleteSubject,
  pullFromSheets,
  saveSheetsConfig,
  syncAllToSheets,
  testSheetsConnection,
  updateMaterial,
  uploadMaterialFile,
  type SessionInfo,
} from '../lib/api';

export type TeacherTab = 'analytics' | 'materials' | 'curriculum' | 'students' | 'quizzes' | 'sheets';

interface TeacherDashboardProps {
  session: SessionInfo | null;
  initialTab?: TeacherTab;
  shareUrl: string;
  classes: ClassRoom[];
  subjects: Subject[];
  materials: Material[];
  quizzes: Quiz[];
  users: UserAccount[];
  results: EvaluationResult[];
  analytics: AnalyticsSummary | null;
  sheetsStatus: SheetsStatus | null;
  onRequireTeacherLogin: () => void;
  onDataChanged: () => void | Promise<void>;
  onPreviewMaterial: (m: Material) => void;
}

const SAMPLE_HTML_TEMPLATE = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: system-ui, sans-serif; padding: 24px; background: #f8fafc; color: #0f172a; }
  .box { max-width: 600px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; }
</style>
</head>
<body>
  <div class="box">
    <h3>Simulasi Molaritas Larutan Kimia: M = n / V</h3>
    <label>Jumlah Mol Zat Terlarut (n): <strong id="nVal">0.50 mol</strong></label><br/>
    <input id="n" type="range" min="0.1" max="2.0" step="0.1" value="0.5" style="width:100%" /><br/><br/>
    <label>Volume Larutan (V): <strong id="vVal">0.50 L</strong></label><br/>
    <input id="v" type="range" min="0.1" max="2.0" step="0.1" value="0.5" style="width:100%" /><br/><br/>
    <div>Kemolaran Larutan (M): <strong id="mVal" style="color:#1d4ed8;font-size:20px;">1.00 M</strong></div>
  </div>
  <script>
    const n = document.getElementById('n'), v = document.getElementById('v');
    function calc() {
      const nn = Number(n.value), vv = Number(v.value);
      document.getElementById('nVal').textContent = nn.toFixed(2) + ' mol';
      document.getElementById('vVal').textContent = vv.toFixed(2) + ' L';
      document.getElementById('mVal').textContent = (nn / vv).toFixed(2) + ' M';
    }
    n.oninput = calc; v.oninput = calc;
  </script>
</body>
</html>`;

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  session,
  initialTab = 'analytics',
  shareUrl,
  classes,
  subjects,
  materials,
  quizzes,
  users,
  results,
  analytics,
  sheetsStatus,
  onRequireTeacherLogin,
  onDataChanged,
  onPreviewMaterial,
}) => {
  const [tab, setTab] = useState<TeacherTab>(initialTab);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedPortalLink, setCopiedPortalLink] = useState(false);

  // Analytics filters
  const [filterClass, setFilterClass] = useState('all');
  const [filterSubject, setFilterSubject] = useState('all');
  const [searchStudent, setSearchStudent] = useState('');

  // Material upload / edit form
  const materialFormRef = useRef<HTMLFormElement>(null);
  const [editingMaterialId, setEditingMaterialId] = useState<string | null>(null);
  const [editingMaterialSubjectName, setEditingMaterialSubjectName] = useState('');
  const [matTitle, setMatTitle] = useState('');
  const [matSubjectId, setMatSubjectId] = useState(subjects[0]?.id || 'sub-umum');
  const [matClassName, setMatClassName] = useState(classes[0]?.name || 'Semua Kelas');
  const [matType, setMatType] = useState<MaterialType>('ebook');
  const [matFileUrl, setMatFileUrl] = useState('');
  const [matFileName, setMatFileName] = useState('');
  const [matHtmlContent, setMatHtmlContent] = useState('');
  const [matSummary, setMatSummary] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [savingMaterial, setSavingMaterial] = useState(false);
  const [materialNotice, setMaterialNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Subject form
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [subGrade, setSubGrade] = useState<'X' | 'XI' | 'XII' | 'Semua'>('Semua');
  const [subTeacher, setSubTeacher] = useState('');
  const [subDesc, setSubDesc] = useState('');
  const [savingSubject, setSavingSubject] = useState(false);
  const [subjectNotice, setSubjectNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Class form
  const [clsName, setClsName] = useState('');
  const [clsGrade, setClsGrade] = useState<'X' | 'XI' | 'XII'>('X');
  const [clsHomeroom, setClsHomeroom] = useState('');
  const [clsYear, setClsYear] = useState('2026/2027');
  const [clsCap, setClsCap] = useState(32);
  const [savingClass, setSavingClass] = useState(false);
  const [classNotice, setClassNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Student form & list filters
  const [stuName, setStuName] = useState('');
  const [stuNis, setStuNis] = useState('');
  const [stuClass, setStuClass] = useState(classes[0]?.name || '');
  const [stuEmail, setStuEmail] = useState('');
  const [stuSearch, setStuSearch] = useState('');
  const [stuFilterClass, setStuFilterClass] = useState('all');
  const [savingStudent, setSavingStudent] = useState(false);

  // Quiz builder form
  const [quizTitle, setQuizTitle] = useState('');
  const [quizSubjectId, setQuizSubjectId] = useState(subjects[0]?.id || '');
  const [quizClassName, setQuizClassName] = useState(classes[0]?.name || 'Semua Kelas');
  const [quizDuration, setQuizDuration] = useState(15);
  const [quizPassing, setQuizPassing] = useState(75);
  const [savingQuiz, setSavingQuiz] = useState(false);
  const [quizQuestions, setQuizQuestions] = useState([
    { prompt: '', options: ['', '', '', ''], correctIndex: 0, explanation: '' },
  ]);

  // Apps Script & Google Sheets form
  const SAVED_SCRIPT_URL_KEY = 'lentera_apps_script_url';
  const [scriptUrl, setScriptUrl] = useState(() => {
    if (sheetsStatus?.url) return sheetsStatus.url;
    try {
      return window.localStorage.getItem(SAVED_SCRIPT_URL_KEY) || '';
    } catch {
      return '';
    }
  });
  const [scriptSecret, setScriptSecret] = useState('');
  const [sheetsBusy, setSheetsBusy] = useState(false);
  const autoRestoredRef = useRef(false);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (sheetsStatus?.url) {
      setScriptUrl((prev) => (prev !== sheetsStatus.url ? sheetsStatus.url || '' : prev));
      try {
        window.localStorage.setItem(SAVED_SCRIPT_URL_KEY, sheetsStatus.url);
      } catch {
        // Ignore storage errors
      }
    }
  }, [sheetsStatus?.url]);

  useEffect(() => {
    if (
      session?.role === 'teacher' &&
      sheetsStatus &&
      !sheetsStatus.configured &&
      !autoRestoredRef.current
    ) {
      let cachedUrl = '';
      try {
        cachedUrl = window.localStorage.getItem(SAVED_SCRIPT_URL_KEY) || '';
      } catch {
        cachedUrl = '';
      }
      if (cachedUrl) {
        autoRestoredRef.current = true;
        setScriptUrl(cachedUrl);
        void saveSheetsConfig({ url: cachedUrl, secret: '' })
          .then(() => onDataChanged())
          .catch(() => {
            // Keep prefilled in input even if backend restore fails
          });
      }
    }
  }, [session?.role, sheetsStatus, onDataChanged]);

  useEffect(() => {
    if (!editingMaterialId) {
      if (subjects.length > 0 && matSubjectId !== 'sub-umum' && !subjects.some((s) => s.id === matSubjectId)) {
        setMatSubjectId(subjects[0].id);
      } else if (subjects.length === 0 && matSubjectId !== 'sub-umum') {
        setMatSubjectId('sub-umum');
      }
      if (classes.length > 0 && matClassName !== 'Semua Kelas' && !classes.some((c) => c.name === matClassName)) {
        setMatClassName(classes[0].name);
      }
    }
    if (subjects.length > 0 && !subjects.some((s) => s.id === quizSubjectId)) {
      setQuizSubjectId(subjects[0].id);
    } else if (subjects.length === 0 && quizSubjectId !== '') {
      setQuizSubjectId('');
    }
    if (classes.length > 0 && !classes.some((c) => c.name === stuClass)) {
      setStuClass(classes[0].name);
    }
    if (classes.length > 0 && quizClassName !== 'Semua Kelas' && !classes.some((c) => c.name === quizClassName)) {
      setQuizClassName(classes[0].name);
    }
  }, [editingMaterialId, subjects, matSubjectId, quizSubjectId, classes, stuClass, matClassName, quizClassName]);

  if (!session || session.role !== 'teacher') {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-12 text-center max-w-2xl mx-auto">
        <h2 className="text-2xl font-bold text-slate-900">Portal Khusus Guru Pengampu</h2>
        <p className="text-sm text-slate-600 mt-2 max-w-lg mx-auto leading-relaxed">
          Masuk dengan akun guru untuk mengakses analitik progres siswa, mengunggah materi multi-format (E-Book, Video, Gambar, HTML, Dokumen), mengelola mapel & kelas, serta menghubungkan database Google Sheets melalui Apps Script.
        </p>
        <button
          type="button"
          onClick={onRequireTeacherLogin}
          className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
        >
          Masuk sebagai Guru
        </button>
      </div>
    );
  }

  function showNotice(type: 'ok' | 'err', text: string) {
    setNotice({ type, text });
  }

  // Filtered Evaluation Results
  const filteredResults = results.filter((r) => {
    if (filterClass !== 'all' && r.className !== filterClass) return false;
    if (filterSubject !== 'all' && r.subjectId !== filterSubject) return false;
    if (searchStudent.trim()) {
      const q = searchStudent.toLowerCase();
      if (
        !r.studentName.toLowerCase().includes(q) &&
        !r.studentNis.toLowerCase().includes(q) &&
        !r.quizTitle.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  function exportResultsCsv() {
    const header = ['NIS', 'Nama Siswa', 'Kelas', 'Mata Pelajaran', 'Kuis', 'Nilai', 'Benar', 'Total Soal', 'Status', 'Waktu'];
    const rows = filteredResults.map((r) => [
      r.studentNis,
      `"${r.studentName.replace(/"/g, '""')}"`,
      r.className,
      `"${r.subjectName.replace(/"/g, '""')}"`,
      `"${r.quizTitle.replace(/"/g, '""')}"`,
      r.score,
      r.correctCount,
      r.totalQuestions,
      r.status,
      r.submittedAt,
    ]);
    const csv = [header.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rekap-evaluasi-sma-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    setMaterialNotice(null);
    setNotice(null);
    try {
      const uploaded = await uploadMaterialFile(file);
      setMatFileUrl(uploaded.fileUrl);
      setMatFileName(uploaded.fileName);

      const lower = file.name.toLowerCase();
      if (lower.endsWith('.html') || lower.endsWith('.htm')) {
        setMatType('html');
      } else if (lower.endsWith('.pdf') || lower.endsWith('.epub')) {
        setMatType('ebook');
      } else if (lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.mov')) {
        setMatType('video');
      } else if (/\.(png|jpe?g|webp|svg)$/.test(lower)) {
        setMatType('gambar');
      } else {
        setMatType('dokumen');
      }

      if (uploaded.htmlContent !== undefined) {
        setMatHtmlContent(uploaded.htmlContent);
      }
      if (!matTitle) {
        setMatTitle(file.name.replace(/\.[^.]+$/, ''));
      }
      const msg = `Berkas "${uploaded.fileName}" berhasil diunggah ke server.`;
      setMaterialNotice({ type: 'ok', text: msg });
      showNotice('ok', msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunggah berkas.';
      setMaterialNotice({ type: 'err', text: msg });
      showNotice('err', msg);
    } finally {
      setUploadingFile(false);
      inputEl.value = '';
    }
  }

  function startEditMaterial(m: Material) {
    setEditingMaterialId(m.id);
    setEditingMaterialSubjectName(m.subjectName || '');
    setMatTitle(m.title);
    setMatSubjectId(m.subjectId || 'sub-umum');
    setMatClassName(m.className || 'Semua Kelas');
    setMatType(m.type);
    setMatFileUrl(m.fileUrl || '');
    setMatFileName(m.fileName || '');
    setMatHtmlContent(m.htmlContent || '');
    setMatSummary(m.summary || '');
    setMaterialNotice(null);
    setNotice(null);
    materialFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function cancelEditMaterial() {
    setEditingMaterialId(null);
    setEditingMaterialSubjectName('');
    setMatTitle('');
    setMatSubjectId(subjects[0]?.id || 'sub-umum');
    setMatClassName(classes[0]?.name || 'Semua Kelas');
    setMatType('ebook');
    setMatFileUrl('');
    setMatFileName('');
    setMatHtmlContent('');
    setMatSummary('');
    setMaterialNotice(null);
  }

  async function handleCreateMaterial(e: React.FormEvent) {
    e.preventDefault();
    const cleanTitle = matTitle.trim();
    if (!cleanTitle) {
      const msg = 'Judul materi wajib diisi.';
      setMaterialNotice({ type: 'err', text: msg });
      showNotice('err', msg);
      return;
    }
    if (matType === 'html' && !matFileUrl.trim() && !matHtmlContent.trim()) {
      const msg = 'Unggah file .html, isi tautan URL, atau tempel kode HTML terlebih dahulu.';
      setMaterialNotice({ type: 'err', text: msg });
      showNotice('err', msg);
      return;
    }
    setSavingMaterial(true);
    setMaterialNotice(null);
    setNotice(null);
    try {
      const matchedSub = subjects.find((s) => s.id === matSubjectId);
      const resolvedSubjectName =
        matchedSub?.name ||
        (matSubjectId === 'sub-umum'
          ? 'Kimia SMA (Umum)'
          : editingMaterialSubjectName || undefined);

      const payload = {
        title: cleanTitle,
        subjectId: matSubjectId || 'sub-umum',
        subjectName: resolvedSubjectName,
        className: matClassName,
        type: matType,
        fileUrl: matFileUrl.trim(),
        fileName: matFileName || cleanTitle,
        htmlContent: matHtmlContent || undefined,
        summary: matSummary.trim(),
      };

      const isEditing = Boolean(editingMaterialId);
      const res = editingMaterialId
        ? await updateMaterial(editingMaterialId, payload)
        : await createMaterial(payload);

      setEditingMaterialId(null);
      setEditingMaterialSubjectName('');
      setMatTitle('');
      setMatSubjectId(subjects[0]?.id || 'sub-umum');
      setMatClassName(classes[0]?.name || 'Semua Kelas');
      setMatFileUrl('');
      setMatFileName('');
      setMatHtmlContent('');
      setMatSummary('');
      await onDataChanged();
      const baseVerb = isEditing ? 'diperbarui' : 'diterbitkan';
      const msg = res.sheetsSynced
        ? `Materi berhasil ${baseVerb} & disinkronkan ke Google Sheets.`
        : res.sheetsMessage
          ? `Materi berhasil ${baseVerb} di portal (sinkronisasi Sheets tertunda: ${res.sheetsMessage}).`
          : `Materi berhasil ${baseVerb}.`;
      setMaterialNotice({ type: 'ok', text: msg });
      showNotice('ok', msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan materi.';
      setMaterialNotice({ type: 'err', text: msg });
      showNotice('err', msg);
    } finally {
      setSavingMaterial(false);
    }
  }

  async function handleCreateSubject(e: React.FormEvent) {
    e.preventDefault();
    const cleanCode = subCode.trim();
    const cleanName = subName.trim();
    if (!cleanCode || !cleanName) {
      const msg = 'Kode mapel dan nama mata pelajaran wajib diisi.';
      setSubjectNotice({ type: 'err', text: msg });
      showNotice('err', msg);
      return;
    }
    setSavingSubject(true);
    setSubjectNotice(null);
    setNotice(null);
    try {
      const res = await createSubject({
        code: cleanCode,
        name: cleanName,
        gradeLevel: subGrade,
        teacherName: subTeacher.trim() || session?.name || 'Guru Pengampu',
        description: subDesc.trim(),
      });
      setSubCode('');
      setSubName('');
      setSubDesc('');
      await onDataChanged();
      const msg = res.sheetsSynced
        ? 'Mata pelajaran berhasil disimpan & tersinkron ke Sheets.'
        : res.sheetsMessage
          ? `Mata pelajaran tersimpan di portal (sinkronisasi Sheets tertunda: ${res.sheetsMessage}).`
          : 'Mata pelajaran berhasil disimpan.';
      setSubjectNotice({ type: 'ok', text: msg });
      showNotice('ok', msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menambahkan mapel.';
      setSubjectNotice({ type: 'err', text: msg });
      showNotice('err', msg);
    } finally {
      setSavingSubject(false);
    }
  }

  async function handleCreateClass(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = clsName.trim();
    if (!cleanName) {
      const msg = 'Nama kelas wajib diisi.';
      setClassNotice({ type: 'err', text: msg });
      showNotice('err', msg);
      return;
    }
    setSavingClass(true);
    setClassNotice(null);
    setNotice(null);
    try {
      const res = await createClassRoom({
        name: cleanName,
        gradeLevel: clsGrade,
        homeroomTeacher: clsHomeroom.trim() || session?.name || 'Wali Kelas',
        academicYear: clsYear.trim() || '2026/2027',
        capacity: clsCap,
      });
      setClsName('');
      setClsHomeroom('');
      await onDataChanged();
      const msg = res.sheetsSynced
        ? 'Kelas baru berhasil disimpan & tersinkron ke Sheets.'
        : res.sheetsMessage
          ? `Kelas baru tersimpan di portal (sinkronisasi Sheets tertunda: ${res.sheetsMessage}).`
          : 'Kelas baru berhasil disimpan.';
      setClassNotice({ type: 'ok', text: msg });
      showNotice('ok', msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menambahkan kelas.';
      setClassNotice({ type: 'err', text: msg });
      showNotice('err', msg);
    } finally {
      setSavingClass(false);
    }
  }

  async function handleCreateStudent(e: React.FormEvent) {
    e.preventDefault();
    setSavingStudent(true);
    setNotice(null);
    try {
      const res = await createStudent({
        name: stuName,
        nis: stuNis,
        className: stuClass,
        email: stuEmail || undefined,
      });
      setStuName('');
      setStuNis('');
      setStuEmail('');
      await onDataChanged();
      showNotice(
        'ok',
        res.sheetsSynced
          ? `Siswa "${res.student.name}" ditambahkan & tersinkron ke sheet Users.`
          : `Siswa "${res.student.name}" berhasil ditambahkan.`
      );
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal menambahkan siswa.');
    } finally {
      setSavingStudent(false);
    }
  }

  async function handleCreateQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!quizSubjectId) {
      showNotice('err', 'Buat mata pelajaran terlebih dahulu pada tab Mapel & Kelas sebelum membuat kuis.');
      return;
    }
    setSavingQuiz(true);
    setNotice(null);
    try {
      const res = await createQuiz({
        title: quizTitle,
        subjectId: quizSubjectId,
        className: quizClassName,
        durationMinutes: quizDuration,
        passingScore: quizPassing,
        questions: quizQuestions,
      });
      setQuizTitle('');
      setQuizQuestions([{ prompt: '', options: ['', '', '', ''], correctIndex: 0, explanation: '' }]);
      await onDataChanged();
      showNotice('ok', res.sheetsSynced ? 'Kuis otomatis diterbitkan & tersinkron ke Sheets.' : 'Kuis otomatis diterbitkan.');
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal membuat kuis.');
    } finally {
      setSavingQuiz(false);
    }
  }

  async function handleSaveSheets(e: React.FormEvent) {
    e.preventDefault();
    setSheetsBusy(true);
    setNotice(null);
    try {
      const cleanUrl = scriptUrl.trim();
      await saveSheetsConfig({ url: cleanUrl, secret: scriptSecret });
      try {
        if (cleanUrl) {
          window.localStorage.setItem(SAVED_SCRIPT_URL_KEY, cleanUrl);
        }
      } catch {
        // Ignore storage errors
      }
      setScriptSecret('');
      showNotice('ok', 'Konfigurasi Apps Script disimpan. URL tetap tersimpan meskipun halaman dimuat ulang.');
      onDataChanged();
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal menyimpan URL Apps Script.');
    } finally {
      setSheetsBusy(false);
    }
  }

  async function handleDisconnectSheets() {
    setSheetsBusy(true);
    setNotice(null);
    try {
      await saveSheetsConfig({ url: '', secret: '', clear: true });
      try {
        window.localStorage.removeItem(SAVED_SCRIPT_URL_KEY);
      } catch {
        // Ignore storage errors
      }
      setScriptUrl('');
      setScriptSecret('');
      showNotice('ok', 'Koneksi Google Apps Script diputuskan.');
      onDataChanged();
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal memutuskan koneksi.');
    } finally {
      setSheetsBusy(false);
    }
  }

  async function handleTestSheets() {
    setSheetsBusy(true);
    setNotice(null);
    try {
      const res = await testSheetsConnection();
      showNotice('ok', res.status.lastSyncMessage);
      onDataChanged();
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Koneksi Apps Script gagal.');
    } finally {
      setSheetsBusy(false);
    }
  }

  async function handleSyncAll() {
    setSheetsBusy(true);
    setNotice(null);
    try {
      const res = await syncAllToSheets();
      showNotice('ok', res.status.lastSyncMessage);
      onDataChanged();
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal sinkronisasi massal.');
    } finally {
      setSheetsBusy(false);
    }
  }

  async function handlePullSheets() {
    setSheetsBusy(true);
    setNotice(null);
    try {
      const res = await pullFromSheets();
      showNotice('ok', res.status.lastSyncMessage);
      onDataChanged();
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Gagal menarik data dari Google Sheets.');
    } finally {
      setSheetsBusy(false);
    }
  }

  const studentList = users.filter((u) => u.role === 'student');
  const filteredStudents = studentList.filter((s) => {
    if (stuFilterClass !== 'all' && s.className !== stuFilterClass) return false;
    if (stuSearch.trim()) {
      const q = stuSearch.toLowerCase();
      if (
        !s.name.toLowerCase().includes(q) &&
        !s.identifier.toLowerCase().includes(q) &&
        !s.email.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  const subTabs: Array<{ id: TeacherTab; label: string; icon: React.ReactNode }> = [
    { id: 'analytics', label: 'Analitik Progres', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'materials', label: 'Upload Materi', icon: <Upload className="w-4 h-4" /> },
    { id: 'curriculum', label: 'Mapel & Kelas', icon: <Layers className="w-4 h-4" /> },
    { id: 'students', label: 'Data Siswa', icon: <Users className="w-4 h-4" /> },
    { id: 'quizzes', label: 'Buat Kuis', icon: <FileCheck2 className="w-4 h-4" /> },
    { id: 'sheets', label: 'Apps Script & Sheets', icon: <Database className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Workspace Guru & Analitik Pembelajaran</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Pengampu aktif: <strong className="text-slate-900">{session.name}</strong> · {session.email}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {subTabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setNotice(null);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                tab === item.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Shareable Portal Link Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-700">Link Portal Bahan Ajar Suharni, S.Pd untuk Dibagikan ke Siswa</div>
          <p className="text-xs font-mono text-slate-600 truncate mt-0.5">{shareUrl}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard.writeText(shareUrl);
            setCopiedPortalLink(true);
            window.setTimeout(() => setCopiedPortalLink(false), 2000);
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Copy className="w-3.5 h-3.5" />
          {copiedPortalLink ? 'Link Tersalin' : 'Salin Link Portal'}
        </button>
      </div>

      {notice && (
        <div
          className={`px-4 py-3 rounded-lg border text-xs font-medium flex items-center gap-2 ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {notice.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* TAB 1: ANALYTICS DASHBOARD */}
      {tab === 'analytics' && analytics && (
        <div className="space-y-6">
          {/* 4-Column Tabular KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Rata-Rata Nilai Evaluasi</div>
              <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {analytics.averageScore}
              </div>
              <div className="text-xs text-slate-500 mt-1">Skala 0 – 100</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Ketuntasan KKM</div>
              <div className="text-3xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {analytics.passRate}%
              </div>
              <div className="text-xs text-slate-500 mt-1">Dari {analytics.totalSubmissions} evaluasi</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Siswa Terdaftar</div>
              <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {analytics.totalStudents}
              </div>
              <div className="text-xs text-slate-500 mt-1">Aktif di {classes.length} kelas</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="text-xs text-slate-500">Materi & Kuis Aktif</div>
              <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {analytics.totalMaterials} / {analytics.totalQuizzes}
              </div>
              <div className="text-xs text-slate-500 mt-1">Materi multi-format / kuis</div>
            </div>
          </div>

          {/* Visual Performance Breakdown (Subject & Class) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-base font-bold text-slate-900">Capaian Rata-Rata per Mata Pelajaran</h3>
              <p className="text-xs text-slate-500 mt-0.5 mb-5">Perbandingan skor rata-rata dan persentase ketuntasan siswa</p>
              <div className="space-y-4">
                {analytics.bySubject.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    Belum ada mata pelajaran atau hasil evaluasi yang tercatat.
                  </p>
                ) : (
                  analytics.bySubject.map((item) => (
                    <div key={item.subjectId} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{item.subjectName}</span>
                        <span className="font-mono tabular-nums text-slate-600">
                          Rata-rata {item.averageScore} · Tuntas {item.passRate}% ({item.submissions} hasil)
                        </span>
                      </div>
                      <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-700 rounded-full transition-all duration-300"
                          style={{ width: `${Math.min(100, item.averageScore)}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-base font-bold text-slate-900">Progres Nilai per Kelas</h3>
              <p className="text-xs text-slate-500 mt-0.5 mb-5">Distribusi pencapaian antar rombongan belajar SMA</p>
              <div className="space-y-4">
                {analytics.byClass.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    Belum ada kelas terdaftar. Tambahkan kelas pada tab Mapel &amp; Kelas.
                  </p>
                ) : (
                  analytics.byClass.map((cls) => (
                    <div key={cls.className} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">{cls.className}</span>
                        <span className="font-mono tabular-nums text-slate-600">
                          Skor {cls.averageScore} · {cls.studentCount} siswa · {cls.submissions} kuis
                        </span>
                      </div>
                      <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                          style={{ width: `${Math.min(100, cls.averageScore)}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* High-Density Evaluation Results Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Rekap Nilai Hasil Evaluasi Siswa</h3>
                <p className="text-xs text-slate-500 mt-0.5">Data nilai real-time yang disinkronkan ke sheet HasilEvaluasi</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={searchStudent}
                  onChange={(e) => setSearchStudent(e.target.value)}
                  placeholder="Cari nama / NIS..."
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                />
                <select
                  value={filterClass}
                  onChange={(e) => setFilterClass(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                >
                  <option value="all">Semua Kelas</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
                <select
                  value={filterSubject}
                  onChange={(e) => setFilterSubject(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                >
                  <option value="all">Semua Mapel</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={exportResultsCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh CSV
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">NIS</th>
                    <th className="py-3 px-4">Nama Siswa</th>
                    <th className="py-3 px-4">Kelas</th>
                    <th className="py-3 px-4">Mata Pelajaran</th>
                    <th className="py-3 px-4">Judul Kuis</th>
                    <th className="py-3 px-4 text-right">Benar</th>
                    <th className="py-3 px-4 text-right">Skor</th>
                    <th className="py-3 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredResults.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-xs text-slate-500">
                        Belum ada hasil evaluasi yang sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    filteredResults.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-600">{r.studentNis}</td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">{r.studentName}</td>
                        <td className="py-2.5 px-4 text-xs text-slate-700">{r.className}</td>
                        <td className="py-2.5 px-4 text-xs text-slate-700">{r.subjectName}</td>
                        <td className="py-2.5 px-4 text-xs text-slate-700 max-w-[220px] truncate">{r.quizTitle}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-600">
                          {r.correctCount}/{r.totalQuestions}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900">
                          {r.score}
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-semibold ${
                              r.status === 'Tuntas' ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {r.status === 'Tuntas' ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <AlertCircle className="w-3.5 h-3.5" />
                            )}
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Registered Users Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Daftar Pengguna Terdaftar ({users.length})</h3>
                <p className="text-xs text-slate-500 mt-0.5">Seluruh akun guru dan siswa yang tercatat di sheet Users</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setTab('students');
                  setNotice(null);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                Tambah Siswa
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Peran</th>
                    <th className="py-2.5 px-4">Nama Lengkap</th>
                    <th className="py-2.5 px-4">NIS / NIP</th>
                    <th className="py-2.5 px-4">Kelas / Unit</th>
                    <th className="py-2.5 px-4">Email</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        Belum ada pengguna terdaftar. Tambahkan siswa melalui tab Data Siswa atau bagikan link portal ke siswa.
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-4 font-semibold text-slate-700">
                          {u.role === 'teacher' ? 'Guru' : 'Siswa'}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">{u.name}</td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">{u.identifier}</td>
                        <td className="py-2.5 px-4 text-slate-700">{u.className}</td>
                        <td className="py-2.5 px-4 text-slate-600">{u.email}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: UPLOAD MATERI MULTI-FORMAT */}
      {tab === 'materials' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            ref={materialFormRef}
            onSubmit={handleCreateMaterial}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {editingMaterialId ? 'Edit Materi Belajar' : 'Upload Materi Belajar Baru'}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  {editingMaterialId
                    ? 'Perbarui judul, mapel, kelas, tautan, konten HTML, atau ringkasan materi ini.'
                    : 'Unggah berkas E-Book (PDF), Video (MP4/YouTube), Gambar, HTML Interaktif, atau Dokumen LKPD/Presentasi.'}
                </p>
              </div>
              {editingMaterialId && (
                <button
                  type="button"
                  onClick={cancelEditMaterial}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  Batal
                </button>
              )}
            </div>

            {materialNotice && (
              <div
                className={`px-3.5 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-between gap-2 ${
                  materialNotice.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {materialNotice.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{materialNotice.text}</span>
                </div>
                {materialNotice.type === 'err' && /sesi|masuk/i.test(materialNotice.text) && (
                  <button
                    type="button"
                    onClick={onRequireTeacherLogin}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-red-300 rounded-md hover:bg-red-100 shrink-0"
                  >
                    Masuk Ulang
                  </button>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Judul Materi</label>
              <input
                type="text"
                required
                value={matTitle}
                onChange={(e) => setMatTitle(e.target.value)}
                placeholder="Contoh: Simulasi Titrasi Asam-Basa Interaktif"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mata Pelajaran</label>
                <select
                  value={matSubjectId}
                  onChange={(e) => setMatSubjectId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                >
                  {matSubjectId &&
                    matSubjectId !== 'sub-umum' &&
                    !subjects.some((s) => s.id === matSubjectId) && (
                      <option value={matSubjectId}>
                        {editingMaterialSubjectName || matSubjectId}
                      </option>
                    )}
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                  <option value="sub-umum">Kimia SMA (Umum)</option>
                </select>
                {subjects.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setTab('curriculum')}
                    className="mt-1 text-[11px] font-semibold text-blue-700 hover:underline"
                  >
                    + Tambah Mapel di Mapel &amp; Kelas
                  </button>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target Kelas</label>
                <select
                  value={matClassName}
                  onChange={(e) => setMatClassName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                >
                  <option value="Semua Kelas">Semua Kelas</option>
                  {matClassName &&
                    matClassName !== 'Semua Kelas' &&
                    !classes.some((c) => c.name === matClassName) && (
                      <option value={matClassName}>{matClassName}</option>
                    )}
                  {classes.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Format Materi</label>
              <div className="grid grid-cols-5 gap-1 p-1 bg-slate-100 rounded-lg">
                {(['ebook', 'video', 'gambar', 'html', 'dokumen'] as MaterialType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setMatType(t)}
                    className={`py-1.5 text-xs font-semibold rounded-md capitalize transition-colors ${
                      matType === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Unggah Berkas (Maks 30MB)
              </label>
              <input
                type="file"
                accept=".pdf,.epub,.mp4,.webm,.mov,.png,.jpg,.jpeg,.webp,.svg,.html,.htm,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.md"
                onChange={handleFileSelect}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-800 hover:file:bg-slate-200 cursor-pointer"
              />
              {uploadingFile && <p className="text-xs text-blue-700 mt-1">Mengunggah berkas...</p>}
              {matFileName && (
                <p className="text-xs text-emerald-700 mt-1">Siap diterbitkan: {matFileName}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Atau Tautan URL Materi (YouTube / Google Drive / PDF URL)
              </label>
              <input
                type="text"
                value={matFileUrl}
                onChange={(e) => setMatFileUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... atau /uploads/..."
                className="w-full px-3.5 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            {(matType === 'html' || matType === 'ebook' || matType === 'dokumen') && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Konten HTML Interaktif / Catatan Tersemat (Opsional)
                  </label>
                  {matType === 'html' && (
                    <button
                      type="button"
                      onClick={() => setMatHtmlContent(SAMPLE_HTML_TEMPLATE)}
                      className="text-xs font-semibold text-blue-700 hover:underline"
                    >
                      Pakai Templat Simulasi
                    </button>
                  )}
                </div>
                <textarea
                  rows={4}
                  value={matHtmlContent}
                  onChange={(e) => setMatHtmlContent(e.target.value)}
                  placeholder="Tempel kode HTML simulasi/artikel di sini jika tidak mengunggah file..."
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Ringkasan Materi (Opsional)</label>
              <textarea
                rows={2}
                value={matSummary}
                onChange={(e) => setMatSummary(e.target.value)}
                placeholder="Deskripsi singkat tujuan pembelajaran materi ini..."
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={savingMaterial || uploadingFile}
                className="flex-1 py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
              >
                {editingMaterialId
                  ? savingMaterial
                    ? 'Menyimpan Perubahan...'
                    : 'Simpan Perubahan Materi'
                  : savingMaterial
                    ? 'Menerbitkan...'
                    : 'Terbitkan Materi Belajar'}
              </button>
              {editingMaterialId && (
                <button
                  type="button"
                  disabled={savingMaterial}
                  onClick={cancelEditMaterial}
                  className="py-2.5 px-4 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Batal
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Daftar Materi Tersedia ({materials.length})</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {materials.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Belum ada materi yang diterbitkan. Gunakan formulir di samping untuk mengunggah materi belajar pertama Anda.
                </div>
              ) : (
                materials.map((m) => (
                  <div
                    key={m.id}
                    className={`p-4 flex items-center justify-between gap-4 transition-colors ${
                      editingMaterialId === m.id ? 'bg-blue-50/70' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500">
                        {m.subjectName} · {m.className} · <span className="uppercase font-mono">{m.type}</span>
                      </div>
                      <h4 className="text-sm font-semibold text-slate-900 truncate mt-0.5">{m.title}</h4>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onPreviewMaterial(m)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Buka
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditMaterial(m)}
                        aria-label={`Edit ${m.title}`}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                          editingMaterialId === m.id
                            ? 'text-blue-800 bg-blue-100'
                            : 'text-blue-700 bg-blue-50 hover:bg-blue-100'
                        }`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteMaterial(m.id);
                            if (editingMaterialId === m.id) {
                              cancelEditMaterial();
                            }
                            setMaterialNotice({ type: 'ok', text: `Materi "${m.title}" dihapus.` });
                            await onDataChanged();
                          } catch (err) {
                            setMaterialNotice({
                              type: 'err',
                              text: err instanceof Error ? err.message : 'Gagal menghapus materi.',
                            });
                          }
                        }}
                        aria-label={`Hapus ${m.title}`}
                        className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: INPUT MAPEL & KELAS */}
      {tab === 'curriculum' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Mata Pelajaran */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">Input Mata Pelajaran (Mapel)</h3>
              <p className="text-xs text-slate-500 mt-0.5">Otomatis tersimpan ke sheet Mapel</p>
            </div>
            {subjectNotice && (
              <div
                className={`px-3.5 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-between gap-2 ${
                  subjectNotice.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {subjectNotice.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{subjectNotice.text}</span>
                </div>
                {subjectNotice.type === 'err' && /sesi|masuk/i.test(subjectNotice.text) && (
                  <button
                    type="button"
                    onClick={onRequireTeacherLogin}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-red-300 rounded-md hover:bg-red-100 shrink-0"
                  >
                    Masuk Ulang
                  </button>
                )}
              </div>
            )}
            <form onSubmit={handleCreateSubject} className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kode Mapel</label>
                  <input
                    type="text"
                    required
                    value={subCode}
                    onChange={(e) => setSubCode(e.target.value)}
                    placeholder="KIM-MINAT"
                    className="w-full px-3 py-2 text-xs font-mono uppercase border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Mata Pelajaran</label>
                  <input
                    type="text"
                    required
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                    placeholder="Kimia Organik & Polimer SMA"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tingkat</label>
                  <select
                    value={subGrade}
                    onChange={(e) => setSubGrade(e.target.value as 'X' | 'XI' | 'XII' | 'Semua')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="Semua">Semua Tingkat</option>
                    <option value="X">Kelas X</option>
                    <option value="XI">Kelas XI</option>
                    <option value="XII">Kelas XII</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Guru Pengampu</label>
                  <input
                    type="text"
                    value={subTeacher}
                    onChange={(e) => setSubTeacher(e.target.value)}
                    placeholder={session.name}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <input
                type="text"
                value={subDesc}
                onChange={(e) => setSubDesc(e.target.value)}
                placeholder="Deskripsi singkat cakupan materi..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                disabled={savingSubject}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                {savingSubject ? 'Menyimpan...' : 'Simpan Mapel'}
              </button>
            </form>

            <div className="border-t border-slate-200 pt-4 divide-y divide-slate-100">
              {subjects.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  Belum ada mata pelajaran. Tambahkan mata pelajaran pertama di atas.
                </p>
              ) : (
                subjects.map((s) => (
                  <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-mono text-slate-500">
                        {s.code} · Tingkat {s.gradeLevel}
                      </div>
                      <div className="text-sm font-semibold text-slate-900">{s.name}</div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteSubject(s.id);
                          setSubjectNotice({ type: 'ok', text: `Mapel "${s.name}" dihapus.` });
                          await onDataChanged();
                        } catch (err) {
                          setSubjectNotice({
                            type: 'err',
                            text: err instanceof Error ? err.message : 'Gagal menghapus mapel.',
                          });
                        }
                      }}
                      aria-label={`Hapus ${s.name}`}
                      className="p-1.5 text-slate-400 hover:text-red-700 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Kelas */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">Input Kelas / Rombongan Belajar</h3>
              <p className="text-xs text-slate-500 mt-0.5">Otomatis tersimpan ke sheet Kelas</p>
            </div>
            {classNotice && (
              <div
                className={`px-3.5 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-between gap-2 ${
                  classNotice.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border-red-200 text-red-800'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {classNotice.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{classNotice.text}</span>
                </div>
                {classNotice.type === 'err' && /sesi|masuk/i.test(classNotice.text) && (
                  <button
                    type="button"
                    onClick={onRequireTeacherLogin}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-red-300 rounded-md hover:bg-red-100 shrink-0"
                  >
                    Masuk Ulang
                  </button>
                )}
              </div>
            )}
            <form onSubmit={handleCreateClass} className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Kelas</label>
                  <input
                    type="text"
                    required
                    value={clsName}
                    onChange={(e) => setClsName(e.target.value)}
                    placeholder="Contoh: XI A"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tingkat</label>
                  <select
                    value={clsGrade}
                    onChange={(e) => setClsGrade(e.target.value as 'X' | 'XI' | 'XII')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  >
                    <option value="X">Kelas X</option>
                    <option value="XI">Kelas XI</option>
                    <option value="XII">Kelas XII</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Wali Kelas</label>
                  <input
                    type="text"
                    required
                    value={clsHomeroom}
                    onChange={(e) => setClsHomeroom(e.target.value)}
                    placeholder="Suharni, S.Pd"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kapasitas</label>
                  <input
                    type="number"
                    min={10}
                    max={50}
                    value={clsCap}
                    onChange={(e) => setClsCap(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <input
                type="text"
                value={clsYear}
                onChange={(e) => setClsYear(e.target.value)}
                placeholder="Tahun Ajaran (2026/2027)"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <button
                type="submit"
                disabled={savingClass}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                {savingClass ? 'Menyimpan...' : 'Simpan Kelas'}
              </button>
            </form>

            <div className="border-t border-slate-200 pt-4 divide-y divide-slate-100">
              {classes.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">
                  Belum ada kelas terdaftar. Tambahkan kelas pertama di atas.
                </p>
              ) : (
                classes.map((c) => (
                  <div key={c.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs text-slate-500">
                        Tingkat {c.gradeLevel} · Wali: {c.homeroomTeacher} · {c.academicYear}
                      </div>
                      <div className="text-sm font-semibold text-slate-900">
                        {c.name} ({c.capacity} siswa)
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await deleteClassRoom(c.id);
                          setClassNotice({ type: 'ok', text: `Kelas "${c.name}" dihapus.` });
                          await onDataChanged();
                        } catch (err) {
                          setClassNotice({
                            type: 'err',
                            text: err instanceof Error ? err.message : 'Gagal menghapus kelas.',
                          });
                        }
                      }}
                      aria-label={`Hapus ${c.name}`}
                      className="p-1.5 text-slate-400 hover:text-red-700 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3B: DATA SISWA */}
      {tab === 'students' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateStudent}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div>
              <h3 className="text-base font-bold text-slate-900">Tambah Data Siswa Baru</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftarkan siswa secara manual oleh guru dan otomatis tersinkron ke sheet Users.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap Siswa</label>
              <input
                type="text"
                required
                value={stuName}
                onChange={(e) => setStuName(e.target.value)}
                placeholder="Contoh: Raka Pratama Wijaya"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">NIS / NISN</label>
                <input
                  type="text"
                  required
                  value={stuNis}
                  onChange={(e) => setStuNis(e.target.value)}
                  placeholder="20261015"
                  className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas</label>
                {classes.length > 0 ? (
                  <select
                    value={stuClass}
                    onChange={(e) => setStuClass(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={stuClass}
                    onChange={(e) => setStuClass(e.target.value)}
                    placeholder="Contoh: XI MIPA 1"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Siswa / Belajar.id (Opsional)
              </label>
              <input
                type="email"
                value={stuEmail}
                onChange={(e) => setStuEmail(e.target.value)}
                placeholder="nama@sma.belajar.id"
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
              />
            </div>

            <button
              type="submit"
              disabled={savingStudent}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              {savingStudent ? 'Menyimpan...' : 'Simpan Data Siswa'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Daftar Siswa Terdaftar ({studentList.length})</h3>
                <p className="text-xs text-slate-500 mt-0.5">Kelola akun siswa per kelas yang terhubung ke evaluasi kuis</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={stuSearch}
                  onChange={(e) => setStuSearch(e.target.value)}
                  placeholder="Cari nama / NIS..."
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                />
                <select
                  value={stuFilterClass}
                  onChange={(e) => setStuFilterClass(e.target.value)}
                  aria-label="Filter kelas siswa"
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                >
                  <option value="all">Semua Kelas</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">NIS</th>
                    <th className="py-2.5 px-4">Nama Lengkap</th>
                    <th className="py-2.5 px-4">Kelas</th>
                    <th className="py-2.5 px-4">Email</th>
                    <th className="py-2.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-500">
                        {studentList.length === 0
                          ? 'Belum ada data siswa terdaftar. Gunakan formulir di samping untuk menambahkan siswa.'
                          : 'Belum ada data siswa yang sesuai filter.'}
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600">{s.identifier}</td>
                        <td className="py-2.5 px-4 font-medium text-slate-900">{s.name}</td>
                        <td className="py-2.5 px-4 text-slate-700">{s.className}</td>
                        <td className="py-2.5 px-4 text-slate-600">{s.email}</td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await deleteStudent(s.id);
                                showNotice('ok', `Siswa "${s.name}" dihapus.`);
                                onDataChanged();
                              } catch (err) {
                                showNotice('err', err instanceof Error ? err.message : 'Gagal menghapus siswa.');
                              }
                            }}
                            aria-label={`Hapus ${s.name}`}
                            className="p-1.5 text-slate-400 hover:text-red-700 rounded-lg"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: BUAT KUIS OTOMATIS */}
      {tab === 'quizzes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleCreateQuiz}
            className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            <div>
              <h3 className="text-base font-bold text-slate-900">Buat Kuis Evaluasi Otomatis</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Nilai siswa dihitung otomatis secara real-time saat selesai dan langsung dikirim ke Google Sheets.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Judul Kuis</label>
                <input
                  type="text"
                  required
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                  placeholder="Ulangan Harian 1: Termokimia & Entalpi"
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mata Pelajaran</label>
                <select
                  value={quizSubjectId}
                  onChange={(e) => setQuizSubjectId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  {subjects.length === 0 ? (
                    <option value="">-- Buat Mapel terlebih dahulu --</option>
                  ) : (
                    subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))
                  )}
                </select>
                {subjects.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setTab('curriculum')}
                    className="mt-1 text-[11px] font-semibold text-blue-700 hover:underline"
                  >
                    + Tambah Mapel di Mapel &amp; Kelas
                  </button>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Target Kelas</label>
                <select
                  value={quizClassName}
                  onChange={(e) => setQuizClassName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  <option value="Semua Kelas">Semua Kelas</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Durasi (Menit)</label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={quizDuration}
                  onChange={(e) => setQuizDuration(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Batas KKM</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={quizPassing}
                  onChange={(e) => setQuizPassing(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="space-y-4 pt-2 border-t border-slate-200">
              {quizQuestions.map((q, qIdx) => (
                <div key={qIdx} className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">Pertanyaan {qIdx + 1}</span>
                    {quizQuestions.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setQuizQuestions((prev) => prev.filter((_, i) => i !== qIdx))}
                        className="text-xs text-red-700 hover:underline"
                      >
                        Hapus Soal
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    value={q.prompt}
                    onChange={(e) =>
                      setQuizQuestions((prev) =>
                        prev.map((item, i) => (i === qIdx ? { ...item, prompt: e.target.value } : item))
                      )
                    }
                    placeholder="Tulis pertanyaan..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, optIdx) => (
                      <div key={optIdx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`correct-${qIdx}`}
                          checked={q.correctIndex === optIdx}
                          onChange={() =>
                            setQuizQuestions((prev) =>
                              prev.map((item, i) => (i === qIdx ? { ...item, correctIndex: optIdx } : item))
                            )
                          }
                          title="Tandai sebagai kunci jawaban benar"
                        />
                        <input
                          type="text"
                          required
                          value={opt}
                          onChange={(e) =>
                            setQuizQuestions((prev) =>
                              prev.map((item, i) =>
                                i === qIdx
                                  ? {
                                      ...item,
                                      options: item.options.map((o, oi) => (oi === optIdx ? e.target.value : o)),
                                    }
                                  : item
                              )
                            )
                          }
                          placeholder={`Pilihan ${String.fromCharCode(65 + optIdx)}`}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={q.explanation}
                    onChange={(e) =>
                      setQuizQuestions((prev) =>
                        prev.map((item, i) => (i === qIdx ? { ...item, explanation: e.target.value } : item))
                      )
                    }
                    placeholder="Pembahasan singkat setelah siswa selesai..."
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setQuizQuestions((prev) => [
                      ...prev,
                      { prompt: '', options: ['', '', '', ''], correctIndex: 0, explanation: '' },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  <Plus className="w-4 h-4" />
                  Tambah Butir Soal
                </button>
                <button
                  type="submit"
                  disabled={savingQuiz}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
                >
                  {savingQuiz ? 'Menerbitkan...' : 'Terbitkan Kuis Otomatis'}
                </button>
              </div>
            </div>
          </form>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">Daftar Kuis Aktif ({quizzes.length})</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {quizzes.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Belum ada kuis aktif. Buat kuis evaluasi pertama Anda melalui formulir di samping.
                </div>
              ) : (
                quizzes.map((q) => (
                  <div key={q.id} className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs text-slate-500">
                        {q.subjectName} · {q.className} · {q.questions.length} soal
                      </div>
                      <div className="text-sm font-semibold text-slate-900">{q.title}</div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteQuiz(q.id);
                        onDataChanged();
                      }}
                      aria-label={`Hapus ${q.title}`}
                      className="p-1.5 text-slate-400 hover:text-red-700 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: GOOGLE APPS SCRIPT & GOOGLE SHEETS INTEGRATION */}
      {tab === 'sheets' && (
        <div className="max-w-2xl">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">Koneksi Backend Apps Script & Google Sheets</h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Simpan seluruh data pengguna (Users), Mapel, Kelas, Materi, Kuis, dan Nilai Hasil Evaluasi secara otomatis ke Google Sheets Anda.
              </p>
            </div>

            {sheetsStatus && (
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Status Koneksi</span>
                  <span
                    className={`inline-flex items-center gap-1 font-semibold ${
                      sheetsStatus.lastSyncStatus === 'ok'
                        ? 'text-emerald-700'
                        : sheetsStatus.lastSyncStatus === 'error'
                          ? 'text-red-700'
                          : 'text-slate-700'
                    }`}
                  >
                    {sheetsStatus.lastSyncStatus === 'ok' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5" />
                    )}
                    {sheetsStatus.configured
                      ? sheetsStatus.lastSyncStatus === 'ok'
                        ? 'Terhubung'
                        : sheetsStatus.lastSyncStatus === 'error'
                          ? 'Perlu Periksa'
                          : 'Terkonfigurasi'
                      : 'Belum Terhubung'}
                  </span>
                </div>
                <p className="text-slate-700">{sheetsStatus.lastSyncMessage}</p>
                {sheetsStatus.urlMasked && (
                  <p className="font-mono text-slate-500 truncate">{sheetsStatus.urlMasked}</p>
                )}
                {sheetsStatus.spreadsheetUrl && (
                  <a
                    href={sheetsStatus.spreadsheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-blue-700 font-semibold hover:underline pt-1"
                  >
                    Buka Google Spreadsheet
                  </a>
                )}
              </div>
            )}

            <form onSubmit={handleSaveSheets} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  URL Web App Google Apps Script
                </label>
                <input
                  type="url"
                  required
                  value={scriptUrl}
                  onChange={(e) => setScriptUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full px-3.5 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Token Rahasia API_SECRET (Opsional)
                </label>
                <input
                  type="password"
                  value={scriptSecret}
                  onChange={(e) => setScriptSecret(e.target.value)}
                  placeholder={
                    sheetsStatus?.hasSecret
                      ? 'Token tersimpan (kosongkan jika tidak mengubah)'
                      : 'Sesuai Script Properties API_SECRET'
                  }
                  className="w-full px-3.5 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={sheetsBusy}
                  className="flex-1 py-2 px-4 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
                >
                  Simpan URL Apps Script
                </button>
                {sheetsStatus?.configured && (
                  <button
                    type="button"
                    disabled={sheetsBusy}
                    onClick={handleDisconnectSheets}
                    className="py-2 px-3 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors"
                  >
                    Putuskan
                  </button>
                )}
              </div>
            </form>

            <div className="pt-3 border-t border-slate-200 space-y-2">
              <button
                type="button"
                disabled={sheetsBusy || !sheetsStatus?.configured}
                onClick={handleTestSheets}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-lg transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Uji Koneksi & Inisialisasi 6 Sheet
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={sheetsBusy || !sheetsStatus?.configured}
                  onClick={handleSyncAll}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Kirim Semua ke Sheets
                </button>
                <button
                  type="button"
                  disabled={sheetsBusy || !sheetsStatus?.configured}
                  onClick={handlePullSheets}
                  className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg"
                >
                  <Download className="w-3.5 h-3.5" />
                  Tarik dari Sheets
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
