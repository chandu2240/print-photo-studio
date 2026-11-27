import {useEffect, useRef, useState, type ChangeEvent} from 'react';
import {ImagePlus, Plus, Scissors, Sparkles, Trash2, Upload} from 'lucide-react';
import type {ComboSlotGroup, DimensionUnit, SheetConfig} from '../types/cropper';
import {
    DIMENSION_OPTIONS_BY_UNIT,
    DPI_QUALITY_OPTIONS,
    MAX_OUTPUT_PX,
    SHEET_PRESETS,
    toPixels,
} from '../utils/dimensions';
import {validateImageFile} from './DropzoneUploader';
import {AccordionSection} from './AccordionSection';

interface ComboSheetControlsProps {
    sheet: SheetConfig;
    groups: ComboSlotGroup[];
    dpi: number;
    onSheetChange: (next: SheetConfig) => void;
    onDpiChange: (dpi: number) => void;
    onApplyTemplate: (templateId: string) => void;
    onAddGroup: () => void;
    onUpdateGroup: (groupId: string, patch: Partial<ComboSlotGroup>) => void;
    onRemoveGroup: (groupId: string) => void;
    onFillRemainingWithGroup: (groupId: string) => void;
    onBatchUpload: (files: File[]) => void;
    validationError?: string | null;
}

const COMBO_TEMPLATES = [
    {
        id: '4x5-2x2-fill-1x1',
        label: '4×5 in: Two 2×2 in + Fill 1×1 in',
    },
    {
        id: '4x6-2x2-fill-1x1',
        label: '4×6 in: Two 2×2 in + Fill 1×1 in',
    },
    {
        id: '4x6-six-2x2',
        label: '4×6 in: Six 2×2 in Grid',
    },
] as const;

const SHEET_BACKGROUNDS = [
    {label: 'White', value: '#ffffff'},
    {label: 'Light Gray', value: '#e2e8f0'},
    {label: 'Black', value: '#000000'},
] as const;

