import {useEffect, useMemo, useRef, useState, type ChangeEvent} from 'react';
import type {Point} from 'react-easy-crop';
import {Crop, ImageUp, LayoutGrid, Trash2} from 'lucide-react';
import {DropzoneUploader, validateImageFile} from './components/DropzoneUploader';
import {PresetSelector} from './components/PresetSelector';
import {CropWorkspace} from './components/CropWorkspace';
import {ExportControls} from './components/ExportControls';
import {BorderControls} from './components/BorderControls';
import {PhotoBackgroundControls} from './components/PhotoBackgroundControls';
import {BeautifyControls} from './components/BeautifyControls';
import {ComboSheetControls} from './components/ComboSheetControls';
import {ComboSheetWorkspace} from './components/ComboSheetWorkspace';
import type {
    AppMode,
    BeautifyConfig,
    BorderConfig,
    ComboSlotGroup,
    DimensionUnit,
    ExportFormat,
    PixelArea,
    SheetConfig,
} from './types/cropper';
import {
    DEFAULT_DPI,
    isValidOutputDimension,
    MAX_OUTPUT_PX,
    buildExportFileName,
    calculateTargetDimensions,
} from './utils/dimensions';
import {
    exportComboSheetImage,
    exportCroppedImage,
    triggerBlobDownload,
} from './utils/cropCanvas';
import {calculateMaxAdditionalForGroup, packComboSheet} from './utils/sheetPacker';
import {createBackgroundRemovedImage} from './utils/imageBackground';

const INITIAL_SHEET: SheetConfig = {
    width: 4,
    height: 5,
    unit: 'in',
    backgroundColor: '#ffffff',
    gapMm: 0,
    showCutGuides: true,
};

const INITIAL_COMBO_GROUPS: ComboSlotGroup[] = [
    {id: 'slot-1', width: 2, height: 2, unit: 'in', quantity: 2},
    {id: 'slot-2', width: 1, height: 1, unit: 'in', quantity: 12},
];

