import React, { useEffect, useState } from 'react';
import {
  Download,
  Trash2,
  X,
  Image as ImageIcon,
  Printer,
  RefreshCw,
  Calendar,
  Layers,
  FileText,
} from 'lucide-react';
import { SessionRecord } from '../../../shared/types';
import { printA4SheetInIframe } from '../../services/colorPrintEngine';

export const ColorGalleryView: React.FC = () => {
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSession, setSelectedSession] = useState<SessionRecord | null>(null);
  const [activeImageUrl, setActiveImageUrl] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeletePhotoId, setConfirmDeletePhotoId] = useState<string | null>(null);

  const fetchSessions = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/sessions?mode=color');
      if (res.ok) {
        const data = (await res.json()) as SessionRecord[];
        setSessions(data);
        if (selectedSession) {
          const refreshed = data.find((s) => s.id === selectedSession.id) ?? null;
          setSelectedSession(refreshed);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchSessions();
  }, []);

  const openSession = (session: SessionRecord) => {
    setSelectedSession(session);
    setActiveImageUrl(
      session.finalCompositionUrl ||
        session.photos[0]?.processedUrl ||
        session.photos[0]?.originalUrl ||
        null
    );
    setConfirmDeleteId(null);
    setConfirmDeletePhotoId(null);
  };

  const handleDeleteSession = async (sessionId: string) => {
    const res = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (selectedSession?.id === sessionId) {
        setSelectedSession(null);
        setActiveImageUrl(null);
      }
      setConfirmDeleteId(null);
    }
  };

  const handleDeletePhoto = async (sessionId: string, photoId: string) => {
    const res = await fetch(
      `/api/sessions/${encodeURIComponent(sessionId)}/photos/${encodeURIComponent(photoId)}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      const updated = (await res.json()) as SessionRecord;
      setSessions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      setSelectedSession(updated);
      setActiveImageUrl(
        updated.finalCompositionUrl ||
          updated.photos[0]?.processedUrl ||
          updated.photos[0]?.originalUrl ||
          null
      );
      setConfirmDeletePhotoId(null);
    }
  };

  const formatTimestamp = (ts: number) =>
    new Date(ts).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 ms-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#4A3436]/10">
        <div>
          <p className="text-xs font-medium text-[#8E2E3B] mb-1">Color + B&amp;W A4 Archive</p>
          <h1 className="font-serif-editorial text-4xl font-semibold text-[#2B2324]">
            Captured Moments Gallery
          </h1>
          <p className="text-sm text-[#6B5D5E] mt-1">
            A4 rotated print sheets, A4 PDFs, filtered photographs, and unfiltered originals preserved on disk.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-[#6B5D5E] font-mono-tabular">
            {sessions.length} session{sessions.length === 1 ? '' : 's'}
          </span>
          <button
            type="button"
            onClick={() => void fetchSessions()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#FFFDFD] border border-[#4A3436]/12 text-xs font-medium text-[#2B2324] hover:border-[#8E2E3B]/40 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-24 text-center text-sm text-[#6B5D5E]">
          Loading color studio archive...
        </div>
      ) : sessions.length === 0 ? (
        <div className="py-24 text-center max-w-md mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-[#F3EAE9] text-[#8E2E3B] flex items-center justify-center mx-auto mb-4">
            <ImageIcon className="w-6 h-6" />
          </div>
          <h2 className="font-serif-editorial text-2xl font-semibold text-[#2B2324]">
            No moments captured yet
          </h2>
          <p className="mt-2 text-sm text-[#6B5D5E] leading-relaxed">
            Return to the Booth view and press CREATE YOUR MOMENT to capture your first color or monochrome A4 print sheet.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {sessions.map((session) => {
            const cover =
              session.finalCompositionUrl ||
              session.photos[0]?.processedUrl ||
              session.photos[0]?.originalUrl ||
              '';
            const displayFilterName = session.filterName || session.layoutName;
            return (
              <div
                key={session.id}
                className="group rounded-2xl bg-[#FFFDFD] border border-[#4A3436]/10 overflow-hidden flex flex-col justify-between transition-[border-color] duration-200 hover:border-[#8E2E3B]/35 ms-card-contain"
              >
                <button
                  type="button"
                  onClick={() => openSession(session)}
                  className="block w-full text-left cursor-pointer focus-visible:outline-none"
                >
                  <div className="aspect-[4/5] w-full bg-[#F3EAE9] overflow-hidden flex items-center justify-center p-4">
                    {cover ? (
                      <img
                        src={cover}
                        alt={`${displayFilterName} A4 keepsake`}
                        loading="lazy"
                        decoding="async"
                        className="max-h-full max-w-full object-contain shadow-sm group-hover:scale-[1.015] transition-transform duration-200"
                      />
                    ) : (
                      <div className="text-xs text-[#6B5D5E]">No image saved</div>
                    )}
                  </div>
                </button>

                <div className="p-5 border-t border-[#4A3436]/8">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-serif-editorial text-xl font-semibold text-[#2B2324] leading-tight">
                        {displayFilterName}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6B5D5E]">
                        <span>{session.eventTitle}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-tabular">
                          {session.photos.length} photo{session.photos.length === 1 ? '' : 's'}
                        </span>
                        {session.aspectRatio && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular uppercase">{session.aspectRatio}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {session.finalCompositionUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            printA4SheetInIframe(
                              session.finalCompositionUrl!,
                              `${session.eventTitle} - ${displayFilterName}`
                            )
                          }
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6B5D5E] hover:text-[#8E2E3B] hover:bg-[#F3EAE9] transition-colors cursor-pointer"
                          title="Print A4 Sheet"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      )}
                      {session.printPdfUrl && (
                        <a
                          href={`${session.printPdfUrl}?download=1`}
                          download
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6B5D5E] hover:text-[#8E2E3B] hover:bg-[#F3EAE9] transition-colors"
                          title="Download A4 PDF"
                        >
                          <FileText className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#4A3436]/8 flex items-center justify-between text-[11px] text-[#6B5D5E]">
                    <span className="font-mono-tabular">{formatTimestamp(session.createdAt)}</span>
                    {confirmDeleteId === session.id ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleDeleteSession(session.id)}
                          className="text-[#8E2E3B] font-semibold hover:underline cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-[#6B5D5E] hover:text-[#2B2324] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(session.id)}
                        className="inline-flex items-center gap-1 text-[#6B5D5E] hover:text-[#8E2E3B] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedSession && (
        <div className="fixed inset-0 z-50 bg-[#2B2324]/75 flex items-center justify-center p-4 md:p-8 ms-fade-in">
          <div className="w-full max-w-6xl max-h-[92vh] rounded-2xl bg-[#FAF5F5] border border-[#4A3436]/15 overflow-hidden flex flex-col ms-scale-in">
            <div className="flex items-center justify-between px-6 py-4 bg-[#FFFDFD] border-b border-[#4A3436]/10">
              <div>
                <h2 className="font-serif-editorial text-2xl font-semibold text-[#2B2324]">
                  {selectedSession.filterName || selectedSession.layoutName}
                  {typeof selectedSession.filterIntensity === 'number'
                    ? ` · ${selectedSession.filterIntensity}%`
                    : ''}
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5D5E] mt-0.5">
                  <span className="inline-flex items-center gap-1">
                    <Layers className="w-3.5 h-3.5" />
                    {selectedSession.eventTitle}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular">
                    <Calendar className="w-3.5 h-3.5" />
                    {formatTimestamp(selectedSession.createdAt)}
                  </span>
                  {selectedSession.aspectRatio && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular uppercase">
                        Ratio: {selectedSession.aspectRatio}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedSession(null);
                  setActiveImageUrl(null);
                }}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6B5D5E] hover:text-[#2B2324] hover:bg-[#F3EAE9] cursor-pointer"
                aria-label="Close lightbox"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-8 bg-[#F3EAE9] p-6 flex items-center justify-center min-h-[360px]">
                {activeImageUrl ? (
                  <img
                    src={activeImageUrl}
                    alt="Selected color studio photograph"
                    className="max-h-[68vh] max-w-full object-contain shadow-lg"
                  />
                ) : (
                  <div className="text-sm text-[#6B5D5E]">No image available</div>
                )}
              </div>

              <div className="lg:col-span-4 bg-[#FFFDFD] border-t lg:border-t-0 lg:border-l border-[#4A3436]/10 p-6 flex flex-col justify-between gap-6">
                <div className="space-y-5">
                  {selectedSession.finalCompositionUrl && (
                    <div>
                      <div className="text-xs font-medium text-[#6B5D5E] mb-2">
                        A4 Rotated Print Sheet
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveImageUrl(selectedSession.finalCompositionUrl ?? null)
                        }
                        className={`w-full p-2 rounded-xl border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                          activeImageUrl === selectedSession.finalCompositionUrl
                            ? 'border-[#8E2E3B] bg-[#FAF5F5]'
                            : 'border-[#4A3436]/12 hover:border-[#8E2E3B]/40'
                        }`}
                      >
                        <img
                          src={selectedSession.finalCompositionUrl}
                          alt="A4 sheet thumbnail"
                          className="w-12 h-16 object-cover rounded bg-[#F3EAE9]"
                        />
                        <div>
                          <div className="text-xs font-semibold text-[#2B2324]">
                            A4 Print Layout (90° Rotated)
                          </div>
                          <div className="text-[11px] text-[#6B5D5E]">
                            {selectedSession.photos.length <= 3 ? '1 Column' : '2 Columns'} · {selectedSession.filterName}
                          </div>
                        </div>
                      </button>
                    </div>
                  )}

                  <div>
                    <div className="text-xs font-medium text-[#6B5D5E] mb-2">
                      Captured Photographs ({selectedSession.photos.length})
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {selectedSession.photos.map((photo) => {
                        const filteredUrl = photo.processedUrl || photo.originalUrl;
                        const isFilteredSelected =
                          activeImageUrl === filteredUrl && !!photo.processedUrl;
                        const isOriginalSelected = activeImageUrl === photo.originalUrl;
                        return (
                          <div
                            key={photo.id}
                            className={`rounded-xl border p-1.5 transition-colors ${
                              isFilteredSelected || isOriginalSelected
                                ? 'border-[#8E2E3B] bg-[#FAF5F5]'
                                : 'border-[#4A3436]/12'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setActiveImageUrl(filteredUrl)}
                              className="w-full aspect-[4/3] overflow-hidden rounded-lg bg-[#F3EAE9] cursor-pointer block"
                            >
                              <img
                                src={filteredUrl}
                                alt={`Captured frame ${photo.index}`}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover"
                              />
                            </button>

                            <div className="mt-1.5 px-1 flex items-center justify-between text-[11px] text-[#6B5D5E]">
                              <span className="font-mono-tabular">#{photo.index}</span>
                              <div className="flex items-center gap-1.5">
                                {photo.processedUrl && (
                                  <button
                                    type="button"
                                    onClick={() => setActiveImageUrl(photo.processedUrl!)}
                                    className={`text-[10px] font-medium cursor-pointer ${
                                      isFilteredSelected
                                        ? 'text-[#8E2E3B] underline'
                                        : 'hover:text-[#2B2324]'
                                    }`}
                                  >
                                    Filtered
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => setActiveImageUrl(photo.originalUrl)}
                                  className={`text-[10px] font-medium cursor-pointer ${
                                    isOriginalSelected
                                      ? 'text-[#8E2E3B] underline'
                                      : 'hover:text-[#2B2324]'
                                  }`}
                                >
                                  Original
                                </button>
                                {confirmDeletePhotoId === photo.id ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleDeletePhoto(selectedSession.id, photo.id)
                                    }
                                    className="text-[#8E2E3B] font-semibold cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeletePhotoId(photo.id)}
                                    className="hover:text-[#8E2E3B] cursor-pointer"
                                    title="Delete photo"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#4A3436]/10 space-y-2.5">
                  {selectedSession.finalCompositionUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        printA4SheetInIframe(
                          selectedSession.finalCompositionUrl!,
                          `${selectedSession.eventTitle} - ${selectedSession.filterName || 'Moment Studio'}`
                        )
                      }
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#8E2E3B] text-white text-xs font-medium hover:bg-[#74232F] transition-colors cursor-pointer"
                    >
                      <Printer className="w-4 h-4" />
                      <span>Print on A4 Page</span>
                    </button>
                  )}
                  {selectedSession.printPdfUrl && (
                    <a
                      href={`${selectedSession.printPdfUrl}?download=1`}
                      download
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 text-xs font-medium text-[#2B2324] hover:border-[#8E2E3B]/40 transition-colors"
                    >
                      <FileText className="w-4 h-4" />
                      <span>Download A4 PDF</span>
                    </a>
                  )}
                  {activeImageUrl && (
                    <a
                      href={`${activeImageUrl}?download=1`}
                      download
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#FAF5F5] border border-[#4A3436]/15 text-xs font-medium text-[#2B2324] hover:border-[#8E2E3B]/40 transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download Active Image</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
