import Cropper, {type Area, type Point} from 'react-easy-crop';
import {Grid3X3, RotateCcw, ZoomIn, ZoomOut} from 'lucide-react';
import type {BeautifyConfig, BorderConfig, PixelArea} from '../types/cropper';
import {buildBeautifyFilter, resolveClampedBorderPx} from '../utils/cropCanvas';

interface CropWorkspaceProps {
    imageSrc: string;
    originalImageSrc: string;
    aspectRatio: number;
    targetWidthPx: number;
    targetHeightPx: number;
    dpi: number;
    border: BorderConfig;
    backgroundColor?: string;
    beautify: BeautifyConfig;
    crop: Point;
    zoom: number;
    showGrid: boolean;
    showOriginal: boolean;
    onToggleOriginal: () => void;
    onCropChange: (location: Point) => void;
    onZoomChange: (zoom: number) => void;
    onToggleGrid: () => void;
    onResetView: () => void;
    onCropComplete: (croppedAreaPixels: PixelArea) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 5;

export function CropWorkspace({
                                  imageSrc,
                                  originalImageSrc,
                                  aspectRatio,
                                  targetWidthPx,
                                  targetHeightPx,
                                  dpi,
                                  border,
                                  backgroundColor,
                                  beautify,
                                  crop,
                                  zoom,
                                  showGrid,
                                  showOriginal,
                                  onToggleOriginal,
                                  onCropChange,
                                  onZoomChange,
                                  onToggleGrid,
                                  onResetView,
                                  onCropComplete,
                              }: CropWorkspaceProps) {
    const handleComplete = (_croppedArea: Area, croppedAreaPixels: Area) => {
        onCropComplete({
            x: Math.round(croppedAreaPixels.x),
            y: Math.round(croppedAreaPixels.y),
            width: Math.max(1, Math.round(croppedAreaPixels.width)),
            height: Math.max(1, Math.round(croppedAreaPixels.height)),
        });
    };

    const adjustZoom = (delta: number) => {
        const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number((zoom + delta).toFixed(2))));
        onZoomChange(next);
    };

    // Scale border thickness proportionally to a ~320px on-screen crop box for live visual feedback
    const exportBorderPx = resolveClampedBorderPx(border, dpi, targetWidthPx, targetHeightPx);
    const previewBorderPx =
        exportBorderPx > 0
            ? Math.max(2, Math.min(36, Math.round((exportBorderPx / Math.max(1, targetWidthPx)) * 320)))
            : 0;

    const cropAreaBoxShadow =
        previewBorderPx > 0
            ? `inset 0 0 0 ${previewBorderPx}px ${border.color}, 0 0 0 9999px rgba(2, 6, 23, 0.72)`
            : '0 0 0 9999px rgba(2, 6, 23, 0.72)';

    return (
        <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
            {/* Interactive Cropper Canvas */}
            <div
                className="relative h-[50vh] min-h-[320px] w-full flex-1 bg-slate-950 sm:h-[58vh] lg:h-full lg:min-h-[520px]">
                <Cropper
                    image={showOriginal ? originalImageSrc : imageSrc}
                    crop={crop}
                    zoom={zoom}
                    aspect={aspectRatio}
                    minZoom={MIN_ZOOM}
                    maxZoom={MAX_ZOOM}
                    zoomSpeed={0.15}
                    showGrid={showGrid}
                    onCropChange={onCropChange}
                    onZoomChange={onZoomChange}
                    onCropComplete={handleComplete}
                    style={{
                        containerStyle: {
                            backgroundColor: backgroundColor ?? '#020617',
                        },
                        cropAreaStyle: {
                            border: '2px solid rgba(129, 140, 248, 0.95)',
                            boxShadow: cropAreaBoxShadow,
                        },
                        mediaStyle: {
                            filter: showOriginal ? 'none' : buildBeautifyFilter(beautify),
                        },
                    }}
                />
            </div>

            {/* Pan & Zoom Controls Bar */}
            <div
                className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-900/95 px-4 py-3">
                <div className="flex min-w-[200px] flex-1 items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => adjustZoom(-0.2)}
                        disabled={zoom <= MIN_ZOOM}
                        aria-label="Zoom out"
                        className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white disabled:opacity-40"
                    >
                        <ZoomOut className="h-4 w-4"/>
                    </button>

                    <input
                        type="range"
                        min={MIN_ZOOM}
                        max={MAX_ZOOM}
                        step={0.05}
                        value={zoom}
                        aria-label="Zoom level"
                        onChange={(e) => onZoomChange(Number(e.target.value))}
                        className="studio-slider w-full max-w-xs"
                    />

                    <button
                        type="button"
                        onClick={() => adjustZoom(0.2)}
                        disabled={zoom >= MAX_ZOOM}
                        aria-label="Zoom in"
                        className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white disabled:opacity-40"
                    >
                        <ZoomIn className="h-4 w-4"/>
                    </button>

                    <span className="w-12 text-right font-mono text-xs text-slate-300">
            {zoom.toFixed(2)}×
          </span>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={onToggleOriginal}
                        aria-label={showOriginal ? 'Show edited photo' : 'Show original photo'}
                        aria-pressed={showOriginal}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                            showOriginal
                                ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-200'
                                : 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white'
                        }`}
                    >
                        {showOriginal ? 'Show edited' : 'Before / After'}
                    </button>
                    <button
                        type="button"
                        onClick={onToggleGrid}
                        aria-pressed={showGrid}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            showGrid
                                ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-200'
                                : 'border-slate-700 bg-slate-800 text-slate-300 hover:text-white'
                        }`}
                    >
                        <Grid3X3 className="h-3.5 w-3.5"/>
                        <span>Grid</span>
                    </button>

                    <button
                        type="button"
                        onClick={onResetView}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
                    >
                        <RotateCcw className="h-3.5 w-3.5"/>
                        <span>Reset</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
