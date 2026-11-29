import { useMemo, useState } from 'react';
import { AlertCircle, Check, FolderOpen, ShieldAlert, X } from 'lucide-react';
import {
  PortfolioPhotoEntry,
  formatUsdCents,
  getRayPortfolioCatalogData,
} from '../portfolio/portfolioCatalogBridge';

export type PortfolioPickTarget =
  | 'relief'
  | 'deskew'
  | 'sample-art'
  | 'stage-backdrop'
  | 'sign-picture';

interface PortfolioPickerModalProps {
  open: boolean;
  target: PortfolioPickTarget;
  busyId?: string | null;
  activeUrl?: string | null;
  onClose: () => void;
  onSelect: (entry: PortfolioPhotoEntry) => void;
}

const TARGET_TITLES: Record<PortfolioPickTarget, string> = {
  relief: 'Choose from my portfolio — 3D / 2D / Isometric Photo Relief',
  deskew: 'Choose from my portfolio — Straighten (Deskew) & Calibrate Scale',
  'sample-art': 'Choose from my portfolio — Panel Art / Plasma Cutout',
  'stage-backdrop': 'Choose from my portfolio — Live-Action Stage Background',
  'sign-picture': 'Choose from my portfolio — Sign Graphic',
};

export function PortfolioPickerModal({
  open,
  target,
  busyId,
  activeUrl,
  onClose,
  onSelect,
}: PortfolioPickerModalProps) {
  const { catalog, pieces, readiness, photos, portalBackgrounds, portalOptionalDiagrams } =
    useMemo(() => getRayPortfolioCatalogData(), []);
  const [selectedPieceFilter, setSelectedPieceFilter] = useState<string>('all');

  if (!open) return null;

  const filteredPhotos =
    selectedPieceFilter === 'all'
      ? photos
      : selectedPieceFilter === 'portal-stage'
        ? [...portalBackgrounds, ...portalOptionalDiagrams]
        : photos.filter((p) => p.catalogPieceId === selectedPieceFilter);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={TARGET_TITLES[target]}
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] flex flex-col bg-[#141416] border border-[#c9883d]/70 rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#2a2a2e] bg-[#18181b] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-display uppercase tracking-[0.14em] text-xs text-[#e8a317] m-0 flex items-center gap-1.5">
              <FolderOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Ray&apos;s Artist Portfolio · 2026 ({catalog.artistName})
            </p>
            <h3 className="text-base sm:text-lg text-[#f2efe8] m-0 mt-0.5">
              {TARGET_TITLES[target]}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close portfolio picker"
            className="p-2 rounded-lg border border-[#2a2a2e] bg-[#101012] text-[#cfc9bf] hover:border-[#e8a317] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Catalog 4 Real Piece Slots */}
        <div className="px-5 py-3 border-b border-[#2a2a2e] bg-[#101012] space-y-2.5 overflow-y-auto max-h-56 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#c9883d]">
              Catalog Source of Truth — 4 Seeded Portfolio Pieces
            </span>
            <span className="text-[11px] text-[#a8a29a] flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-[#f59e0b]" aria-hidden="true" />
              Unmeasured / unpriced pieces are flagged NEEDING RAY&apos;S MEASUREMENT and never go to checkout.
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedPieceFilter('all')}
              className={`px-2.5 py-1.5 rounded-md border text-xs font-semibold cursor-pointer ${
                selectedPieceFilter === 'all'
                  ? 'border-[#e8a317] bg-[#c9883d] text-[#141210]'
                  : 'border-[#2a2a2e] bg-[#18181b] text-[#cfc9bf] hover:border-[#c9883d]/70'
              }`}
            >
              All Real Photos &amp; Drawings ({photos.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedPieceFilter('portal-stage')}
              className={`px-2.5 py-1.5 rounded-md border text-xs font-semibold cursor-pointer ${
                selectedPieceFilter === 'portal-stage'
                  ? 'border-[#38bdf8] bg-[#38bdf8] text-[#091526]'
                  : 'border-[#38bdf8]/45 bg-[#0d1829] text-[#7dd3fc] hover:border-[#38bdf8]'
              }`}
            >
              3D Portal Backgrounds ({portalBackgrounds.length} + {portalOptionalDiagrams.length} diagrams)
            </button>
            {pieces.map((piece) => {
              const count = photos.filter(
                (p) => p.catalogPieceId === piece.id,
              ).length;
              const active = selectedPieceFilter === piece.id;
              return (
                <button
                  key={piece.id}
                  type="button"
                  onClick={() => setSelectedPieceFilter(piece.id)}
                  className={`px-2.5 py-1.5 rounded-md border text-xs text-left cursor-pointer ${
                    active
                      ? 'border-[#e8a317] bg-[#242018] text-[#e8a317] font-semibold'
                      : 'border-[#2a2a2e] bg-[#18181b] text-[#cfc9bf] hover:border-[#c9883d]/70'
                  }`}
                >
                  <span className="line-clamp-1">{piece.title}</span>
                  <span className="block text-[10px] text-[#a8a29a]">
                    {piece.medium} · {count} visual{count === 1 ? '' : 's'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Honest Status Card for Selected Piece */}
          {selectedPieceFilter !== 'all' &&
            selectedPieceFilter !== 'portal-stage' &&
            (() => {
              const piece = pieces.find((p) => p.id === selectedPieceFilter);
              if (!piece) return null;
              const rep = readiness[piece.id];
              return (
                <div className="rounded-lg border border-[#4a3a18] bg-[#1a1409] p-2.5 text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-[#f2efe8]">{piece.title}</strong>
                    <span className="px-2 py-0.5 rounded bg-[#2a2010] border border-[#f59e0b]/50 text-[#fcd34d] text-[10px] font-semibold">
                      {formatUsdCents(piece.price.amountCents)}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#d5cfc5] m-0">
                    Availability: <strong>{piece.availability}</strong> · Checkout:{' '}
                    <strong>
                      {rep?.shopCheckoutReady ? 'Ready' : 'Blocked (Commission / Quote only)'}
                    </strong>
                    {piece.dimensions.note ? ` · ${piece.dimensions.note}` : ''}
                  </p>
                </div>
              );
            })()}
        </div>

        {/* Uncropped Real Photos Grid */}
        <div className="p-5 overflow-y-auto flex-1">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
            {filteredPhotos.map((entry) => {
              const isBusy = busyId === entry.id;
              const isActive = activeUrl === entry.url;
              return (
                <button
                  key={entry.id}
                  type="button"
                  disabled={Boolean(busyId)}
                  onClick={() => onSelect(entry)}
                  className={`group flex flex-col rounded-xl border text-left overflow-hidden bg-[#101012] transition-colors cursor-pointer disabled:opacity-60 ${
                    isActive
                      ? 'border-[#e8a317] ring-1 ring-[#e8a317]'
                      : 'border-[#2a2a2e] hover:border-[#e8a317]'
                  }`}
                >
                  <div className="relative w-full h-36 bg-[#09090b] flex items-center justify-center p-1.5">
                    <img
                      src={entry.url}
                      alt={entry.alt}
                      loading="lazy"
                      className="max-w-full max-h-full w-auto h-auto object-contain"
                    />
                    {entry.isOptionalDiagram && (
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#1e1b4b]/90 border border-[#818cf8]/60 text-[#c7d2fe] text-[9px] font-bold">
                        Design diagram · Not a photo
                      </span>
                    )}
                    {isActive && (
                      <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#e8a317] text-[#141210] text-[10px] font-bold">
                        <Check className="w-3 h-3" aria-hidden="true" />
                        Active
                      </span>
                    )}
                    {isBusy && (
                      <span className="absolute inset-0 bg-black/65 flex items-center justify-center text-xs font-semibold text-[#e8a317]">
                        Loading…
                      </span>
                    )}
                  </div>
                  <div className="p-2.5 space-y-1 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="text-xs font-semibold text-[#f2efe8] m-0 leading-snug group-hover:text-[#e8a317]">
                        {entry.pieceName}
                      </p>
                      <p className="text-[10px] text-[#a8a29a] m-0 mt-0.5 line-clamp-2">
                        {entry.catalogPieceTitle}
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] ${
                        entry.isOptionalDiagram
                          ? 'text-[#a5b4fc]'
                          : entry.isPortalBackground
                            ? 'text-[#7dd3fc]'
                            : 'text-[#fcd34d]'
                      }`}
                    >
                      <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                      {entry.isOptionalDiagram
                        ? 'Design diagram (not a photo)'
                        : entry.isPortalBackground
                          ? 'Portal stage photo · Uncalibrated'
                          : entry.kind === 'TECHNICAL_DRAWING_SVG'
                            ? 'Concept SVG'
                            : 'Uncalibrated on load'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
