import React, { useState } from 'react';
import { X, GraduationCap, ShieldCheck, Zap, Trash2 } from 'lucide-react';
import type { ClassRoom, UserAccount } from '../types';
import {
  clearSavedStudentLogin,
  clearSavedTeacherLogin,
  getSavedStudentLogin,
  getSavedTeacherLogin,
  loginStudent,
  loginTeacher,
  loginWithFirebaseGoogle,
  saveStudentLogin,
  saveTeacherLogin,
  setupFirstTeacher,
  type SavedStudentLogin,
  type SavedTeacherLogin,
} from '../lib/api';

interface AuthModalProps {
  isOpen: boolean;
  initialTab?: 'student' | 'teacher';
  classes: ClassRoom[];
  hasEnvPasscode: boolean;
  needsFirstRunSetup: boolean;
  onClose: () => void;
  onAuthenticated: (token: string, user: UserAccount, rememberMe: boolean) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialTab = 'student',
  classes,
  hasEnvPasscode,
  needsFirstRunSetup,
  onClose,
  onAuthenticated,
}) => {
  const [tab, setTab] = useState<'student' | 'teacher'>(initialTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  const [savedStudent, setSavedStudent] = useState<SavedStudentLogin | null>(() => getSavedStudentLogin());
  const [savedTeacher, setSavedTeacher] = useState<SavedTeacherLogin | null>(() => getSavedTeacherLogin());

  // Student form state
  const [studentName, setStudentName] = useState(() => getSavedStudentLogin()?.name || '');
  const [studentNis, setStudentNis] = useState(() => getSavedStudentLogin()?.nis || '');
  const [studentClass, setStudentClass] = useState(
    () => getSavedStudentLogin()?.className || classes[0]?.name || ''
  );
  const [studentEmail, setStudentEmail] = useState(() => getSavedStudentLogin()?.email || '');

  // Teacher form state
  const [teacherName, setTeacherName] = useState(() => getSavedTeacherLogin()?.name || '');
  const [teacherNip, setTeacherNip] = useState(() => getSavedTeacherLogin()?.nip || '');
  const [teacherEmail, setTeacherEmail] = useState(() => getSavedTeacherLogin()?.email || '');
  const [teacherPassword, setTeacherPassword] = useState('');

  React.useEffect(() => {
    setTab(initialTab);
    setError('');
    if (isOpen) {
      const stu = getSavedStudentLogin();
      const tea = getSavedTeacherLogin();
      setSavedStudent(stu);
      setSavedTeacher(tea);
      if (stu) {
        setStudentName(stu.name);
        setStudentNis(stu.nis);
        setStudentClass(stu.className || classes[0]?.name || '');
        setStudentEmail(stu.email);
      }
      if (tea) {
        setTeacherName(tea.name);
        setTeacherNip(tea.nip);
        setTeacherEmail(tea.email);
      }
    }
  }, [initialTab, isOpen, classes]);

  React.useEffect(() => {
    if (classes.length > 0 && !classes.some((c) => c.name === studentClass)) {
      setStudentClass(classes[0].name);
    }
  }, [classes, studentClass]);

  if (!isOpen) return null;

  async function doStudentLogin(payload: SavedStudentLogin) {
    setError('');
    setLoading(true);
    try {
      const res = await loginStudent({
        name: payload.name,
        nis: payload.nis,
        className: payload.className,
        email: payload.email,
        rememberMe,
      });
      if (rememberMe) {
        const nextSaved: SavedStudentLogin = {
          name: res.user.name,
          nis: res.user.identifier,
          className: res.user.className,
          email: payload.email.trim() || res.user.email,
        };
        saveStudentLogin(nextSaved);
        setSavedStudent(nextSaved);
      }
      onAuthenticated(res.token, res.user, rememberMe);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk sebagai siswa.');
    } finally {
      setLoading(false);
    }
  }

  async function handleStudentSubmit(e: React.FormEvent) {
    e.preventDefault();
    await doStudentLogin({
      name: studentName,
      nis: studentNis,
      className: studentClass,
      email: studentEmail,
    });
  }

  async function handleTeacherSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res =
        needsFirstRunSetup && !hasEnvPasscode
          ? await setupFirstTeacher({
              name: teacherName,
              email: teacherEmail,
              nip: teacherNip,
              password: teacherPassword,
              rememberMe,
            })
          : await loginTeacher({
              email: teacherEmail,
              password: teacherPassword,
              name: teacherName,
              nip: teacherNip,
              rememberMe,
            });

      if (rememberMe) {
        const nextSaved: SavedTeacherLogin = {
          name: res.user.name,
          nip: res.user.identifier,
          email: res.user.email,
        };
        saveTeacherLogin(nextSaved);
        setSavedTeacher(nextSaved);
      }
      onAuthenticated(res.token, res.user, rememberMe);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke portal guru.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setError('');
    setLoading(true);
    try {
      const res = await loginWithFirebaseGoogle(tab);
      onAuthenticated(res.token, res.user, rememberMe);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk dengan akun Google Firebase.');
    } finally {
      setLoading(false);
    }
  }

  function handleClearSavedStudent() {
    clearSavedStudentLogin();
    setSavedStudent(null);
    setStudentName('');
    setStudentNis('');
    setStudentClass(classes[0]?.name || '');
    setStudentEmail('');
  }

  function handleClearSavedTeacher() {
    clearSavedTeacherLogin();
    setSavedTeacher(null);
    setTeacherName('');
    setTeacherNip('');
    setTeacherEmail('');
    setTeacherPassword('');
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-dialog-title"
        className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="auth-dialog-title" className="text-lg font-bold text-slate-900">
            Akses Portal Bahan Ajar Suharni, S.Pd
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-5">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setTab('student');
                setError('');
              }}
              className={`flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                tab === 'student' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              Siswa SMA
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('teacher');
                setError('');
              }}
              className={`flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                tab === 'teacher' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Portal Guru
            </button>
          </div>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 px-3.5 py-2.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGoogleSignIn()}
            className="w-full mb-4 py-2.5 px-4 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <span>Masuk dengan Google (Database Firebase)</span>
          </button>

          {tab === 'student' ? (
            <form onSubmit={handleStudentSubmit} autoComplete="on" className="space-y-4">
              {savedStudent && savedStudent.name && savedStudent.nis && savedStudent.className && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-blue-800">Akun Tersimpan di Perangkat</div>
                    <div className="text-xs font-bold text-slate-900 truncate">
                      {savedStudent.name} ({savedStudent.nis} · {savedStudent.className})
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void doStudentLogin(savedStudent)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg whitespace-nowrap shrink-0"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Masuk Cepat
                  </button>
                </div>
              )}

              <p className="text-xs text-slate-600 leading-relaxed">
                Masuk dengan identitas siswa untuk mengerjakan kuis real-time dan mencatat nilai ke Google Sheets.
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap</label>
                <input
                  type="text"
                  name="name"
                  autoComplete="name"
                  required
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Nama lengkap sesuai absen"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">NIS / NISN</label>
                  <input
                    type="text"
                    name="username"
                    autoComplete="username"
                    required
                    value={studentNis}
                    onChange={(e) => setStudentNis(e.target.value)}
                    placeholder="Nomor induk siswa"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kelas</label>
                  {classes.length > 0 ? (
                    <select
                      value={studentClass}
                      onChange={(e) => setStudentClass(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                    >
                      {classes.map((cls) => (
                        <option key={cls.id} value={cls.name}>
                          {cls.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      required
                      value={studentClass}
                      onChange={(e) => setStudentClass(e.target.value)}
                      placeholder="Contoh: XI MIPA 1"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Sekolah (Opsional)</label>
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={studentEmail}
                  onChange={(e) => setStudentEmail(e.target.value)}
                  placeholder="nama@siswa.sch.id"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                  />
                  Simpan data login di perangkat ini
                </label>
                {savedStudent && (
                  <button
                    type="button"
                    onClick={handleClearSavedStudent}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-red-700"
                  >
                    <Trash2 className="w-3 h-3" />
                    Hapus
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
              >
                {loading ? 'Menyimpan Sesi...' : 'Masuk Sebagai Siswa'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleTeacherSubmit} autoComplete="on" className="space-y-4">
              {needsFirstRunSetup && !hasEnvPasscode ? (
                <div className="px-3.5 py-2.5 text-xs text-blue-800 bg-blue-50 border border-blue-200 rounded-lg leading-relaxed">
                  <strong>Aktivasi Guru Pertama:</strong> Belum ada kata sandi guru yang terdaftar. Buat akun guru utama Anda sekarang untuk mengelola mapel, materi, kuis, dan Google Sheets.
                </div>
              ) : (
                <p className="text-xs text-slate-600 leading-relaxed">
                  {hasEnvPasscode
                    ? 'Masuk menggunakan email guru dan kode akses TEACHER_PASSCODE dari konfigurasi server.'
                    : 'Masuk menggunakan email dan kata sandi akun guru yang telah terdaftar.'}
                </p>
              )}

              {(needsFirstRunSetup || hasEnvPasscode) && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Guru</label>
                    <input
                      type="text"
                      name="name"
                      autoComplete="name"
                      required={needsFirstRunSetup}
                      value={teacherName}
                      onChange={(e) => setTeacherName(e.target.value)}
                      placeholder="Suharni, S.Pd."
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">NIP</label>
                    <input
                      type="text"
                      name="nip"
                      value={teacherNip}
                      onChange={(e) => setTeacherNip(e.target.value)}
                      placeholder="19840516..."
                      className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Guru</label>
                <input
                  type="email"
                  name="email"
                  autoComplete="username email"
                  required
                  value={teacherEmail}
                  onChange={(e) => setTeacherEmail(e.target.value)}
                  placeholder="suharni.kimia@gmail.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {hasEnvPasscode ? 'Kode Akses Guru' : needsFirstRunSetup ? 'Buat Kata Sandi (Min. 6 Karakter)' : 'Kata Sandi Guru'}
                </label>
                <input
                  type="password"
                  name="password"
                  autoComplete={needsFirstRunSetup && !hasEnvPasscode ? 'new-password' : 'current-password'}
                  required
                  minLength={needsFirstRunSetup ? 6 : 1}
                  value={teacherPassword}
                  onChange={(e) => setTeacherPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                />
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-blue-700 focus:ring-blue-700"
                  />
                  Simpan sesi &amp; data login di perangkat ini
                </label>
                {savedTeacher && (
                  <button
                    type="button"
                    onClick={handleClearSavedTeacher}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-red-700"
                  >
                    <Trash2 className="w-3 h-3" />
                    Hapus
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
              >
                {loading
                  ? 'Memverifikasi...'
                  : needsFirstRunSetup && !hasEnvPasscode
                    ? 'Aktifkan Akun & Masuk'
                    : 'Masuk ke Dashboard Guru'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
