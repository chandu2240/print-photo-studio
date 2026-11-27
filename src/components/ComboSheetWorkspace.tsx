import { useState } from 'react';
import { AlertTriangle, Tag } from 'lucide-react';
import type { BeautifyConfig, BorderConfig, SheetConfig } from '../types/cropper';
import type { SheetPackResult } from '../utils/sheetPacker';
import { buildBeautifyFilter, resolveClampedBorderPx } from '../utils/cropCanvas';

interface ComboSheetWorkspaceProps {
  sheet: SheetConfig;
  packResult: SheetPackResult;
  border: BorderConfig;
  dpi: number;
  beautify: BeautifyConfig;
  photoBackgroundColor?: string;
}

export function ComboSheetWorkspace({
  sheet,
  packResult,
  border,
  dpi,
  beautify,
  photoBackgroundColor,
}: ComboSheetWorkspaceProps) {
  const [showLabels, setShowLabels] = useState(true);
  const { sheetWidthPx, sheetHeightPx, placed, unplacedCount, usedAreaPercent } = packResult;

  return (
    <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
      {/* Sheet Preview Canvas */}
      <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-950 p-4 sm:p-8">
        <div
          aria-label="Combo print sheet preview"
          className="relative w-full max-w-[540px] overflow-hidden rounded-sm shadow-2xl ring-1 ring-slate-700"
          style={{
            aspectRatio: `${sheetWidthPx} / ${sheetHeightPx}`,
            backgroundColor: sheet.backgroundColor,
          }}
        >
          {placed.map((rect) => {
            const leftPct = (rect.xPx / sheetWidthPx) * 100;
            const topPct = (rect.yPx / sheetHeightPx) * 100;
            const widthPct = (rect.widthPx / sheetWidthPx) * 100;
            const heightPct = (rect.heightPx / sheetHeightPx) * 100;

            const borderPx = resolveClampedBorderPx(border, dpi, rect.widthPx, rect.heightPx);
            const previewBorderPx =
              borderPx > 0
                ? Math.max(1, Math.round((borderPx / sheetWidthPx) * 520))
                : 0;

            return (
              <div
                key={rect.id}
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  width: `${widthPct}%`,
                  height: `${heightPct}%`,
                  backgroundColor:
                    previewBorderPx > 0 ? border.color : photoBackgroundColor ?? 'transparent',
                  padding: `${previewBorderPx}px`,
                }}
                className={`absolute overflow-hidden ${
                  sheet.showCutGuides ? 'outline-1 outline-dashed outline-slate-500/70' : ''
                }`}
              >
                <img
                  src={rect.imageSrc}
                  alt={rect.label}
                  className="h-full w-full object-cover"
                  style={{ filter: buildBeautifyFilter(beautify) }}
                />

                {showLabels && (
                  <span className="pointer-events-none absolute bottom-1 left-1 rounded bg-slate-950/75 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-100 backdrop-blur-xs">
                    {rect.label}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Sheet Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-900/95 px-4 py-3 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-slate-300">
          <span>
            Sheet: <strong className="text-white">{sheet.width} × {sheet.height} {sheet.unit}</strong>
          </span>
          <span className="text-slate-600">•</span>
          <span>
            Placed: <strong className="text-indigo-300">{placed.length} photos</strong>
          </span>
          <span className="text-slate-600">•</span>
          <span>
            Area used: <strong className="text-emerald-300">{usedAreaPercent}%</strong>
          </span>

          {unplacedCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
              {unplacedCount} photo{unplacedCount > 1 ? 's' : ''} didn&apos;t fit on sheet
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowLabels((prev) => !prev)}
          aria-pressed={showLabels}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
            showLabels
              ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-200'
              : 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white'
          }`}
        >
          <Tag className="h-3.5 w-3.5" />
          <span>Size Labels</span>
        </button>
      </div>
    </div>
  );
}
