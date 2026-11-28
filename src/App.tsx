import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Code2,
  FileText,
  Image as ImageIcon,
  PlayCircle,
  Search,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  GraduationCap,
  Copy,
  Check,
} from 'lucide-react';
import { Navbar, type ActiveSection } from './components/Navbar';
import { AuthModal } from './components/AuthModal';
import { MaterialViewerModal } from './components/MaterialViewerModal';
import { QuizRunner } from './components/QuizRunner';
import { TeacherDashboard, type TeacherTab } from './components/TeacherDashboard';
import {
  fetchAuthStatus,
  fetchBootstrap,
  isSafeDisplayUrl,
  logoutFirebase,
  resolveAssetUrl,
  setAuthToken,
  type BootstrapResponse,
  type SessionInfo,
} from './lib/api';
import type { Material, MaterialType, UserAccount } from './types';

const HERO_IMAGE = './src/assets/images/hero_sma_learning_1795267697024.jpg';

const FORMAT_META: Record<MaterialType, { label: string; icon: React.ReactNode }> = {
  html: { label: 'HTML Interaktif', icon: <Code2 className="w-4 h-4" /> },
  ebook: { label: 'E-Book', icon: <BookOpen className="w-4 h-4" /> },
  video: { label: 'Video', icon: <PlayCircle className="w-4 h-4" /> },
  gambar: { label: 'Gambar', icon: <ImageIcon className="w-4 h-4" /> },
  dokumen: { label: 'Dokumen', icon: <FileText className="w-4 h-4" /> },
};

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('materi');
  const [teacherTab, setTeacherTab] = useState<TeacherTab>('analytics');

  const [session, setSession] = useState<SessionInfo | null>(null);
  const [hasEnvPasscode, setHasEnvPasscode] = useState(false);
  const [needsFirstRunSetup, setNeedsFirstRunSetup] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialTab, setAuthInitialTab] = useState<'student' | 'teacher'>('student');

  const [data, setData] = useState<BootstrapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Material Catalog Filters
  const [filterSubject, setFilterSubject] = useState('all');
  const [filterType, setFilterType] = useState<'all' | MaterialType>('all');
  const [filterClass, setFilterClass] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [previewMaterial, setPreviewMaterial] = useState<Material | null>(null);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [copiedMaterialId, setCopiedMaterialId] = useState<string | null>(null);

  const loadAll = useCallback(async (syncFromSheets = false) => {
    try {
      setLoadError('');
      const [authRes, bootRes] = await Promise.all([fetchAuthStatus(), fetchBootstrap(syncFromSheets)]);
      setHasEnvPasscode(authRes.hasEnvPasscode);
      setNeedsFirstRunSetup(authRes.needsFirstRunSetup);
      if (authRes.session) {
        setSession(authRes.session);
      } else {
        setAuthToken(null);
        setSession(null);
      }
      setData(bootRes);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Gagal memuat data pembelajaran.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll(true);
  }, [loadAll]);

  useEffect(() => {
    if (!data) return;
    const params = new URLSearchParams(window.location.search);
    const matId = params.get('materi');
    const kuisTab = params.get('kuis');
    if (matId) {
      const found = data.materials.find((m) => m.id === matId);
      if (found) setPreviewMaterial(found);
    } else if (kuisTab) {
      setActiveSection('kuis');
    }
  }, [data]);

  function handleNavigate(section: ActiveSection) {
    setActiveSection(section);
    if (section === 'guru') {
      setTeacherTab('analytics');
    } else if (section === 'apps-script') {
      setTeacherTab('sheets');
    }
  }

  function handleAuthenticated(token: string, user: UserAccount, rememberMe = true) {
    setAuthToken(token, rememberMe);
    setSession({
      sub: user.id,
      role: user.role,
      name: user.name,
      identifier: user.identifier,
      className: user.className,
      email: user.email,
    });
    void loadAll(true);
  }

  function handleLogout() {
    setAuthToken(null);
    setSession(null);
    void logoutFirebase();
    void loadAll(false);
  }

  function openTeacherLogin() {
    setAuthInitialTab('teacher');
    setAuthModalOpen(true);
  }

  function openStudentLogin() {
    setAuthInitialTab('student');
    setAuthModalOpen(true);
  }

  const materials = data?.materials || [];
  const subjects = data?.subjects || [];
  const classes = data?.classes || [];
  const quizzes = data?.quizzes || [];

  const shareUrl =
    data?.appUrl && data.appUrl.startsWith('http') && data.appUrl !== 'MY_APP_URL'
      ? data.appUrl
      : typeof window !== 'undefined'
        ? window.location.origin
        : '';

  function handleCopyMainShareLink() {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl);
    setCopiedShareLink(true);
    window.setTimeout(() => setCopiedShareLink(false), 2000);
  }

  function handleCopyMaterialShareLink(materialId: string) {
    if (!shareUrl) return;
    const url = `${shareUrl}?materi=${encodeURIComponent(materialId)}`;
    navigator.clipboard.writeText(url);
    setCopiedMaterialId(materialId);
    window.setTimeout(() => setCopiedMaterialId(null), 2000);
  }

  const filteredMaterials = materials.filter((m) => {
    if (filterSubject !== 'all' && m.subjectId !== filterSubject) return false;
    if (filterType !== 'all' && m.type !== filterType) return false;
    if (filterClass !== 'all' && m.className !== filterClass && m.className !== 'Semua Kelas') return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (
        !m.title.toLowerCase().includes(q) &&
        !m.summary.toLowerCase().includes(q) &&
        !m.subjectName.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        activeSection={activeSection}
        onNavigate={handleNavigate}
        session={session}
        onOpenAuth={openStudentLogin}
        onLogout={handleLogout}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 space-y-10">
        {loadError && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800 flex items-center justify-between gap-4">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={() => void loadAll(true)}
              className="px-3 py-1.5 text-xs font-semibold bg-white border border-red-300 rounded-lg hover:bg-red-100"
            >
              Muat Ulang
            </button>
          </div>
        )}

        {loading && !data ? (
          <div className="space-y-6">
            <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="h-52 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="h-52 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="h-52 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          </div>
        ) : (
          <>
            {/* SECTION 1: JELAJAH MATERI */}
            {activeSection === 'materi' && (
              <div className="space-y-10">
                {/* Editorial 2-Column Hero Split */}
                <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                    <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-between gap-6">
                      <div className="space-y-4">
                        <div className="text-xs font-semibold text-blue-700">
                          Portal Bahan Ajar Suharni, S.Pd · Media Pembelajaran Kimia SMA
                        </div>
                        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance leading-tight">
                          Belajar Kimia Interaktif, Evaluasi Real-Time, Terhubung ke Google Sheets
                        </h1>
                        <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                          Akses simulasi reaksi &amp; titrasi HTML5, E-Book termokimia, video elektrokimia, diagram struktur atom, dan LKPD kimia dalam satu ruang belajar SMA. Guru dapat mengunggah materi praktis, membuat kuis kimia otomatis, dan memantau grafik progres siswa secara langsung.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => handleNavigate('kuis')}
                          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                        >
                          Mulai Kuis Real-Time
                          <ArrowRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (session?.role === 'teacher') {
                              handleNavigate('guru');
                            } else {
                              openTeacherLogin();
                            }
                          }}
                          className="px-4 py-2.5 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                        >
                          {session?.role === 'teacher' ? 'Buka Dashboard Guru' : 'Masuk Portal Guru'}
                        </button>
                      </div>
                    </div>

                    <div className="lg:col-span-5 relative min-h-[240px] bg-slate-100">
                      <img
                        src={HERO_IMAGE}
                        alt="Siswa SMA belajar menggunakan simulasi interaktif di laboratorium sekolah"
                        referrerPolicy="no-referrer"
                        className="w-full h-full lg:h-full object-cover"
                      />
                    </div>
                  </div>

                  {/* 4-Column Curriculum Strip */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 border-t border-slate-200 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 bg-slate-50/70">
                    <div className="p-4 sm:px-6">
                      <div className="text-xs text-slate-500">Mata Pelajaran Aktif</div>
                      <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                        {subjects.length} Mapel
                      </div>
                    </div>
                    <div className="p-4 sm:px-6">
                      <div className="text-xs text-slate-500">Materi Multi-Format</div>
                      <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                        {materials.length} Modul
                      </div>
                    </div>
                    <div className="p-4 sm:px-6">
                      <div className="text-xs text-slate-500">Paket Kuis Otomatis</div>
                      <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                        {quizzes.length} Kuis
                      </div>
                    </div>
                    <div className="p-4 sm:px-6">
                      <div className="text-xs text-slate-500">Sinkronisasi Google Sheets</div>
                      <div className="text-sm font-semibold text-slate-900 mt-1.5">
                        {data?.sheetsStatus?.configured ? 'Apps Script Aktif' : 'Siap Dihubungkan'}
                      </div>
                    </div>
                  </div>
                </section>

                {/* Student Personal Progress Strip (when logged in as student) */}
                {session?.role === 'student' && (
                  <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                        <GraduationCap className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {session.name} · {session.className}
                        </div>
                        <div className="text-xs text-slate-600">
                          NIS: <span className="font-mono">{session.identifier}</span> ·{' '}
                          <span className="font-mono tabular-nums">{data?.results.length || 0}</span> riwayat evaluasi tercatat
                        </div>
                      </div>
                    </div>

                    {data && data.results.length > 0 && (
                      <div className="flex items-center gap-4 text-xs">
                        <div>
                          <span className="text-slate-500">Nilai Terakhir: </span>
                          <strong className="font-mono tabular-nums text-slate-900">{data.results[0].score}</strong>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            data.results[0].status === 'Tuntas' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {data.results[0].status === 'Tuntas' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <AlertCircle className="w-3.5 h-3.5" />
                          )}
                          {data.results[0].status}
                        </span>
                      </div>
                    )}
                  </section>
                )}

                {/* Filterable Learning Materials Directory */}
                <section className="space-y-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                      <h2 className="text-2xl font-bold text-slate-900">Pustaka Materi Pembelajaran</h2>
                      <p className="text-sm text-slate-600 mt-0.5">
                        Pilih mata pelajaran, kelas, atau format media untuk mulai belajar.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Cari judul materi..."
                          className="pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700 w-52"
                        />
                      </div>

                      <select
                        value={filterSubject}
                        onChange={(e) => setFilterSubject(e.target.value)}
                        aria-label="Filter mata pelajaran"
                        className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                      >
                        <option value="all">Semua Mapel</option>
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>

                      <select
                        value={filterClass}
                        onChange={(e) => setFilterClass(e.target.value)}
                        aria-label="Filter kelas"
                        className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-700"
                      >
                        <option value="all">Semua Kelas</option>
                        {classes.map((c) => (
                          <option key={c.id} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Format Segmented Filter Bar */}
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto w-fit max-w-full">
                    <button
                      type="button"
                      onClick={() => setFilterType('all')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        filterType === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Semua Format
                    </button>
                    {(['html', 'ebook', 'video', 'gambar', 'dokumen'] as MaterialType[]).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setFilterType(type)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          filterType === type
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {FORMAT_META[type].icon}
                        {FORMAT_META[type].label}
                      </button>
                    ))}
                  </div>

                  {filteredMaterials.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
                      <p className="text-sm text-slate-600">
                        {materials.length === 0
                          ? 'Belum ada materi pembelajaran yang diterbitkan. Guru dapat mengunggah materi melalui Dashboard Guru.'
                          : 'Tidak ada materi yang sesuai filter saat ini.'}
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {filteredMaterials.map((item) => {
                        const meta = FORMAT_META[item.type];
                        const cover =
                          item.coverImage && isSafeDisplayUrl(item.coverImage)
                            ? resolveAssetUrl(item.coverImage)
                            : '';
                        return (
                          <article
                            key={item.id}
                            className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-slate-300 transition-colors"
                          >
                            <div>
                              {cover ? (
                                <div className="aspect-16/9 bg-slate-100 overflow-hidden border-b border-slate-200">
                                  <img
                                    src={cover}
                                    alt={item.title}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                              ) : (
                                <div className="h-28 bg-slate-100 border-b border-slate-200 flex items-center justify-center text-slate-400">
                                  {meta.icon}
                                </div>
                              )}

                              <div className="p-5 space-y-2">
                                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                                  <span>{item.subjectName}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{item.className}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{meta.label}</span>
                                </div>
                                <h3 className="text-base font-bold text-slate-900 leading-snug">{item.title}</h3>
                                <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">{item.summary}</p>
                              </div>
                            </div>

                            <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-2">
                              <span className="text-xs text-slate-500 truncate">{item.createdBy}</span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleCopyMaterialShareLink(item.id)}
                                  title="Salin link langsung ke materi ini"
                                  aria-label={`Salin link ${item.title}`}
                                  className="p-2 text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                                >
                                  {copiedMaterialId === item.id ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPreviewMaterial(item)}
                                  className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                                >
                                  Buka Materi
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* SECTION 2: KUIS REAL-TIME */}
            {activeSection === 'kuis' && (
              <QuizRunner
                quizzes={quizzes}
                subjects={subjects}
                session={session}
                onRequireLogin={openStudentLogin}
                onQuizCompleted={() => void loadAll(false)}
              />
            )}

            {/* SECTION 3 & 4: ANALITIK GURU & APPS SCRIPT */}
            {(activeSection === 'guru' || activeSection === 'apps-script') && (
              <TeacherDashboard
                session={session}
                initialTab={teacherTab}
                shareUrl={shareUrl}
                classes={classes}
                subjects={subjects}
                materials={materials}
                quizzes={quizzes}
                users={data?.users || []}
                results={data?.results || []}
                analytics={data?.analytics || null}
                sheetsStatus={data?.sheetsStatus || null}
                onRequireTeacherLogin={openTeacherLogin}
                onDataChanged={() => loadAll(false)}
                onPreviewMaterial={(m) => setPreviewMaterial(m)}
              />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>Portal Bahan Ajar Suharni, S.Pd · Media Pembelajaran Interaktif &amp; Evaluasi Kimia SMA</span>
          <div className="flex items-center gap-5">
            <button type="button" onClick={handleCopyMainShareLink} className="hover:text-slate-900">
              {copiedShareLink ? 'Link Tersalin' : 'Salin Link'}
            </button>
            <button type="button" onClick={() => handleNavigate('materi')} className="hover:text-slate-900">
              Materi
            </button>
            <button type="button" onClick={() => handleNavigate('kuis')} className="hover:text-slate-900">
              Kuis
            </button>
            <button type="button" onClick={() => handleNavigate('guru')} className="hover:text-slate-900">
              Dashboard Guru
            </button>
            <button type="button" onClick={() => handleNavigate('apps-script')} className="hover:text-slate-900">
              Apps Script & Sheets
            </button>
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        initialTab={authInitialTab}
        classes={classes}
        hasEnvPasscode={hasEnvPasscode}
        needsFirstRunSetup={needsFirstRunSetup}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <MaterialViewerModal
        material={previewMaterial}
        shareBaseUrl={shareUrl}
        onClose={() => setPreviewMaterial(null)}
      />
    </div>
  );
}