export function App() {
    const [mode, setMode] = useState<AppMode>('single');
    const [imageSrc, setImageSrc] = useState<string | null>(null);
    const [sourceFileName, setSourceFileName] = useState<string | null>(null);
    const [uploadNotice, setUploadNotice] = useState<string | null>(null);
    const [replacePhotoBackground, setReplacePhotoBackground] = useState(false);
    const [photoBackgroundColor, setPhotoBackgroundColor] = useState('#ffffff');
    const [backgroundTolerance, setBackgroundTolerance] = useState(35);
    const [backgroundEdgeSoftness, setBackgroundEdgeSoftness] = useState(35);
    const [backgroundRemovedSrc, setBackgroundRemovedSrc] = useState<string | null>(null);
    const [comboBackgroundSources, setComboBackgroundSources] = useState<Record<string, string>>({});
    const [isRemovingBackground, setIsRemovingBackground] = useState(false);
    const [isProcessingComboBackgrounds, setIsProcessingComboBackgrounds] = useState(false);
    const [backgroundError, setBackgroundError] = useState<string | null>(null);
    const [beautify, setBeautify] = useState<BeautifyConfig>({
        brightness: 100,
        contrast: 100,
        saturation: 100,
        warmth: 0,
    });

    // Single photo mode dimensions (default 2 cm × 2 cm @ 300 DPI)
    const [widthValue, setWidthValue] = useState<number>(2);
    const [heightValue, setHeightValue] = useState<number>(2);
    const [unit, setUnit] = useState<DimensionUnit>('cm');
    const [dpi, setDpi] = useState<number>(DEFAULT_DPI);

    // Shared border config
    const [border, setBorder] = useState<BorderConfig>({
        sizeMm: 0,
        color: '#ffffff',
    });

    // Single cropper state
    const [crop, setCrop] = useState<Point>({x: 0, y: 0});
    const [zoom, setZoom] = useState<number>(1);
    const [showGrid, setShowGrid] = useState<boolean>(true);
    const [croppedAreaPixels, setCroppedAreaPixels] = useState<PixelArea | null>(null);

    // Combo sheet state
    const [sheet, setSheet] = useState<SheetConfig>(INITIAL_SHEET);
    const [comboGroups, setComboGroups] = useState<ComboSlotGroup[]>(INITIAL_COMBO_GROUPS);
    const [comboValidationError, setComboValidationError] = useState<string | null>(null);

    // Export state
    const [format, setFormat] = useState<ExportFormat>('png');
    const [jpgQuality, setJpgQuality] = useState<number>(0.95);
    const [isExporting, setIsExporting] = useState<boolean>(false);
    const [exportSuccess, setExportSuccess] = useState<boolean>(false);
    const [exportError, setExportError] = useState<string | null>(null);

    const replaceInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        return () => {
            if (imageSrc) {
                URL.revokeObjectURL(imageSrc);
            }
        };
    }, [imageSrc]);

    useEffect(() => {
        setBackgroundRemovedSrc(null);
        setBackgroundError(null);
        if (mode !== 'single' || !imageSrc || !replacePhotoBackground) {
            setIsRemovingBackground(false);
            return;
        }

        let cancelled = false;
        let generatedUrl: string | null = null;
        setIsRemovingBackground(true);
        createBackgroundRemovedImage(imageSrc, backgroundTolerance, backgroundEdgeSoftness)
            .then((url) => {
                generatedUrl = url;
                if (cancelled) URL.revokeObjectURL(url);
                else setBackgroundRemovedSrc(url);
            })
            .catch((err: unknown) => {
                if (!cancelled) {
                    setBackgroundError(
                        err instanceof Error ? err.message : 'Unable to replace the photo background.',
                    );
                }
            })
            .finally(() => {
                if (!cancelled) setIsRemovingBackground(false);
            });

        return () => {
            cancelled = true;
            if (generatedUrl) URL.revokeObjectURL(generatedUrl);
        };
    }, [imageSrc, mode, replacePhotoBackground, backgroundTolerance, backgroundEdgeSoftness]);

    useEffect(() => {
        if (mode !== 'combo' || !replacePhotoBackground) {
            setComboBackgroundSources({});
            setIsProcessingComboBackgrounds(false);
            return;
        }

        const sources = Array.from(
            new Set([imageSrc, ...comboGroups.map((group) => group.imageSrc)].filter(
                (source): source is string => Boolean(source),
            )),
        );
        if (sources.length === 0) return;

        let cancelled = false;
        const generatedUrls: string[] = [];
        setComboBackgroundSources({});
        setBackgroundError(null);
        setIsProcessingComboBackgrounds(true);

        Promise.all(
            sources.map(async (source) => {
                const processed = await createBackgroundRemovedImage(
                    source,
                    backgroundTolerance,
                    backgroundEdgeSoftness,
                );
                generatedUrls.push(processed);
                return [source, processed] as const;
            }),
        )
            .then((entries) => {
                if (!cancelled) setComboBackgroundSources(Object.fromEntries(entries));
            })
            .catch((err: unknown) => {
                if (!cancelled) {
                    setBackgroundError(
                        err instanceof Error ? err.message : 'Unable to replace the photo backgrounds.',
                    );
                }
            })
            .finally(() => {
                if (!cancelled) setIsProcessingComboBackgrounds(false);
            });

        return () => {
            cancelled = true;
            generatedUrls.forEach((url) => URL.revokeObjectURL(url));
        };
    }, [mode, replacePhotoBackground, imageSrc, comboGroups, backgroundTolerance, backgroundEdgeSoftness]);

    const singleTarget = useMemo(
        () => calculateTargetDimensions(widthValue, heightValue, unit, dpi),
        [widthValue, heightValue, unit, dpi],
    );

    const sheetTarget = useMemo(
        () => calculateTargetDimensions(sheet.width, sheet.height, sheet.unit, dpi),
        [sheet.width, sheet.height, sheet.unit, dpi],
    );

    const packResult = useMemo(() => {
        if (!imageSrc) return null;
        return packComboSheet(sheet, comboGroups, dpi, imageSrc);
    }, [sheet, comboGroups, dpi, imageSrc]);

    const comboPackResult = useMemo(() => {
        if (!packResult || !replacePhotoBackground) return packResult;
        return {
            ...packResult,
            placed: packResult.placed.map((rect) => ({
                ...rect,
                imageSrc: comboBackgroundSources[rect.imageSrc] ?? rect.imageSrc,
            })),
        };
    }, [packResult, replacePhotoBackground, comboBackgroundSources]);

    const loadSelectedFile = (file: File) => {
        const validationError = validateImageFile(file);
        if (validationError) {
            setUploadNotice(validationError);
            return;
        }

        setUploadNotice(null);
        setExportError(null);
        setExportSuccess(false);
        setCrop({x: 0, y: 0});
        setZoom(1);
        setCroppedAreaPixels(null);

        const nextUrl = URL.createObjectURL(file);
        setSourceFileName(file.name);
        setImageSrc(nextUrl);
    };

    const handleReplaceInput = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) loadSelectedFile(file);
        event.target.value = '';
    };

    const handleClearImage = () => {
        for (const group of comboGroups) {
            if (group.imageSrc) URL.revokeObjectURL(group.imageSrc);
        }
        setComboGroups(INITIAL_COMBO_GROUPS);
        setImageSrc(null);
        setSourceFileName(null);
        setCroppedAreaPixels(null);
        setCrop({x: 0, y: 0});
        setZoom(1);
        setExportError(null);
        setExportSuccess(false);
        setUploadNotice(null);
    };

    const handleChangeDimensions = (nextW: number, nextH: number, nextUnit: DimensionUnit) => {
        if (
            !isValidOutputDimension(nextW, nextUnit, dpi) ||
            !isValidOutputDimension(nextH, nextUnit, dpi)
        ) {
            return;
        }
        setWidthValue(nextW);
        setHeightValue(nextH);
        setUnit(nextUnit);
        setExportSuccess(false);
    };

    const handleResetView = () => {
        setCrop({x: 0, y: 0});
        setZoom(1);
    };

    const handleApplyComboTemplate = (templateId: string) => {
        setExportSuccess(false);
        const templateDimensions: [number, DimensionUnit][] =
            templateId === '4x5-2x2-fill-1x1'
                ? [[4, 'in'], [5, 'in'], [2, 'in'], [1, 'in']]
                : templateId === '4x6-2x2-fill-1x1' || templateId === '4x6-six-2x2'
                    ? [[4, 'in'], [6, 'in'], [2, 'in']]
                    : [];
        if (templateDimensions.some(([value, templateUnit]) =>
            !isValidOutputDimension(value, templateUnit, dpi),
        )) {
            setComboValidationError(`Template dimensions cannot exceed ${MAX_OUTPUT_PX}px per side at ${dpi} DPI.`);
            return;
        }
        setComboValidationError(null);
        if (templateId === '4x5-2x2-fill-1x1') {
            const nextSheet: SheetConfig = {...sheet, width: 4, height: 5, unit: 'in', gapMm: 0};
            const baseGroups: ComboSlotGroup[] = [
                {id: `slot-${Date.now()}-1`, width: 2, height: 2, unit: 'in', quantity: 2},
                {id: `slot-${Date.now()}-2`, width: 1, height: 1, unit: 'in', quantity: 0},
            ];
            const maxFill = calculateMaxAdditionalForGroup(
                nextSheet,
                baseGroups,
                baseGroups[1].id,
                dpi,
                imageSrc ?? '',
            );
            baseGroups[1].quantity = maxFill;
            setSheet(nextSheet);
            setComboGroups(baseGroups);
        } else if (templateId === '4x6-2x2-fill-1x1') {
            const nextSheet: SheetConfig = {...sheet, width: 4, height: 6, unit: 'in', gapMm: 0};
            const baseGroups: ComboSlotGroup[] = [
                {id: `slot-${Date.now()}-1`, width: 2, height: 2, unit: 'in', quantity: 2},
                {id: `slot-${Date.now()}-2`, width: 1, height: 1, unit: 'in', quantity: 0},
            ];
            const maxFill = calculateMaxAdditionalForGroup(
                nextSheet,
                baseGroups,
                baseGroups[1].id,
                dpi,
                imageSrc ?? '',
            );
            baseGroups[1].quantity = maxFill;
            setSheet(nextSheet);
            setComboGroups(baseGroups);
        } else if (templateId === '4x6-six-2x2') {
            setSheet({...sheet, width: 4, height: 6, unit: 'in', gapMm: 0});
            setComboGroups([{id: `slot-${Date.now()}-1`, width: 2, height: 2, unit: 'in', quantity: 6}]);
        }
    };

    const handleAddGroup = () => {
        setComboGroups((prev) => [
            ...prev,
            {id: `slot-${Date.now()}`, width: 1, height: 1, unit: sheet.unit, quantity: 1},
        ]);
    };

    const handleSheetChange = (nextSheet: SheetConfig) => {
        if (
            !isValidOutputDimension(nextSheet.width, nextSheet.unit, dpi) ||
            !isValidOutputDimension(nextSheet.height, nextSheet.unit, dpi)
        ) {
            setComboValidationError(`Sheet dimensions must be positive and no larger than ${MAX_OUTPUT_PX}px per side at ${dpi} DPI.`);
            return;
        }
        setComboValidationError(null);
        setSheet(nextSheet);
        setExportSuccess(false);
    };

    const handleUpdateGroup = (groupId: string, patch: Partial<ComboSlotGroup>) => {
        const current = comboGroups.find((group) => group.id === groupId);
        if (!current) return;
        const nextGroup = {...current, ...patch};
        if (
            !isValidOutputDimension(nextGroup.width, nextGroup.unit, dpi) ||
            !isValidOutputDimension(nextGroup.height, nextGroup.unit, dpi)
        ) {
            setComboValidationError(`Photo dimensions must be positive and no larger than ${MAX_OUTPUT_PX}px per side at ${dpi} DPI.`);
            return;
        }
        setComboValidationError(null);
        setComboGroups((prev) =>
            prev.map((g) => {
                if (g.id !== groupId) return g;
                if (patch.imageSrc && g.imageSrc && patch.imageSrc !== g.imageSrc) {
                    URL.revokeObjectURL(g.imageSrc);
                }
                return {...g, ...patch};
            }),
        );
    };

    const handleRemoveGroup = (groupId: string) => {
        setComboGroups((prev) => {
            const target = prev.find((g) => g.id === groupId);
            if (target?.imageSrc) URL.revokeObjectURL(target.imageSrc);
            return prev.filter((g) => g.id !== groupId);
        });
    };

    const handleFillRemainingWithGroup = (groupId: string) => {
        const maxQty = calculateMaxAdditionalForGroup(
            sheet,
            comboGroups,
            groupId,
            dpi,
            imageSrc ?? '',
        );
        handleUpdateGroup(groupId, {quantity: maxQty});
    };

    const handleExport = async () => {
        if (!imageSrc) return;
        setIsExporting(true);
        setExportError(null);
        setExportSuccess(false);

        try {
            if (mode === 'single') {
                if (!croppedAreaPixels) return;
                const blob = await exportCroppedImage({
                    imageSrc: replacePhotoBackground ? backgroundRemovedSrc ?? imageSrc : imageSrc,
                    pixelCrop: croppedAreaPixels,
                    targetWidthPx: singleTarget.widthPx,
                    targetHeightPx: singleTarget.heightPx,
                    format,
                    quality: jpgQuality,
                    border,
                    dpi,
                    backgroundColor: replacePhotoBackground ? photoBackgroundColor : undefined,
                    beautify,
                });
                const fileName = buildExportFileName(sourceFileName, singleTarget, format);
                triggerBlobDownload(blob, fileName);
            } else {
                if (!packResult || packResult.placed.length === 0) return;
                const blob = await exportComboSheetImage({
                    sheetWidthPx: packResult.sheetWidthPx,
                    sheetHeightPx: packResult.sheetHeightPx,
                    backgroundColor: sheet.backgroundColor,
                    showCutGuides: sheet.showCutGuides,
                    placedRects: comboPackResult?.placed ?? packResult.placed,
                    format,
                    quality: jpgQuality,
                    border,
                    dpi,
                    photoBackgroundColor: replacePhotoBackground ? photoBackgroundColor : undefined,
                    beautify,
                });
                const fileName = buildExportFileName(sourceFileName, sheetTarget, format, 'combo-sheet');
                triggerBlobDownload(blob, fileName);
            }

            setExportSuccess(true);
            setTimeout(() => setExportSuccess(false), 2500);
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Unable to export cropped image.';
            setExportError(message);
        } finally {
            setIsExporting(false);
        }
    };

    const activeTarget = mode === 'single' ? singleTarget : sheetTarget;
    const canExport =
        mode === 'single'
            ? Boolean(croppedAreaPixels) &&
            (!replacePhotoBackground || Boolean(backgroundRemovedSrc))
            : Boolean(
                comboPackResult &&
                comboPackResult.placed.length > 0 &&
                (!replacePhotoBackground ||
                    (!isProcessingComboBackgrounds &&
                        comboPackResult.placed.every((rect) =>
                            Object.values(comboBackgroundSources).includes(rect.imageSrc),
                        ))),
            );

    return (
        <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
            {/* Top Bar */}
            <header className="border-b border-slate-800/80 bg-slate-950/90 backdrop-blur">
                <div
                    className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
                    <div className="flex items-center gap-3">
                        <div
                            className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-400 ring-1 ring-indigo-500/30">
                            <Crop className="h-5 w-5"/>
                        </div>
                        <div>
                            <h1 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                                Print Photo Studio
                            </h1>
                            <p className="text-xs text-slate-400">
                                Print-ready aspect ratio framing & combo sheets at {dpi} DPI
                            </p>
                        </div>
                    </div>

                    {/* Mode Tabs */}
                    <div
                        role="tablist"
                        aria-label="Workspace mode"
                        className="flex rounded-xl border border-slate-800 bg-slate-900 p-1"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={mode === 'single'}
                            onClick={() => setMode('single')}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                                mode === 'single'
                                    ? 'bg-indigo-600 text-white shadow-sm'
                                    : 'text-slate-400 hover:text-slate-200'
                            }`}
                        >
                            <Crop className="h-3.5 w-3.5"/>
                            <span>Single Photo</span>
                        </button>

                        <button
                            type="button"
                            role="tab"
                            aria-selected={mode === 'combo'}
                            onClick={() => setMode('combo')}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                                mode === 'combo'
                                    ? 'bg-indigo-600 text-white shadow-sm'
                                    : 'text-slate-400 hover:text-slate-200'
                            }`}
                        >
                            <LayoutGrid className="h-3.5 w-3.5"/>
                            <span>Print Sheet / Combo</span>
                        </button>
                    </div>

                    {imageSrc && (
                        <div className="flex items-center gap-2">
              <span
                  className="hidden rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 md:inline-flex">
                Active: <strong className="ml-1 text-indigo-300">{activeTarget.label}</strong>
              </span>

                            <input
                                ref={replaceInputRef}
                                type="file"
                                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                                onChange={handleReplaceInput}
                                className="hidden"
                            />
                            <button
                                type="button"
                                onClick={() => replaceInputRef.current?.click()}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800"
                            >
                                <ImageUp className="h-3.5 w-3.5 text-indigo-400"/>
                                <span>Replace Image</span>
                            </button>

                            <button
                                type="button"
                                onClick={handleClearImage}
                                aria-label="Remove current image"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300"
                            >
                                <Trash2 className="h-3.5 w-3.5"/>
                                <span className="hidden sm:inline">Clear</span>
                            </button>
                        </div>
                    )}
                </div>
            </header>

            {uploadNotice && (
                <div className="mx-auto mt-3 w-full max-w-7xl px-4 sm:px-6">
                    <div
                        className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
                        {uploadNotice}
                    </div>
                </div>
            )}

            {/* Main Content */}
            {!imageSrc ? (
                <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col">
                    <DropzoneUploader onImageSelect={loadSelectedFile}/>
                </main>
            ) : (
                <main
                    className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 p-4 sm:p-6 lg:grid-cols-[1fr_380px]">
                    {mode === 'single' ? (
                        <CropWorkspace
                            imageSrc={replacePhotoBackground ? backgroundRemovedSrc ?? imageSrc : imageSrc}
                            aspectRatio={singleTarget.aspectRatio}
                            targetWidthPx={singleTarget.widthPx}
                            targetHeightPx={singleTarget.heightPx}
                            dpi={dpi}
                            border={border}
                            backgroundColor={replacePhotoBackground ? photoBackgroundColor : undefined}
                            beautify={beautify}
                            crop={crop}
                            zoom={zoom}
                            showGrid={showGrid}
                            onCropChange={setCrop}
                            onZoomChange={setZoom}
                            onToggleGrid={() => setShowGrid((prev) => !prev)}
                            onResetView={handleResetView}
                            onCropComplete={setCroppedAreaPixels}
                        />
                    ) : (
                        comboPackResult && (
                            <ComboSheetWorkspace
                                sheet={sheet}
                                packResult={comboPackResult}
                                border={border}
                                dpi={dpi}
                                beautify={beautify}
                                photoBackgroundColor={replacePhotoBackground ? photoBackgroundColor : undefined}
                            />
                        )
                    )}

                    <aside
                        className="flex flex-col justify-between gap-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
                        {mode === 'single' ? (
                            <PresetSelector
                                widthValue={widthValue}
                                heightValue={heightValue}
                                unit={unit}
                                dpi={dpi}
                                onChangeDimensions={handleChangeDimensions}
                                onChangeDpi={(nextDpi) => {
                                    setDpi(nextDpi);
                                    setExportSuccess(false);
                                }}
                            />
                        ) : (
                            <ComboSheetControls
                                sheet={sheet}
                                groups={comboGroups}
                                dpi={dpi}
                                validationError={comboValidationError}
                                onSheetChange={handleSheetChange}
                                onDpiChange={(nextDpi) => {
                                    const currentDimensions = [
                                        [widthValue, unit],
                                        [heightValue, unit],
                                        [sheet.width, sheet.unit],
                                        [sheet.height, sheet.unit],
                                        ...comboGroups.flatMap((group) => [
                                            [group.width, group.unit],
                                            [group.height, group.unit],
                                        ]),
                                    ] as [number, DimensionUnit][];
                                    if (currentDimensions.some(([value, dimensionUnit]) =>
                                        !isValidOutputDimension(value, dimensionUnit, nextDpi),
                                    )) {
                                        setComboValidationError(`Current sizes cannot exceed ${MAX_OUTPUT_PX}px per side at ${nextDpi} DPI.`);
                                        return;
                                    }
                                    setComboValidationError(null);
                                    setDpi(nextDpi);
                                    setExportSuccess(false);
                                }}
                                onApplyTemplate={handleApplyComboTemplate}
                                onAddGroup={handleAddGroup}
                                onUpdateGroup={handleUpdateGroup}
                                onRemoveGroup={handleRemoveGroup}
                                onFillRemainingWithGroup={handleFillRemainingWithGroup}
                            />
                        )}

                        <BorderControls border={border} dpi={dpi} onChange={setBorder}/>

                        {(mode === 'single' || mode === 'combo') && (
                            <BeautifyControls
                                value={beautify}
                                onChange={(next) => {
                                    setBeautify(next);
                                    setExportSuccess(false);
                                }}
                            />
                        )}

                        {(mode === 'single' || mode === 'combo') && (
                            <PhotoBackgroundControls
                                enabled={replacePhotoBackground}
                                color={photoBackgroundColor}
                                tolerance={backgroundTolerance}
                                edgeSoftness={backgroundEdgeSoftness}
                                isProcessing={
                                    mode === 'single'
                                        ? isRemovingBackground
                                        : isProcessingComboBackgrounds
                                }
                                error={backgroundError}
                                onEnabledChange={(enabled) => {
                                    setReplacePhotoBackground(enabled);
                                    setExportSuccess(false);
                                }}
                                onColorChange={(color) => {
                                    setPhotoBackgroundColor(color);
                                    setExportSuccess(false);
                                }}
                                onToleranceChange={(tolerance) => {
                                    setBackgroundTolerance(tolerance);
                                    setExportSuccess(false);
                                }}
                                onEdgeSoftnessChange={(softness) => {
                                    setBackgroundEdgeSoftness(softness);
                                    setExportSuccess(false);
                                }}
                            />
                        )}

                        <ExportControls
                            target={activeTarget}
                            border={border}
                            croppedAreaPixels={croppedAreaPixels}
                            canExport={canExport}
                            isComboMode={mode === 'combo'}
                            placedCount={packResult?.placed.length}
                            format={format}
                            jpgQuality={jpgQuality}
                            isExporting={isExporting}
                            exportSuccess={exportSuccess}
                            exportError={exportError}
                            onFormatChange={setFormat}
                            onJpgQualityChange={setJpgQuality}
                            onExport={handleExport}
                        />
                    </aside>
                </main>
            )}
        </div>
    );
}

export default App;
