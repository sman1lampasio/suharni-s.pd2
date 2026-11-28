import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Download,
  ZoomIn,
  ZoomOut,
  ExternalLink,
  BookOpen,
  Copy,
  Check,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import type { Material } from '../types';
import { getYoutubeEmbedUrl, isSafeDisplayUrl, resolveAssetUrl } from '../lib/api';

interface MaterialViewerModalProps {
  material: Material | null;
  shareBaseUrl?: string;
  onClose: () => void;
}

const TYPE_LABELS: Record<Material['type'], string> = {
  html: 'Simulasi HTML Interaktif',
  ebook: 'E-Book Digital',
  video: 'Video Pembelajaran',
  gambar: 'Diagram / Gambar',
  dokumen: 'Dokumen & LKPD',
};

export const MaterialViewerModal: React.FC<MaterialViewerModalProps> = ({
  material,
  shareBaseUrl = '',
  onClose,
}) => {
  const [zoom, setZoom] = useState(1);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setZoom(1);
    setIsFullscreen(false);
  }, [material?.id]);

  useEffect(() => {
    if (!material) return;

    function handleFullscreenChange() {
      if (!document.fullscreenElement) {
        // Keep viewport fullscreen controllable independently unless user explicitly exited native fullscreen
        setIsFullscreen((prev) => (prev ? false : prev));
      }
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
          setIsFullscreen(false);
        } else if (isFullscreen) {
          setIsFullscreen(false);
        } else {
          onClose();
        }
      }
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [material, isFullscreen, onClose]);

  if (!material) return null;

  const safeUrl = isSafeDisplayUrl(material.fileUrl) ? resolveAssetUrl(material.fileUrl) : '';
  const youtubeEmbed = material.type === 'video' && safeUrl ? getYoutubeEmbedUrl(safeUrl) : null;
  const directShareLink = `${shareBaseUrl || window.location.origin}?materi=${encodeURIComponent(material.id)}`;

  function handleCopyMaterialLink() {
    navigator.clipboard.writeText(directShareLink);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  }

  async function toggleFullscreen() {
    if (!isFullscreen) {
      setIsFullscreen(true);
      try {
        if (modalRef.current && typeof modalRef.current.requestFullscreen === 'function' && !document.fullscreenElement) {
          await modalRef.current.requestFullscreen();
        }
      } catch {
        // Viewport full-screen mode remains active even if native Fullscreen API is blocked by an iframe
      }
    } else {
      setIsFullscreen(false);
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        }
      } catch {
        // Ignore
      }
    }
  }

  function handleCloseModal() {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    setIsFullscreen(false);
    onClose();
  }

  return (
    <div
      className={`fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center ${
        isFullscreen ? 'p-0' : 'p-3 sm:p-6'
      }`}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="viewer-title"
        className={`bg-white flex flex-col overflow-hidden transition-all duration-150 ${
          isFullscreen
            ? 'w-screen h-screen max-w-none max-h-none rounded-none border-0 shadow-none'
            : 'w-full max-w-6xl h-[90vh] max-h-[92vh] border border-slate-200 rounded-xl shadow-2xl'
        }`}
      >
        <div
          className={`border-b border-slate-200 flex items-center justify-between gap-3 bg-white shrink-0 ${
            isFullscreen ? 'px-4 py-2.5' : 'px-6 py-4'
          }`}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>{material.subjectName}</span>
              <span aria-hidden="true">·</span>
              <span>{material.className}</span>
              <span aria-hidden="true">·</span>
              <span>{TYPE_LABELS[material.type]}</span>
            </div>
            <h2
              id="viewer-title"
              className={`font-bold text-slate-900 truncate mt-0.5 ${isFullscreen ? 'text-base' : 'text-lg'}`}
            >
              {material.title}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {material.type === 'gambar' && (
              <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                  aria-label="Perkecil gambar"
                  className="p-1.5 text-slate-700 hover:bg-white rounded-md transition-colors"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono tabular-nums px-1.5 text-slate-700">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.25, Number((z + 0.25).toFixed(2))))}
                  aria-label="Perbesar gambar"
                  className="p-1.5 text-slate-700 hover:bg-white rounded-md transition-colors"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              title={isFullscreen ? 'Keluar dari layar penuh' : 'Tampilkan layar penuh'}
              aria-label={isFullscreen ? 'Keluar dari layar penuh' : 'Tampilkan layar penuh'}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyMaterialLink}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{copiedLink ? 'Link Tersalin' : 'Salin Link'}</span>
            </button>

            {safeUrl && (
              <a
                href={safeUrl}
                download={material.fileName || undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Unduh</span>
              </a>
            )}

            <button
              type="button"
              onClick={handleCloseModal}
              aria-label="Tutup pratinjau materi"
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div
          className={`flex-1 bg-slate-50 flex flex-col min-h-0 overflow-hidden ${
            isFullscreen ? 'p-0' : 'p-4 sm:p-5'
          }`}
        >
          {material.type === 'html' && (
            <div
              className={`bg-white overflow-hidden flex-1 flex flex-col min-h-0 ${
                isFullscreen ? 'border-0 rounded-none' : 'border border-slate-200 rounded-xl'
              }`}
            >
              {material.htmlContent ? (
                <iframe
                  title={material.title}
                  sandbox="allow-scripts"
                  srcDoc={material.htmlContent}
                  allowFullScreen
                  className="w-full h-full flex-1 min-h-0 border-0 block"
                />
              ) : safeUrl ? (
                <iframe
                  title={material.title}
                  sandbox="allow-scripts"
                  src={safeUrl}
                  allowFullScreen
                  className="w-full h-full flex-1 min-h-0 border-0 block"
                />
              ) : (
                <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
                  Konten HTML interaktif tidak tersedia.
                </div>
              )}
            </div>
          )}

          {material.type === 'ebook' && (
            <div
              className={`bg-white overflow-hidden flex-1 flex flex-col min-h-0 ${
                isFullscreen ? 'border-0 rounded-none' : 'border border-slate-200 rounded-xl'
              }`}
            >
              {material.htmlContent ? (
                <iframe
                  title={material.title}
                  sandbox="allow-scripts"
                  srcDoc={material.htmlContent}
                  allowFullScreen
                  className="w-full h-full flex-1 min-h-0 border-0 block"
                />
              ) : safeUrl ? (
                <iframe
                  title={material.title}
                  src={safeUrl}
                  allowFullScreen
                  className="w-full h-full flex-1 min-h-0 border-0 block"
                />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-center">
                  <BookOpen className="w-10 h-10 text-slate-400" />
                  <p className="text-sm text-slate-600 max-w-md">{material.summary}</p>
                </div>
              )}
            </div>
          )}

          {material.type === 'video' && (
            <div
              className={`bg-slate-900 overflow-hidden flex-1 flex items-center justify-center min-h-0 ${
                isFullscreen ? 'w-full h-full rounded-none border-0' : 'border border-slate-800 rounded-xl w-full'
              }`}
            >
              {youtubeEmbed ? (
                <iframe
                  title={material.title}
                  src={youtubeEmbed}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0 block"
                />
              ) : safeUrl ? (
                <video controls src={safeUrl} className="w-full h-full object-contain">
                  Browser Anda tidak mendukung pemutar video HTML5.
                </video>
              ) : (
                <p className="text-sm text-slate-300">Sumber video belum tersedia.</p>
              )}
            </div>
          )}

          {material.type === 'gambar' && (
            <div
              className={`bg-white p-4 overflow-auto flex items-center justify-center flex-1 min-h-0 ${
                isFullscreen ? 'rounded-none border-0' : 'border border-slate-200 rounded-xl'
              }`}
            >
              {safeUrl ? (
                <img
                  src={safeUrl}
                  alt={material.title}
                  referrerPolicy="no-referrer"
                  style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
                  className="object-contain max-w-full max-h-full transition-transform duration-150"
                />
              ) : (
                <p className="text-sm text-slate-500">Berkas gambar tidak ditemukan.</p>
              )}
            </div>
          )}

          {material.type === 'dokumen' && (
            <div
              className={`bg-white overflow-hidden flex-1 flex flex-col min-h-0 ${
                isFullscreen ? 'border-0 rounded-none' : 'border border-slate-200 rounded-xl'
              }`}
            >
              {material.htmlContent ? (
                <iframe
                  title={material.title}
                  sandbox="allow-scripts"
                  srcDoc={material.htmlContent}
                  allowFullScreen
                  className="w-full h-full flex-1 min-h-0 border-0 block"
                />
              ) : safeUrl && safeUrl.toLowerCase().endsWith('.pdf') ? (
                <iframe title={material.title} src={safeUrl} allowFullScreen className="w-full h-full flex-1 min-h-0 border-0 block" />
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-4">
                  <div className="max-w-lg space-y-2">
                    <h3 className="text-base font-bold text-slate-900">{material.fileName}</h3>
                    <p className="text-sm text-slate-600">{material.summary}</p>
                  </div>
                  {safeUrl && (
                    <a
                      href={safeUrl}
                      download={material.fileName || undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Buka / Unduh Dokumen
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          {!isFullscreen && (
            <div className="mt-3 px-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 shrink-0">
              <p className="max-w-2xl">{material.summary}</p>
              <span>Diunggah oleh {material.createdBy}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

