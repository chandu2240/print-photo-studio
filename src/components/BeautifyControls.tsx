import type {BeautifyConfig} from '../types/cropper';
import {AccordionSection} from './AccordionSection';

interface BeautifyControlsProps {
    value: BeautifyConfig;
    onChange: (value: BeautifyConfig) => void;
}

const DEFAULT_BEAUTIFY: BeautifyConfig = {
    brightness: 100,
    contrast: 100,
    saturation: 100,
    warmth: 0,
};

const ADJUSTMENTS: {
    key: keyof BeautifyConfig;
    label: string;
    min: number;
    max: number;
    step: number;
}[] = [
    {key: 'brightness', label: 'Brightness', min: 50, max: 150, step: 1},
    {key: 'contrast', label: 'Contrast', min: 50, max: 150, step: 1},
    {key: 'saturation', label: 'Saturation', min: 0, max: 200, step: 1},
    {key: 'warmth', label: 'Warmth', min: 0, max: 100, step: 1},
];

export function BeautifyControls({value, onChange}: BeautifyControlsProps) {
    const isDefault = Object.entries(DEFAULT_BEAUTIFY).every(
        ([key, neutral]) => value[key as keyof BeautifyConfig] === neutral,
    );

    return (
        <AccordionSection title="Beautify Photo" description="Adjust the overall photo appearance.">
            <div className="space-y-3">
                <div className="flex justify-end">
                    <button
                        type="button"
                        disabled={isDefault}
                        onClick={() => onChange(DEFAULT_BEAUTIFY)}
                        className="rounded-md border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        Reset
                    </button>
                </div>

                {ADJUSTMENTS.map(({key, label, min, max, step}) => (
                    <label key={key} className="block text-xs text-slate-300">
            <span className="mb-1.5 flex justify-between">
              <span>{label}</span>
              <span>{key === 'warmth' ? value[key] : `${value[key]}%`}</span>
            </span>
                        <input
                            type="range"
                            min={min}
                            max={max}
                            step={step}
                            value={value[key]}
                            aria-label={label}
                            onChange={(event) =>
                                onChange({...value, [key]: Number(event.target.value)})
                            }
                            className="studio-slider w-full"
                        />
                    </label>
                ))}
            </div>
        </AccordionSection>
    );
}
