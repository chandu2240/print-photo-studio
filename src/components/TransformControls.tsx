import {FlipHorizontal, FlipVertical, RotateCcw, RotateCw} from 'lucide-react';
import {AccordionSection} from './AccordionSection';

interface TransformControlsProps {
    rotation: number;
    flipHorizontal: boolean;
    flipVertical: boolean;
    onRotate: (degrees: number) => void;
    onFlipHorizontal: () => void;
    onFlipVertical: () => void;
}

export function TransformControls({
                                      rotation,
                                      flipHorizontal,
                                      flipVertical,
                                      onRotate,
                                      onFlipHorizontal,
                                      onFlipVertical,
                                  }: TransformControlsProps) {
    return (
        <AccordionSection
            title="Rotate & Flip"
            description={`${rotation}°${flipHorizontal ? ' · Horizontal flip' : ''}${flipVertical ? ' · Vertical flip' : ''}`}
        >
            <div className="grid grid-cols-2 gap-2">
                <button
                    type="button"
                    onClick={() => onRotate(-90)}
                    aria-label="Rotate left"
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-200 hover:bg-slate-700"
                >
                    <RotateCcw className="h-4 w-4"/>
                    Rotate left
                </button>
                <button
                    type="button"
                    onClick={() => onRotate(90)}
                    aria-label="Rotate right"
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-200 hover:bg-slate-700"
                >
                    <RotateCw className="h-4 w-4"/>
                    Rotate right
                </button>
                <button
                    type="button"
                    onClick={onFlipHorizontal}
                    aria-label="Flip horizontal"
                    aria-pressed={flipHorizontal}
                    className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                        flipHorizontal
                            ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-200'
                            : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                >
                    <FlipHorizontal className="h-4 w-4"/>
                    Flip horizontal
                </button>
                <button
                    type="button"
                    onClick={onFlipVertical}
                    aria-label="Flip vertical"
                    aria-pressed={flipVertical}
                    className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                        flipVertical
                            ? 'border-indigo-500/60 bg-indigo-500/15 text-indigo-200'
                            : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                >
                    <FlipVertical className="h-4 w-4"/>
                    Flip vertical
                </button>
            </div>
        </AccordionSection>
    );
}
