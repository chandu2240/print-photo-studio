import { AlertTriangle, CheckCircle2, Download, Loader2 } from 'lucide-react';
import type { BorderConfig, ExportFormat, PixelArea, TargetDimensions } from '../types/cropper';
import { mmToPixels } from '../utils/dimensions';

interface ExportControlsProps {
  target: TargetDimensions;
  border: BorderConfig;
  croppedAreaPixels: PixelArea | null;
  canExport: boolean;
  isComboMode: boolean;
  placedCount?: number;
  format: ExportFormat;
  jpgQuality: number;
  isExporting: boolean;
  exportSuccess: boolean;
  exportError: string | null;
  onFormatChange: (format: ExportFormat) => void;
  onJpgQualityChange: (quality: number) => void;
  onExport: () => void;
}

export function ExportControls({
  target,
  border,
  croppedAreaPixels,
  canExport,
  isComboMode,
  placedCount,
  format,
  jpgQuality,
  isExporting,
  exportSuccess,
  exportError,
  onFormatChange,
  onJpgQualityChange,
  onExport,
}: ExportControlsProps) {
  const isUpscaled =
    !isComboMode &&
    croppedAreaPixels !== null &&
    (croppedAreaPixels.width < target.widthPx || croppedAreaPixels.height < target.heightPx);

  const borderPx = mmToPixels(border.sizeMm, target.dpi);

  return (
    <section aria-labelledby="export-heading" className="space-y-4 border-t border-slate-800 pt-5">
      <div>
        <h2 id="export-heading" className="text-sm font-semibold text-slate-100">
          Export Settings
        </h2>
        <p className="text-xs text-slate-400">Print-ready output via HTML5 Canvas</p>
      </div>

      {/* Format selector */}
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-1">
        {(['png', 'jpg', 'pdf'] as const).map((fmt) => (
          <button
            key={fmt}
            type="button"
            onClick={() => onFormatChange(fmt)}
            aria-pressed={format === fmt}
            className={`rounded-lg py-2 text-xs font-semibold uppercase tracking-wider transition-colors ${
              format === fmt
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {fmt}
          </button>
        ))}
      </div>

      {format === 'jpg' && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/50 px-3 py-2.5">
          <span className="text-xs font-medium text-slate-300">JPG Quality</span>
          <div className="flex flex-1 items-center justify-end gap-2.5">
            <input
              type="range"
              min={0.6}
              max={1}
              step={0.02}
              value={jpgQuality}
              aria-label="JPG quality"
              onChange={(e) => onJpgQualityChange(Number(e.target.value))}
              className="studio-slider w-28"
            />
            <span className="w-10 text-right font-mono text-xs text-slate-300">
              {Math.round(jpgQuality * 100)}%
            </span>
          </div>
        </div>
      )}

      {/* Output Summary Card */}
      <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 text-xs">
        <div className="flex items-center justify-between text-slate-300">
          <span className="text-slate-400">{isComboMode ? 'Sheet Size' : 'Physical Size'}</span>
          <span className="font-medium">{target.label}</span>
        </div>
        <div className="flex items-center justify-between text-slate-300">
          <span className="text-slate-400">Output Resolution</span>
          <span className="font-mono font-semibold text-indigo-300">
            {target.widthPx} × {target.heightPx} px
          </span>
        </div>
        <div className="flex items-center justify-between text-slate-300">
          <span className="text-slate-400">Print Density</span>
          <span>{target.dpi} DPI</span>
        </div>
        {border.sizeMm > 0 && (
          <div className="flex items-center justify-between text-slate-300">
            <span className="text-slate-400">Photo Border</span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <span
                className="inline-block h-3 w-3 rounded-full border border-slate-600"
                style={{ backgroundColor: border.color }}
              />
              {border.sizeMm} mm ({borderPx} px)
            </span>
          </div>
        )}
        {isComboMode && typeof placedCount === 'number' && (
          <div className="flex items-center justify-between border-t border-slate-800/80 pt-2 text-slate-400">
            <span>Photos on Sheet</span>
            <span className="font-mono text-slate-300">{placedCount} placed</span>
          </div>
        )}
        {!isComboMode && croppedAreaPixels && (
          <div className="flex items-center justify-between border-t border-slate-800/80 pt-2 text-slate-400">
            <span>Selected Source Crop</span>
            <span className="font-mono text-slate-300">
              {croppedAreaPixels.width} × {croppedAreaPixels.height} px
            </span>
          </div>
        )}
      </div>

      {isUpscaled && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <span>
            Your selected crop area ({croppedAreaPixels.width}×{croppedAreaPixels.height}px) is
            smaller than the {target.widthPx}×{target.heightPx}px target and will be upscaled.
          </span>
        </div>
      )}

      {exportError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300"
        >
          {exportError}
        </div>
      )}

      <button
        type="button"
        onClick={onExport}
        disabled={isExporting || !canExport}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-950/50 transition-all hover:bg-indigo-500 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isExporting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Rendering Print File...</span>
          </>
        ) : exportSuccess ? (
          <>
            <CheckCircle2 className="h-4 w-4 text-emerald-300" />
            <span>Cropped & Downloaded!</span>
          </>
        ) : (
          <>
            <Download className="h-4 w-4" />
            <span>
              {isComboMode
                ? `Export Sheet ${format.toUpperCase()}`
                : `Crop & Download ${format.toUpperCase()}`}
            </span>
          </>
        )}
      </button>
    </section>
  );
}
