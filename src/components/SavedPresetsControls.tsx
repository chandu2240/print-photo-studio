import {useEffect, useState} from 'react';
import {BookmarkPlus, Trash2} from 'lucide-react';
import type {BeautifyConfig, BorderConfig, DimensionUnit} from '../types/cropper';
import {AccordionSection} from './AccordionSection';

const STORAGE_KEY = 'print-photo-studio-presets';

export interface SavedPreset {
    id: string;
    name: string;
    width: number;
    height: number;
    unit: DimensionUnit;
    dpi: number;
    border: BorderConfig;
    beautify: BeautifyConfig;
}

interface SavedPresetsControlsProps {
    width: number;
    height: number;
    unit: DimensionUnit;
    dpi: number;
    border: BorderConfig;
    beautify: BeautifyConfig;
    onApply: (preset: SavedPreset) => void;
}

function isSavedPreset(value: unknown): value is SavedPreset {
    if (!value || typeof value !== 'object') return false;
    const preset = value as Partial<SavedPreset>;
    return typeof preset.id === 'string' &&
        typeof preset.name === 'string' &&
        Number.isFinite(preset.width) &&
        Number.isFinite(preset.height) &&
        (preset.unit === 'cm' || preset.unit === 'in' || preset.unit === 'px') &&
        Number.isInteger(preset.dpi) &&
        preset.dpi! > 0 &&
        Boolean(preset.border && Number.isFinite(preset.border.sizeMm) && typeof preset.border.color === 'string') &&
        Boolean(
            preset.beautify &&
            Number.isFinite(preset.beautify.brightness) &&
            Number.isFinite(preset.beautify.contrast) &&
            Number.isFinite(preset.beautify.saturation) &&
            Number.isFinite(preset.beautify.warmth),
        );
}

function loadPresets(): SavedPreset[] {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (!stored) return [];
        const parsed: unknown = JSON.parse(stored);
        return Array.isArray(parsed) ? parsed.filter(isSavedPreset) : [];
    } catch {
        return [];
    }
}

export function SavedPresetsControls({
                                         width,
                                         height,
                                         unit,
                                         dpi,
                                         border,
                                         beautify,
                                         onApply,
                                     }: SavedPresetsControlsProps) {
    const [presets, setPresets] = useState(loadPresets);
    const [name, setName] = useState('');
    const [storageError, setStorageError] = useState<string | null>(null);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
            setStorageError(null);
        } catch {
            setStorageError('Unable to save presets in this browser.');
        }
    }, [presets]);

    const savePreset = () => {
        const trimmedName = name.trim();
        if (!trimmedName) return;
        const preset: SavedPreset = {
            id: `preset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: trimmedName,
            width,
            height,
            unit,
            dpi,
            border: {...border},
            beautify: {...beautify},
        };
        setPresets((current) => [...current, preset]);
        setName('');
    };

    return (
        <AccordionSection title="Saved Presets" description="Save and reuse your print settings.">
            <div className="space-y-3">
                <div className="flex gap-2">
                    <input
                        type="text"
                        aria-label="Preset name"
                        placeholder="Name this preset"
                        maxLength={40}
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter') savePreset();
                        }}
                        className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                        type="button"
                        onClick={savePreset}
                        disabled={!name.trim()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        <BookmarkPlus className="h-3.5 w-3.5"/>
                        Save
                    </button>
                </div>

                {presets.length === 0 ? (
                    <p className="text-xs text-slate-500">Your saved presets will appear here.</p>
                ) : (
                    <ul className="space-y-1.5">
                        {presets.map((preset) => (
                            <li key={preset.id}
                                className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 p-2">
                                <button
                                    type="button"
                                    onClick={() => onApply(preset)}
                                    className="min-w-0 flex-1 text-left"
                                >
                                    <span
                                        className="block truncate text-xs font-medium text-slate-200">{preset.name}</span>
                                    <span className="block text-[11px] text-slate-500">
                                        {preset.width} × {preset.height} {preset.unit} · {preset.dpi} DPI
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    aria-label={`Delete preset ${preset.name}`}
                                    onClick={() => setPresets((current) => current.filter((entry) => entry.id !== preset.id))}
                                    className="rounded-md p-1.5 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400"
                                >
                                    <Trash2 className="h-3.5 w-3.5"/>
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
                {storageError && <p role="alert" className="text-xs text-rose-400">{storageError}</p>}
            </div>
        </AccordionSection>
    );
}
