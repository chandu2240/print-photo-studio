import { AccordionSection } from './AccordionSection';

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
                                        }: PhotoBackgroundControlsProps) {
    return (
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

                    {isProcessing && <p className="text-xs text-indigo-300">Removing background...</p>}
                    {error && <p role="alert" className="text-xs text-rose-400">{error}</p>}
                </div>
            )}
        </AccordionSection>
    );
}
