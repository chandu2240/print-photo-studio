import {useState} from 'react';
import {AlertTriangle, Tag} from 'lucide-react';
import type {BeautifyConfig, BorderConfig, SheetConfig} from '../types/cropper';
import type {SheetPackResult} from '../utils/sheetPacker';
import {buildBeautifyFilter, resolveClampedBorderPx} from '../utils/cropCanvas';
import {mmToPixels} from '../utils/dimensions';

interface ComboSheetWorkspaceProps {
    sheet: SheetConfig;
    packResult: SheetPackResult;
    border: BorderConfig;
    dpi: number;
    beautify: BeautifyConfig;
    photoBackgroundColor?: string;
    showOriginal: boolean;
    onToggleOriginal: () => void;
}

export function ComboSheetWorkspace({
                                        sheet,
                                        packResult,
                                        border,
                                        dpi,
                                        beautify,
                                        photoBackgroundColor,
                                        showOriginal,
                                        onToggleOriginal,
                                    }: ComboSheetWorkspaceProps) {
    const [showLabels, setShowLabels] = useState(true);
    const {sheetWidthPx, sheetHeightPx, placed, unplacedCount, usedAreaPercent} = packResult;
    const marginPx = mmToPixels(sheet.marginMm ?? 0, dpi);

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
                        const bleedPx = rect.bleedPx ?? 0;
                        const footprintWidthPx = rect.widthPx + bleedPx * 2;
                        const footprintHeightPx = rect.heightPx + bleedPx * 2;
                        const borderPx = resolveClampedBorderPx(border, dpi, rect.widthPx, rect.heightPx);
                        const previewBorderPx =
                            borderPx > 0
                                ? Math.max(1, Math.round((borderPx / sheetWidthPx) * 520))
                                : 0;

                        return (
                            <div
                                key={rect.id}
                                style={{
                                    left: `${((rect.xPx - bleedPx) / sheetWidthPx) * 100}%`,
                                    top: `${((rect.yPx - bleedPx) / sheetHeightPx) * 100}%`,
                                    width: `${(footprintWidthPx / sheetWidthPx) * 100}%`,
                                    height: `${(footprintHeightPx / sheetHeightPx) * 100}%`,
                                    backgroundColor: photoBackgroundColor ?? 'transparent',
                                }}
                                className="absolute"
                            >
                                <img
                                    src={rect.imageSrc}
                                    alt={rect.label}
                                    className="h-full w-full object-cover"
                                    style={{filter: showOriginal ? 'none' : buildBeautifyFilter(beautify)}}
                                />
                                <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute"
                                    style={{
                                        left: `${(bleedPx / footprintWidthPx) * 100}%`,
                                        top: `${(bleedPx / footprintHeightPx) * 100}%`,
                                        width: `${(rect.widthPx / footprintWidthPx) * 100}%`,
                                        height: `${(rect.heightPx / footprintHeightPx) * 100}%`,
                                        border: previewBorderPx > 0 ? `${previewBorderPx}px solid ${border.color}` : undefined,
                                        outline: sheet.showCutGuides ? '1px dashed rgba(100, 116, 139, 0.9)' : undefined,
                                    }}
                                />

                                {showLabels && (
                                    <span
                                        className="pointer-events-none absolute bottom-1 left-1 z-10 rounded bg-slate-950/75 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-100 backdrop-blur-xs">
                    {rect.label}
                  </span>
                                )}
                            </div>
                        );
                    })}
                    {marginPx > 0 && (
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute border border-dashed border-amber-400/70"
                            style={{
                                left: `${(marginPx / sheetWidthPx) * 100}%`,
                                top: `${(marginPx / sheetHeightPx) * 100}%`,
                                right: `${(marginPx / sheetWidthPx) * 100}%`,
                                bottom: `${(marginPx / sheetHeightPx) * 100}%`,
                            }}
                        />
                    )}
                </div>
            </div>

            {/* Bottom Sheet Status Bar */}
            <div
                className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-900/95 px-4 py-3 text-xs">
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
                        <span
                            className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400"/>
                            {unplacedCount} photo{unplacedCount > 1 ? 's' : ''} didn&apos;t fit on sheet
            </span>
                    )}
                </div>

                <button
                    type="button"
                    onClick={onToggleOriginal}
                    aria-label={showOriginal ? 'Show edited sheet' : 'Show original sheet'}
                    aria-pressed={showOriginal}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        showOriginal
                            ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-200'
                            : 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                >
                    <span>{showOriginal ? 'Show Edited' : 'Before / After'}</span>
                </button>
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
                    <Tag className="h-3.5 w-3.5"/>
                    <span>Size Labels</span>
                </button>
            </div>
        </div>
    );
}
