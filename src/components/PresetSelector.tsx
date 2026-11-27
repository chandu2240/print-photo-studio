import {useEffect, useState} from 'react';
import {ArrowLeftRight, Check} from 'lucide-react';
import type {DimensionUnit, PrintPreset} from '../types/cropper';
import {AccordionSection} from './AccordionSection';
import {
    DIMENSION_OPTIONS_BY_UNIT,
    DPI_QUALITY_OPTIONS,
    MAX_OUTPUT_PX,
    PRINT_PRESETS,
    findMatchingPresetId,
    toPixels,
} from '../utils/dimensions';

interface PresetSelectorProps {
    widthValue: number;
    heightValue: number;
    unit: DimensionUnit;
    dpi: number;
    onChangeDimensions: (width: number, height: number, unit: DimensionUnit) => void;
    onChangeDpi: (dpi: number) => void;
}

const CUSTOM_SENTINEL = '__custom__';

export function PresetSelector({
                                   widthValue,
                                   heightValue,
                                   unit,
                                   dpi,
                                   onChangeDimensions,
                                   onChangeDpi,
                               }: PresetSelectorProps) {
    const activePresetId = findMatchingPresetId(widthValue, heightValue, unit);
    const sizeOptions = DIMENSION_OPTIONS_BY_UNIT[unit];

    const isPresetOption = (val: number) => sizeOptions.some((opt) => Math.abs(opt - val) < 1e-6);

    const [useCustomWidth, setUseCustomWidth] = useState(!isPresetOption(widthValue));
    const [useCustomHeight, setUseCustomHeight] = useState(!isPresetOption(heightValue));
    const [customWidthInput, setCustomWidthInput] = useState(String(widthValue));
    const [customHeightInput, setCustomHeightInput] = useState(String(heightValue));
    const [sizeError, setSizeError] = useState<string | null>(null);
    const [customDpiInput, setCustomDpiInput] = useState(String(dpi));
    const [dpiError, setDpiError] = useState<string | null>(null);
    const [useCustomDpi, setUseCustomDpi] = useState(
        !DPI_QUALITY_OPTIONS.some((option) => option.dpi === dpi),
    );

    useEffect(() => {
        setCustomWidthInput(String(widthValue));
        setCustomHeightInput(String(heightValue));
        setUseCustomWidth(!DIMENSION_OPTIONS_BY_UNIT[unit].some((opt) => Math.abs(opt - widthValue) < 1e-6));
        setUseCustomHeight(!DIMENSION_OPTIONS_BY_UNIT[unit].some((opt) => Math.abs(opt - heightValue) < 1e-6));
        setSizeError(null);
    }, [widthValue, heightValue, unit]);

    useEffect(() => {
        setCustomDpiInput(String(dpi));
        setDpiError(null);
        setUseCustomDpi(!DPI_QUALITY_OPTIONS.some((option) => option.dpi === dpi));
    }, [dpi]);

    const validateAndApply = (nextW: number, nextH: number, nextUnit: DimensionUnit, nextDpi = dpi) => {
        if (!Number.isFinite(nextW) || !Number.isFinite(nextH) || nextW <= 0 || nextH <= 0) {
            setSizeError('Width and height must be positive numbers.');
            return false;
        }

        const pxW = toPixels(nextW, nextUnit, nextDpi);
        const pxH = toPixels(nextH, nextUnit, nextDpi);
        if (pxW > MAX_OUTPUT_PX || pxH > MAX_OUTPUT_PX) {
            setSizeError(`Dimensions exceed max ${MAX_OUTPUT_PX}px per side at ${nextDpi} DPI.`);
            return false;
        }

        setSizeError(null);
        onChangeDimensions(nextW, nextH, nextUnit);
        return true;
    };

    const handleSelectPreset = (preset: PrintPreset) => {
        validateAndApply(preset.width, preset.height, preset.unit);
    };

    const handleSwapOrientation = () => {
        if (Math.abs(widthValue - heightValue) < 1e-6) return;
        setSizeError(null);
        onChangeDimensions(heightValue, widthValue, unit);
    };

    const handleWidthSelect = (selected: string) => {
        if (selected === CUSTOM_SENTINEL) {
            setUseCustomWidth(true);
            return;
        }
        setUseCustomWidth(false);
        validateAndApply(Number(selected), heightValue, unit);
    };

    const handleHeightSelect = (selected: string) => {
        if (selected === CUSTOM_SENTINEL) {
            setUseCustomHeight(true);
            return;
        }
        setUseCustomHeight(false);
        validateAndApply(widthValue, Number(selected), unit);
    };

    const handleUnitSelect = (nextUnit: DimensionUnit) => {
        validateAndApply(widthValue, heightValue, nextUnit);
    };

    const handleDpiSelect = (nextDpi: number) => {
        if (!Number.isInteger(nextDpi) || nextDpi <= 0) {
            setDpiError('DPI must be a positive whole number.');
            return;
        }
        const pxW = toPixels(widthValue, unit, nextDpi);
        const pxH = toPixels(heightValue, unit, nextDpi);
        if (pxW > MAX_OUTPUT_PX || pxH > MAX_OUTPUT_PX) {
            setDpiError(`Current size exceeds max ${MAX_OUTPUT_PX}px per side at ${nextDpi} DPI.`);
            return;
        }
        setDpiError(null);
        onChangeDpi(nextDpi);
    };

    const isSquare = Math.abs(widthValue - heightValue) < 1e-6;
    const orientationLabel = isSquare
        ? 'Square (1:1)'
        : widthValue > heightValue
            ? 'Landscape'
            : 'Portrait';

    return (
        <AccordionSection
            title="Print Dimensions"
            description="Select a preset or configure a custom size."
            defaultOpen
        >
            <div className="space-y-4">
                <div className="flex justify-end">
                    <button
                        type="button"
                        onClick={handleSwapOrientation}
                        disabled={isSquare}
                        title={isSquare ? 'Square ratios have identical width and height' : 'Flip Portrait / Landscape'}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                        <ArrowLeftRight className="h-3.5 w-3.5 text-indigo-400"/>
                        <span>{orientationLabel}</span>
                    </button>
                </div>

                {/* Always-visible Width, Height, Unit, and Quality (DPI) Dropdowns */}
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/75 p-3.5">
                    <div className="grid grid-cols-[1fr_1fr_84px] gap-2">
                        {/* Width Dropdown */}
                        <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-slate-400">Width</span>
                            <select
                                aria-label="Width"
                                value={useCustomWidth ? CUSTOM_SENTINEL : String(widthValue)}
                                onChange={(e) => handleWidthSelect(e.target.value)}
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                            >
                                {sizeOptions.map((opt) => (
                                    <option key={opt} value={String(opt)}>
                                        {opt} {unit}
                                    </option>
                                ))}
                                <option value={CUSTOM_SENTINEL}>Custom...</option>
                            </select>
                        </label>

                        {/* Height Dropdown */}
                        <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-slate-400">Height</span>
                            <select
                                aria-label="Height"
                                value={useCustomHeight ? CUSTOM_SENTINEL : String(heightValue)}
                                onChange={(e) => handleHeightSelect(e.target.value)}
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                            >
                                {sizeOptions.map((opt) => (
                                    <option key={opt} value={String(opt)}>
                                        {opt} {unit}
                                    </option>
                                ))}
                                <option value={CUSTOM_SENTINEL}>Custom...</option>
                            </select>
                        </label>

                        {/* Unit Dropdown */}
                        <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-slate-400">Unit</span>
                            <select
                                aria-label="Unit"
                                value={unit}
                                onChange={(e) => handleUnitSelect(e.target.value as DimensionUnit)}
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-sm font-medium text-indigo-300 focus:border-indigo-500 focus:outline-none"
                            >
                                <option value="cm">cm</option>
                                <option value="in">in</option>
                                <option value="px">px</option>
                            </select>
                        </label>
                    </div>

                    {/* Custom numeric inputs shown if Custom... is selected in Width or Height dropdown */}
                    {(useCustomWidth || useCustomHeight) && (
                        <div className="grid grid-cols-2 gap-2">
                            {useCustomWidth && (
                                <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-slate-400">
                  Custom Width ({unit})
                </span>
                                    <input
                                        type="number"
                                        min={unit === 'px' ? 1 : 0.1}
                                        step={unit === 'px' ? 1 : 'any'}
                                        aria-label="Custom width value"
                                        value={customWidthInput}
                                        onChange={(e) => {
                                            setCustomWidthInput(e.target.value);
                                            validateAndApply(Number(e.target.value), heightValue, unit);
                                        }}
                                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                                    />
                                </label>
                            )}

                            {useCustomHeight && (
                                <label className="block">
                <span className="mb-1 block text-[11px] font-medium text-slate-400">
                  Custom Height ({unit})
                </span>
                                    <input
                                        type="number"
                                        min={unit === 'px' ? 1 : 0.1}
                                        step={unit === 'px' ? 1 : 'any'}
                                        aria-label="Custom height value"
                                        value={customHeightInput}
                                        onChange={(e) => {
                                            setCustomHeightInput(e.target.value);
                                            validateAndApply(widthValue, Number(e.target.value), unit);
                                        }}
                                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                                    />
                                </label>
                            )}
                        </div>
                    )}

                    {/* Print Quality / DPI Dropdown */}
                    <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-slate-400">
            Print Quality (Resolution)
          </span>
                        <select
                            aria-label="Print quality"
                            value={useCustomDpi ? CUSTOM_SENTINEL : dpi}
                            onChange={(e) => {
                                if (e.target.value === CUSTOM_SENTINEL) setUseCustomDpi(true);
                                else {
                                    setUseCustomDpi(false);
                                    handleDpiSelect(Number(e.target.value));
                                }
                            }}
                            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs font-medium text-slate-200 focus:border-indigo-500 focus:outline-none"
                        >
                            {DPI_QUALITY_OPTIONS.map((option) => (
                                <option key={option.dpi} value={option.dpi}>
                                    {option.label}
                                </option>
                            ))}
                            <option value={CUSTOM_SENTINEL}>Custom...</option>
                        </select>
                    </label>

                    {useCustomDpi && (
                        <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-slate-400">Custom DPI</span>
                            <input
                                type="number"
                                min="1"
                                step="1"
                                aria-label="Custom DPI"
                                value={customDpiInput}
                                onChange={(e) => {
                                    setCustomDpiInput(e.target.value);
                                    if (e.target.value.trim()) handleDpiSelect(Number(e.target.value));
                                    else setDpiError('DPI must be a positive whole number.');
                                }}
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
                            />
                        </label>
                    )}

                    {sizeError && <p className="text-xs text-rose-400">{sizeError}</p>}
                    {dpiError && <p className="text-xs text-rose-400">{dpiError}</p>}
                </div>

                {/* Quick Physical Dimension Presets */}
                <div className="space-y-1.5">
        <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
          Quick Presets
        </span>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
                        {PRINT_PRESETS.map((preset) => {
                            const isActive = activePresetId === preset.id;
                            const pxW = toPixels(preset.width, preset.unit, dpi);
                            const pxH = toPixels(preset.height, preset.unit, dpi);
                            const exceedsOutputLimit = pxW > MAX_OUTPUT_PX || pxH > MAX_OUTPUT_PX;

                            return (
                                <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() => handleSelectPreset(preset)}
                                    disabled={exceedsOutputLimit}
                                    aria-pressed={isActive}
                                    title={exceedsOutputLimit ? `Preset exceeds ${MAX_OUTPUT_PX}px per side at ${dpi} DPI` : undefined}
                                    className={`group flex items-center justify-between rounded-xl border px-3.5 py-2 text-left transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
                                        isActive
                                            ? 'border-indigo-500 bg-indigo-500/15 ring-1 ring-indigo-500/40'
                                            : 'border-slate-800 bg-slate-900/70 hover:border-slate-700 hover:bg-slate-800/70'
                                    }`}
                                >
                                    <div className="flex items-center gap-3">
                  <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                          isActive
                              ? 'border-indigo-400 bg-indigo-500 text-white'
                              : 'border-slate-700 bg-slate-800 text-transparent'
                      }`}
                  >
                    <Check className="h-3 w-3"/>
                  </span>
                                        <div>
                                            <div className="text-sm font-medium text-slate-100">{preset.label}</div>
                                            <div className="text-xs text-slate-400">
                                                {pxW} × {pxH} px @ {dpi} DPI
                                            </div>
                                        </div>
                                    </div>

                                    <span
                                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                            isActive
                                                ? 'bg-indigo-500/25 text-indigo-200'
                                                : 'bg-slate-800 text-slate-400 group-hover:text-slate-300'
                                        }`}
                                    >
                  {preset.ratioLabel}
                </span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>
        </AccordionSection>
    );
}
