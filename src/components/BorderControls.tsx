import type {BorderConfig} from '../types/cropper';
import {mmToPixels} from '../utils/dimensions';
import {AccordionSection} from './AccordionSection';

const BORDER_COLOR_SWATCHES = [
    {name: 'White', value: '#ffffff'},
    {name: 'Black', value: '#000000'},
    {name: 'Cream', value: '#f5f0e6'},
    {name: 'Slate', value: '#64748b'},
    {name: 'Navy', value: '#1e3a8a'},
    {name: 'Crimson', value: '#dc2626'},
    {name: 'Gold', value: '#d97706'},
] as const;

const BORDER_SIZE_PRESETS = [0, 1, 2, 4, 6] as const;

interface BorderControlsProps {
    border: BorderConfig;
    dpi: number;
    onChange: (next: BorderConfig) => void;
}

export function BorderControls({border, dpi, onChange}: BorderControlsProps) {
    const borderPx = mmToPixels(border.sizeMm, dpi);

    return (
        <AccordionSection
            title="Photo Border"
            description={border.sizeMm === 0 ? 'None' : `${border.sizeMm} mm (${borderPx} px)`}
        >
            <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                    <label htmlFor="border-size-slider" className="text-xs font-medium text-slate-300">
                        Border Size
                    </label>
                    <div className="flex items-center gap-1">
                        {BORDER_SIZE_PRESETS.map((mm) => (
                            <button
                                key={mm}
                                type="button"
                                onClick={() => onChange({...border, sizeMm: mm})}
                                className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium transition-colors ${
                                    Math.abs(border.sizeMm - mm) < 1e-6
                                        ? 'bg-indigo-600 text-white'
                                        : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                                }`}
                            >
                                {mm === 0 ? 'Off' : `${mm}mm`}
                            </button>
                        ))}
                    </div>
                </div>

                <input
                    id="border-size-slider"
                    type="range"
                    min={0}
                    max={12}
                    step={0.5}
                    value={border.sizeMm}
                    aria-label="Border size in millimeters"
                    onChange={(e) => onChange({...border, sizeMm: Number(e.target.value)})}
                    className="studio-slider w-full"
                />

                {/* Border Color Swatches & Custom Color Picker */}
                <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-xs font-medium text-slate-300">Border Color</span>
                    <div className="flex items-center gap-1.5">
                        {BORDER_COLOR_SWATCHES.map((swatch) => {
                            const active = border.color.toLowerCase() === swatch.value.toLowerCase();
                            return (
                                <button
                                    key={swatch.value}
                                    type="button"
                                    title={swatch.name}
                                    aria-label={`Border color ${swatch.name}`}
                                    aria-pressed={active}
                                    onClick={() => onChange({...border, color: swatch.value})}
                                    className={`h-5 w-5 rounded-full border transition-transform ${
                                        active
                                            ? 'scale-110 border-indigo-400 ring-2 ring-indigo-500/60'
                                            : 'border-slate-600 hover:scale-105'
                                    }`}
                                    style={{backgroundColor: swatch.value}}
                                />
                            );
                        })}

                        <label
                            title="Custom border color"
                            className="relative ml-0.5 flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-slate-600 bg-slate-800"
                        >
                            <input
                                type="color"
                                aria-label="Custom border color"
                                value={border.color}
                                onChange={(e) => onChange({...border, color: e.target.value})}
                                className="h-8 w-8 cursor-pointer border-0 bg-transparent p-0"
                            />
                        </label>
                    </div>
                </div>
            </div>
        </AccordionSection>
    );
}
