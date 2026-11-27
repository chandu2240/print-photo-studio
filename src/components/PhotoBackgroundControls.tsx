import {useEffect, useState} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import { AccordionSection } from './AccordionSection';
import type {BackgroundBrushStroke} from '../types/cropper';
import {BackgroundBrushEditor} from './BackgroundBrushEditor';

interface PhotoBackgroundControlsProps {
    enabled: boolean;
    color: string;
    tolerance: number;
    edgeSoftness: number;
    isProcessing: boolean;
    error: string | null;
    onEnabledChange: (enabled: boolean) => void;
    onColorChange: (color: string) => void;
    onToleranceChange: (tolerance: number) => void;
    onEdgeSoftnessChange: (edgeSoftness: number) => void;
    brushSource?: string | null;
    brushStrokes: BackgroundBrushStroke[];
    brushMode: BackgroundBrushStroke['mode'];
    brushRadius: number;
    brushTolerance: number;
    brushEdgeSoftness: number;
    onBrushModeChange: (mode: BackgroundBrushStroke['mode']) => void;
    onBrushRadiusChange: (radius: number) => void;
    onAddBrushStroke: (stroke: BackgroundBrushStroke) => void;
    onClearBrush: () => void;
}

export function PhotoBackgroundControls({
                                            enabled,
                                            color,
                                            tolerance,
                                            edgeSoftness,
                                            isProcessing,
                                            error,
                                            onEnabledChange,
                                            onColorChange,
                                            onToleranceChange,
                                            onEdgeSoftnessChange,
                                            brushSource,
                                            brushStrokes,
                                            brushMode,
                                            brushRadius,
                                            brushTolerance,
                                            brushEdgeSoftness,
                                            onBrushModeChange,
                                            onBrushRadiusChange,
                                            onAddBrushStroke,
                                            onClearBrush,
                                        }: PhotoBackgroundControlsProps) {
    const [brushModalOpen, setBrushModalOpen] = useState(false);
    const [brushZoom, setBrushZoom] = useState(1);

    useEffect(() => {
        if (!brushModalOpen) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setBrushModalOpen(false);
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [brushModalOpen]);

    return (
        <>
            <AccordionSection
                title="Photo Background"
                description="Replaces solid backgrounds; works best with plain backdrops."
            >
            <label
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs text-slate-200">
                <span>Replace photo backgrounds</span>
                <input
                    type="checkbox"
                    aria-label="Replace photo background"
                    checked={enabled}
                    onChange={(event) => onEnabledChange(event.target.checked)}
                    className="h-4 w-4 accent-indigo-500"
                />
            </label>

            {enabled && (
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                    <label className="flex items-center justify-between gap-3 text-xs text-slate-300">
                        <span>Replacement color</span>
                        <input
                            type="color"
                            aria-label="Photo background color"
                            value={color}
                            onChange={(event) => onColorChange(event.target.value)}
                            className="h-8 w-10 cursor-pointer rounded border border-slate-600 bg-transparent p-0.5"
                        />
                    </label>

                    <label className="block text-xs text-slate-300">
            <span className="mb-1.5 flex justify-between">
              <span>Background tolerance</span>
              <span>{tolerance}</span>
            </span>
                        <span className="mb-1.5 block text-[11px] text-slate-500">
                            Raise this to include more color shades from the background.
                        </span>
                        <input
                            type="range"
                            min={0}
                            max={100}
                            value={tolerance}
                            aria-label="Background tolerance"
                            onChange={(event) => onToleranceChange(Number(event.target.value))}
                            className="studio-slider w-full"
                        />
                    </label>

                    <label className="block text-xs text-slate-300">
                      <span className="mb-1.5 flex justify-between">
                        <span>Edge softness</span>
                        <span>{edgeSoftness}</span>
                      </span>
                        <span className="mb-1.5 block text-[11px] text-slate-500">
                                      Increase this to soften rough or jagged edges.
                                  </span>
                        <input
                            type="range"
                            min={0}
                            max={100}
                            value={edgeSoftness}
                            aria-label="Background edge softness"
                            onChange={(event) => onEdgeSoftnessChange(Number(event.target.value))}
                            className="studio-slider w-full"
                        />
                    </label>

                    {brushSource && (
                        <div className="space-y-2 border-t border-slate-800 pt-3">
                            <span className="block text-xs font-medium text-slate-200">Manual brush refinement</span>
                            <button
                                type="button"
                                onClick={() => setBrushModalOpen(true)}
                                className="w-full rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-2 text-xs font-medium text-indigo-200 hover:bg-indigo-500/20"
                            >
                                Open brush editor{brushStrokes.length > 0 ? ` (${brushStrokes.length} strokes)` : ''}
                            </button>
                        </div>
                    )}

                    {isProcessing && <p className="text-xs text-indigo-300">Removing background...</p>}
                    {error && <p role="alert" className="text-xs text-rose-400">{error}</p>}
                </div>
            )}
            </AccordionSection>
            {brushModalOpen && brushSource && createPortal(
            <div
                className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:p-6"
                onMouseDown={(event) => {
                    if (event.target === event.currentTarget) setBrushModalOpen(false);
                }}
            >
                <section
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="background-brush-title"
                    className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl"
                >
                    <header className="flex items-center justify-between gap-4 border-b border-slate-800 px-4 py-3 sm:px-6">
                        <div>
                            <h2 id="background-brush-title" className="text-sm font-semibold text-slate-100">
                                Manual brush refinement
                            </h2>
                            <p className="mt-1 text-xs text-slate-400">
                                Paint over areas to {brushMode === 'remove' ? 'remove' : 'restore'}.
                            </p>
                        </div>
                        <button
                            type="button"
                            autoFocus
                            aria-label="Close brush editor"
                            onClick={() => setBrushModalOpen(false)}
                            className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
                        >
                            <X aria-hidden="true" className="h-4 w-4" />
                        </button>
                    </header>
                    <div className="space-y-4 overflow-y-auto p-4 sm:p-6">
                        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_1.5fr]">
                            <div className="grid grid-cols-2 gap-2">
                                {(['remove', 'restore'] as const).map((mode) => (
                                    <button
                                        key={mode}
                                        type="button"
                                        onClick={() => onBrushModeChange(mode)}
                                        aria-pressed={brushMode === mode}
                                        className={`rounded-lg border px-3 py-2 text-xs font-medium capitalize ${
                                            brushMode === mode
                                                ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-200'
                                                : 'border-slate-700 bg-slate-950 text-slate-300'
                                        }`}
                                    >
                                        {mode} background
                                    </button>
                                ))}
                            </div>
                            <label className="block text-xs text-slate-300">
                                <span className="mb-1.5 flex justify-between">
                                    <span>Brush size</span>
                                    <span>{Math.round(brushRadius * 100)}%</span>
                                </span>
                                <input
                                    type="range"
                                    min={0.005}
                                    max={0.1}
                                    step={0.005}
                                    value={brushRadius}
                                    aria-label="Background brush size"
                                    onChange={(event) => onBrushRadiusChange(Number(event.target.value))}
                                    className="studio-slider w-full"
                                />
                            </label>
                            <label className="block text-xs text-slate-300">
                                <span className="mb-1.5 flex justify-between">
                                    <span>Photo zoom</span>
                                    <span>{Math.round(brushZoom * 100)}%</span>
                                </span>
                                <input
                                    type="range"
                                    min={0.5}
                                    max={3}
                                    step={0.1}
                                    value={brushZoom}
                                    aria-label="Background brush photo zoom"
                                    onChange={(event) => setBrushZoom(Number(event.target.value))}
                                    className="studio-slider w-full"
                                />
                            </label>
                        </div>
                        <BackgroundBrushEditor
                            imageSrc={brushSource}
                            strokes={brushStrokes}
                            mode={brushMode}
                            radius={brushRadius}
                            zoom={brushZoom}
                            tolerance={brushTolerance}
                            edgeSoftness={brushEdgeSoftness}
                            onAddStroke={onAddBrushStroke}
                            onClear={onClearBrush}
                        />
                    </div>
                    <footer className="flex items-center justify-between gap-3 border-t border-slate-800 px-4 py-3 sm:px-6">
                        <button
                            type="button"
                            onClick={onClearBrush}
                            disabled={brushStrokes.length === 0}
                            className="text-xs text-rose-300 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            Clear brush strokes
                        </button>
                        <button
                            type="button"
                            onClick={() => setBrushModalOpen(false)}
                            className="rounded-lg bg-indigo-500 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-400"
                        >
                            Done
                        </button>
                    </footer>
                </section>
            </div>,
            document.body,
            )}
        </>
    );
}
