import React, { useEffect, useState } from 'react';
import { Clock, CheckCircle2, AlertCircle, ArrowRight, RotateCcw, Award } from 'lucide-react';
import type { Quiz, QuizSubmissionFeedback, Subject } from '../types';
import { submitQuizAnswers, type SessionInfo } from '../lib/api';

interface QuizRunnerProps {
  quizzes: Quiz[];
  subjects: Subject[];
  session: SessionInfo | null;
  onRequireLogin: () => void;
  onQuizCompleted: () => void;
}

export const QuizRunner: React.FC<QuizRunnerProps> = ({
  quizzes,
  subjects,
  session,
  onRequireLogin,
  onQuizCompleted,
}) => {
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [feedback, setFeedback] = useState<QuizSubmissionFeedback | null>(null);

  const filteredQuizzes =
    selectedSubject === 'all' ? quizzes : quizzes.filter((q) => q.subjectId === selectedSubject);

  useEffect(() => {
    if (!activeQuiz || feedback) return;
    if (secondsLeft <= 0) {
      void handleFinishQuiz();
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQuiz, feedback, secondsLeft]);

  function startQuiz(quiz: Quiz) {
    if (!session) {
      onRequireLogin();
      return;
    }
    setActiveQuiz(quiz);
    setCurrentIdx(0);
    setAnswers({});
    setFeedback(null);
    setSubmitError('');
    setSecondsLeft(quiz.durationMinutes * 60);
    setStartedAt(Date.now());
  }

  async function handleFinishQuiz() {
    if (!activeQuiz || submitting) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const elapsedSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      const res = await submitQuizAnswers(activeQuiz.id, answers, elapsedSec);
      setFeedback(res);
      onQuizCompleted();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Gagal mengirim jawaban kuis.');
    } finally {
      setSubmitting(false);
    }
  }

  function formatTimer(sec: number) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  // Active Quiz Feedback View
  if (activeQuiz && feedback) {
    const { result, review, sheetsSynced } = feedback;
    const passed = result.status === 'Tuntas';

    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
            <div>
              <div className="text-xs text-slate-500">
                {result.subjectName} · {result.className} · {result.studentName}
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mt-1">{result.quizTitle}</h2>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <div className="text-xs text-slate-500">Skor Akhir</div>
                <div className="text-3xl font-bold font-mono tabular-nums text-slate-900">{result.score}</div>
              </div>
              <div
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold ${
                  passed ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {passed ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                <span>{passed ? 'Tuntas KKM' : 'Perlu Remedial'}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-5 border-b border-slate-200">
            <div>
              <div className="text-xs text-slate-500">Jawaban Benar</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                {result.correctCount} / {result.totalQuestions}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Batas KKM</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900">{activeQuiz.passingScore}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Durasi Pengerjaan</div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900">{result.timeSpentSec} detik</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Basis Data Evaluasi</div>
              <div className="text-sm font-semibold text-slate-900 mt-0.5">
                {sheetsSynced ? 'Tersinkron ke Google Sheets' : 'Tersimpan di Server Lokal'}
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900">Pembahasan Real-Time per Soal</h3>
            {review.map((item, i) => (
              <div key={item.questionId} className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold text-slate-900">
                    {i + 1}. {item.prompt}
                  </p>
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                      item.isCorrect ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {item.isCorrect ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                    {item.isCorrect ? 'Benar' : 'Kurang Tepat'}
                  </span>
                </div>
                <div className="text-xs text-slate-600 space-y-1">
                  <div>
                    Jawaban Anda:{' '}
                    <strong className="text-slate-900">
                      {item.selectedIndex >= 0 ? item.options[item.selectedIndex] : 'Tidak dijawab'}
                    </strong>
                  </div>
                  {!item.isCorrect && (
                    <div>
                      Kunci Benar: <strong className="text-emerald-700">{item.options[item.correctIndex]}</strong>
                    </div>
                  )}
                  <p className="text-slate-700 pt-1">{item.explanation}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => startQuiz(activeQuiz)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Ulangi Kuis
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveQuiz(null);
                setFeedback(null);
              }}
              className="px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
            >
              Kembali ke Daftar Kuis
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Active Quiz Taking View
  if (activeQuiz) {
    const question = activeQuiz.questions[currentIdx];
    const answeredCount = Object.keys(answers).length;
    const isLast = currentIdx === activeQuiz.questions.length - 1;

    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <div className="text-xs text-slate-500">
                {activeQuiz.subjectName} · Soal {currentIdx + 1} dari {activeQuiz.questions.length}
              </div>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">{activeQuiz.title}</h2>
            </div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-lg text-sm font-mono tabular-nums font-semibold text-slate-900">
              <Clock className="w-4 h-4 text-blue-700" />
              {formatTimer(secondsLeft)}
            </div>
          </div>

          {submitError && (
            <div className="mt-4 p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {submitError}
            </div>
          )}

          <div className="py-6">
            <p className="text-base font-semibold text-slate-900 leading-relaxed mb-5">
              {currentIdx + 1}. {question.prompt}
            </p>
            <div className="space-y-3">
              {question.options.map((opt, idx) => {
                const selected = answers[question.id] === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setAnswers((prev) => ({ ...prev, [question.id]: idx }))}
                    className={`w-full text-left px-4 py-3.5 rounded-lg border text-sm transition-colors flex items-start gap-3 ${
                      selected
                        ? 'bg-blue-50 border-blue-700 text-slate-900 font-medium'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-mono font-semibold shrink-0 ${
                        selected ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="pt-0.5">{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-5 border-t border-slate-200 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg transition-colors"
            >
              Sebelumnya
            </button>

            <div className="flex items-center gap-2">
              {!isLast ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.min(activeQuiz.questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                >
                  Berikutnya
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleFinishQuiz()}
                  className="px-5 py-2 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors"
                >
                  {submitting ? 'Menilai Jawaban...' : 'Selesai & Nilai Otomatis'}
                </button>
              )}
            </div>
          </div>
        </div>

        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Navigasi Soal</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {answeredCount}/{activeQuiz.questions.length} Terjawab
            </span>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {activeQuiz.questions.map((q, idx) => {
              const isAnswered = typeof answers[q.id] === 'number';
              const isCurrent = idx === currentIdx;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-10 rounded-lg text-xs font-mono font-semibold transition-colors ${
                    isCurrent
                      ? 'bg-blue-700 text-white'
                      : isAnswered
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setActiveQuiz(null)}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Batalkan Kuis
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleFinishQuiz()}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors"
            >
              Kumpulkan Sekarang
            </button>
          </div>
        </aside>
      </div>
    );
  }

  // Quiz Directory View
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Evaluasi & Kuis Real-Time</h2>
          <p className="text-sm text-slate-600 mt-1">
            Sistem penilaian otomatis dengan pembahasan langsung dan pencatatan nilai ke Google Sheets.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          <button
            type="button"
            onClick={() => setSelectedSubject('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              selectedSubject === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Semua Mapel
          </button>
          {subjects.map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => setSelectedSubject(sub.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedSubject === sub.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {sub.name}
            </button>
          ))}
        </div>
      </div>

      {filteredQuizzes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm text-slate-600">
            {quizzes.length === 0
              ? 'Belum ada kuis evaluasi yang tersedia saat ini.'
              : 'Belum ada kuis untuk mata pelajaran ini.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredQuizzes.map((quiz) => (
            <article
              key={quiz.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between hover:border-slate-300 transition-colors"
            >
              <div>
                <div className="text-xs text-slate-500">
                  {quiz.subjectName} · {quiz.className}
                </div>
                <h3 className="text-lg font-bold text-slate-900 mt-1.5 leading-snug">{quiz.title}</h3>
                <div className="mt-4 grid grid-cols-3 gap-2 pt-4 border-t border-slate-100 text-xs">
                  <div>
                    <span className="text-slate-500 block">Soal</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {quiz.questions.length} butir
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Durasi</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {quiz.durationMinutes} menit
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">KKM</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">{quiz.passingScore}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => startQuiz(quiz)}
                className="mt-6 w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
              >
                <Award className="w-4 h-4" />
                {session ? 'Mulai Evaluasi' : 'Masuk untuk Mengerjakan'}
              </button>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