export function ComboSheetControls({
                                       sheet,
                                       groups,
                                       dpi,
                                       onSheetChange,
                                       onDpiChange,
                                       onApplyTemplate,
                                       onAddGroup,
                                       onUpdateGroup,
                                       onRemoveGroup,
                                       onFillRemainingWithGroup,
                                       onBatchUpload,
                                       validationError,
                                   }: ComboSheetControlsProps) {
    const sheetOptions = DIMENSION_OPTIONS_BY_UNIT[sheet.unit];
    const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
    const batchInputRef = useRef<HTMLInputElement>(null);
    const [customDpiInput, setCustomDpiInput] = useState(String(dpi));
    const [dpiError, setDpiError] = useState<string | null>(null);
    const [useCustomDpi, setUseCustomDpi] = useState(
        !DPI_QUALITY_OPTIONS.some((opt) => opt.dpi === dpi),
    );

    useEffect(() => {
        setCustomDpiInput(String(dpi));
        setDpiError(null);
        setUseCustomDpi(!DPI_QUALITY_OPTIONS.some((opt) => opt.dpi === dpi));
    }, [dpi]);

    const handleDpiChange = (nextDpi: number) => {
        if (!Number.isInteger(nextDpi) || nextDpi <= 0) {
            setDpiError('DPI must be a positive whole number.');
            return;
        }

        const dimensions: [number, DimensionUnit][] = [
            [sheet.width, sheet.unit],
            [sheet.height, sheet.unit],
            ...groups.flatMap((group): [number, DimensionUnit][] => [
                [group.width, group.unit],
                [group.height, group.unit],
            ]),
        ];
        if (dimensions.some(([value, unit]) => toPixels(value, unit, nextDpi) > MAX_OUTPUT_PX)) {
            setDpiError(`Dimensions cannot exceed ${MAX_OUTPUT_PX}px per side at ${nextDpi} DPI.`);
            return;
        }

        setDpiError(null);
        onDpiChange(nextDpi);
    };

    const handleGroupPhotoUpload = (groupId: string, event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file || validateImageFile(file)) return;
        const url = URL.createObjectURL(file);
        onUpdateGroup(groupId, {imageSrc: url, fileName: file.name});
    };

    return (
        <AccordionSection
            title="Print Sheet Combination"
            description="Pack multiple photo sizes onto one sheet."
            defaultOpen
        >
            <div className="space-y-4">
                {/* Quick Combo Templates */}
                <div className="space-y-1.5">
        <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
          Quick Combo Templates
        </span>
                    <div className="flex flex-col gap-1.5">
                        {COMBO_TEMPLATES.map((tpl) => (
                            <button
                                key={tpl.id}
                                type="button"
                                onClick={() => onApplyTemplate(tpl.id)}
                                className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-left text-xs font-medium text-slate-200 transition-colors hover:border-indigo-500/60 hover:bg-indigo-500/10"
                            >
                                <Sparkles className="h-3.5 w-3.5 shrink-0 text-indigo-400"/>
                                <span>{tpl.label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                {/* Sheet Size & Settings */}
                <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/75 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-200">Sheet Size</span>
                        <select
                            aria-label="Sheet preset"
                            value={
                                SHEET_PRESETS.find(
                                    (p) =>
                                        p.unit === sheet.unit &&
                                        Math.abs(p.width - sheet.width) < 1e-6 &&
                                        Math.abs(p.height - sheet.height) < 1e-6,
                                )?.id ?? ''
                            }
                            onChange={(e) => {
                                const found = SHEET_PRESETS.find((p) => p.id === e.target.value);
                                if (found) {
                                    onSheetChange({
                                        ...sheet,
                                        width: found.width,
                                        height: found.height,
                                        unit: found.unit,
                                    });
                                }
                            }}
                            className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                        >
                            <option value="">Custom Sheet</option>
                            {SHEET_PRESETS.map((p) => (
                                <option key={p.id} value={p.id}>
                                    {p.label}
                                </option>
                            ))}
                        </select>
                    </div>
                    {validationError && (
                        <p role="alert" className="text-xs text-rose-400">
                            {validationError}
                        </p>
                    )}

                    <div className="grid grid-cols-[1fr_1fr_76px] gap-2">
                        <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-slate-400">Sheet W</span>
                            <select
                                aria-label="Sheet width"
                                value={sheetOptions.includes(sheet.width) ? String(sheet.width) : ''}
                                onChange={(e) => {
                                    if (e.target.value) onSheetChange({...sheet, width: Number(e.target.value)});
                                }}
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                            >
                                {!sheetOptions.includes(sheet.width) && (
                                    <option value="">
                                        {sheet.width} {sheet.unit}
                                    </option>
                                )}
                                {sheetOptions.map((opt) => (
                                    <option key={opt} value={String(opt)}>
                                        {opt} {sheet.unit}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-slate-400">Sheet H</span>
                            <select
                                aria-label="Sheet height"
                                value={sheetOptions.includes(sheet.height) ? String(sheet.height) : ''}
                                onChange={(e) => {
                                    if (e.target.value) onSheetChange({...sheet, height: Number(e.target.value)});
                                }}
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                            >
                                {!sheetOptions.includes(sheet.height) && (
                                    <option value="">
                                        {sheet.height} {sheet.unit}
                                    </option>
                                )}
                                {sheetOptions.map((opt) => (
                                    <option key={opt} value={String(opt)}>
                                        {opt} {sheet.unit}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-slate-400">Unit</span>
                            <select
                                aria-label="Sheet unit"
                                value={sheet.unit}
                                onChange={(e) =>
                                    onSheetChange({...sheet, unit: e.target.value as DimensionUnit})
                                }
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs font-medium text-indigo-300 focus:border-indigo-500 focus:outline-none"
                            >
                                <option value="in">in</option>
                                <option value="cm">cm</option>
                                <option value="px">px</option>
                            </select>
                        </label>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-slate-400">Photo Gap</span>
                            <select
                                aria-label="Photo gap"
                                value={String(sheet.gapMm)}
                                onChange={(e) => onSheetChange({...sheet, gapMm: Number(e.target.value)})}
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                            >
                                <option value="0">0 mm (Edge-to-edge)</option>
                                <option value="1.5">1.5 mm</option>
                                <option value="3">3 mm</option>
                                <option value="5">5 mm</option>
                            </select>
                        </label>

                        <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-slate-400">Sheet Margin</span>
                            <select
                                aria-label="Sheet margin"
                                value={String(sheet.marginMm ?? 0)}
                                onChange={(e) => onSheetChange({...sheet, marginMm: Number(e.target.value)})}
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                            >
                                <option value="0">0 mm</option>
                                <option value="2">2 mm</option>
                                <option value="3">3 mm</option>
                                <option value="5">5 mm</option>
                                <option value="10">10 mm</option>
                            </select>
                        </label>

                        <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-slate-400">Photo Bleed</span>
                            <select
                                aria-label="Photo bleed"
                                value={String(sheet.bleedMm ?? 0)}
                                onChange={(e) => onSheetChange({...sheet, bleedMm: Number(e.target.value)})}
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                            >
                                <option value="0">0 mm</option>
                                <option value="1">1 mm</option>
                                <option value="2">2 mm</option>
                                <option value="3">3 mm</option>
                            </select>
                        </label>

                        <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-slate-400">Print Quality</span>
                            <select
                                aria-label="Sheet print quality"
                                value={useCustomDpi ? '__custom__' : dpi}
                                onChange={(e) => {
                                    if (e.target.value === '__custom__') setUseCustomDpi(true);
                                    else {
                                        setUseCustomDpi(false);
                                        handleDpiChange(Number(e.target.value));
                                    }
                                }}
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                            >
                                {DPI_QUALITY_OPTIONS.map((opt) => (
                                    <option key={opt.dpi} value={opt.dpi}>
                                        {opt.dpi} DPI
                                    </option>
                                ))}
                                <option value="__custom__">Custom...</option>
                            </select>
                        </label>
                    </div>

                    {useCustomDpi && (
                        <label className="block">
                            <span className="mb-1 block text-[11px] font-medium text-slate-400">Custom DPI</span>
                            <input
                                type="number"
                                min="1"
                                step="1"
                                aria-label="Custom sheet DPI"
                                value={customDpiInput}
                                onChange={(e) => {
                                    setCustomDpiInput(e.target.value);
                                    if (e.target.value.trim()) handleDpiChange(Number(e.target.value));
                                    else setDpiError('DPI must be a positive whole number.');
                                }}
                                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                            />
                        </label>
                    )}
                    {dpiError && <p className="text-xs text-rose-400">{dpiError}</p>}

                    <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-medium text-slate-400">Sheet Bg:</span>
                            {SHEET_BACKGROUNDS.map((bg) => (
                                <button
                                    key={bg.value}
                                    type="button"
                                    title={bg.label}
                                    aria-label={`Sheet background ${bg.label}`}
                                    onClick={() => onSheetChange({...sheet, backgroundColor: bg.value})}
                                    className={`h-4 w-4 rounded-full border ${
                                        sheet.backgroundColor.toLowerCase() === bg.value
                                            ? 'border-indigo-400 ring-2 ring-indigo-500/50'
                                            : 'border-slate-600'
                                    }`}
                                    style={{backgroundColor: bg.value}}
                                />
                            ))}
                            <input
                                type="color"
                                aria-label="Custom sheet background color"
                                value={sheet.backgroundColor}
                                onChange={(e) => onSheetChange({...sheet, backgroundColor: e.target.value})}
                                className="h-5 w-6 cursor-pointer rounded border border-slate-600 bg-transparent p-0.5"
                            />
                        </div>

                        <button
                            type="button"
                            onClick={() => onSheetChange({...sheet, showCutGuides: !sheet.showCutGuides})}
                            aria-pressed={sheet.showCutGuides}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                                sheet.showCutGuides
                                    ? 'border-indigo-500/50 bg-indigo-500/15 text-indigo-200'
                                    : 'border-slate-700 bg-slate-950 text-slate-400'
                            }`}
                        >
                            <Scissors className="h-3 w-3"/>
                            <span>Cut Guides</span>
                        </button>
                    </div>
                </div>

                {/* Photo Combination Rows */}
                <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Photo Slots ({groups.reduce((sum, g) => sum + g.quantity, 0)} total)
          </span>
                        <div className="flex gap-1.5">
                            <input
                                ref={batchInputRef}
                                type="file"
                                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                                multiple
                                aria-label="Upload photos in batch"
                                className="hidden"
                                onChange={(event) => {
                                    onBatchUpload(Array.from(event.target.files ?? []));
                                    event.target.value = '';
                                }}
                            />
                            <button
                                type="button"
                                onClick={() => batchInputRef.current?.click()}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-slate-700"
                            >
                                <Upload className="h-3.5 w-3.5"/>
                                <span>Batch Upload</span>
                            </button>
                            <button
                                type="button"
                                onClick={onAddGroup}
                                className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-200 hover:bg-indigo-500/25"
                            >
                                <Plus className="h-3.5 w-3.5"/>
                                <span>Add Size</span>
                            </button>
                        </div>
                    </div>

                    <div className="space-y-2">
                        {groups.map((group, idx) => {
                            const opts = DIMENSION_OPTIONS_BY_UNIT[group.unit];
                            return (
                                <div
                                    key={group.id}
                                    className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3"
                                >
                                    <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-200">
                    Size #{idx + 1}
                      {group.fileName && (
                          <span className="ml-1.5 font-normal text-indigo-300">
                        ({group.fileName})
                      </span>
                      )}
                  </span>

                                        <div className="flex items-center gap-1.5">
                                            <input
                                                ref={(el) => {
                                                    fileInputRefs.current[group.id] = el;
                                                }}
                                                type="file"
                                                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                                                onChange={(e) => handleGroupPhotoUpload(group.id, e)}
                                                className="hidden"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => fileInputRefs.current[group.id]?.click()}
                                                title="Use a different photo for this size"
                                                className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 hover:text-white"
                                            >
                                                <ImagePlus className="h-3 w-3 text-indigo-400"/>
                                                <span>{group.imageSrc ? 'Swap' : 'Photo'}</span>
                                            </button>

                                            {groups.length > 1 && (
                                                <button
                                                    type="button"
                                                    aria-label={`Remove size ${idx + 1}`}
                                                    onClick={() => onRemoveGroup(group.id)}
                                                    className="rounded-md p-1 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5"/>
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-[1fr_1fr_64px_64px] gap-1.5">
                                        <select
                                            aria-label={`Slot ${idx + 1} width`}
                                            value={opts.includes(group.width) ? String(group.width) : ''}
                                            onChange={(e) => {
                                                if (e.target.value)
                                                    onUpdateGroup(group.id, {width: Number(e.target.value)});
                                            }}
                                            className="rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                                        >
                                            {!opts.includes(group.width) && <option value="">{group.width}</option>}
                                            {opts.map((v) => (
                                                <option key={v} value={String(v)}>
                                                    {v}
                                                </option>
                                            ))}
                                        </select>

                                        <select
                                            aria-label={`Slot ${idx + 1} height`}
                                            value={opts.includes(group.height) ? String(group.height) : ''}
                                            onChange={(e) => {
                                                if (e.target.value)
                                                    onUpdateGroup(group.id, {height: Number(e.target.value)});
                                            }}
                                            className="rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                                        >
                                            {!opts.includes(group.height) && <option value="">{group.height}</option>}
                                            {opts.map((v) => (
                                                <option key={v} value={String(v)}>
                                                    {v}
                                                </option>
                                            ))}
                                        </select>

                                        <select
                                            aria-label={`Slot ${idx + 1} unit`}
                                            value={group.unit}
                                            onChange={(e) =>
                                                onUpdateGroup(group.id, {unit: e.target.value as DimensionUnit})
                                            }
                                            className="rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-1.5 text-xs font-medium text-indigo-300 focus:border-indigo-500 focus:outline-none"
                                        >
                                            <option value="in">in</option>
                                            <option value="cm">cm</option>
                                            <option value="px">px</option>
                                        </select>

                                        <input
                                            type="number"
                                            min={0}
                                            max={100}
                                            aria-label={`Slot ${idx + 1} quantity`}
                                            value={group.quantity}
                                            onChange={(e) =>
                                                onUpdateGroup(group.id, {
                                                    quantity: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                                                })
                                            }
                                            className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-center text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                                        />
                                    </div>

                                    <div className="flex justify-end">
                                        <button
                                            type="button"
                                            onClick={() => onFillRemainingWithGroup(group.id)}
                                            className="text-[11px] font-medium text-indigo-400 hover:text-indigo-300"
                                        >
                                            Fill remaining space with {group.width}×{group.height} {group.unit}
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </AccordionSection>
    );
}
