import {useEffect, useMemo, useRef, useState, type ChangeEvent} from 'react';
import type {Point} from 'react-easy-crop';
import {Crop, ImageUp, LayoutGrid, Redo2, Trash2, Undo2} from 'lucide-react';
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
import {useUndoRedo} from './hooks/useUndoRedo';
import {TransformControls} from './components/TransformControls';
import {createTransformedImage} from './utils/imageTransform';
import {exportImageAsPdf} from './utils/pdfExport';
import {SavedPresetsControls, type SavedPreset} from './components/SavedPresetsControls';
import type {BackgroundBrushStroke} from './types/cropper';

const INITIAL_SHEET: SheetConfig = {
    width: 4,
    height: 5,
    unit: 'in',
    backgroundColor: '#ffffff',
    gapMm: 0,
    marginMm: 0,
    bleedMm: 0,
    showCutGuides: true,
};

const INITIAL_COMBO_GROUPS: ComboSlotGroup[] = [
    {id: 'slot-1', width: 2, height: 2, unit: 'in', quantity: 2},
    {id: 'slot-2', width: 1, height: 1, unit: 'in', quantity: 12},
];

interface EditorSnapshot {
    crop: Point;
    zoom: number;
    croppedAreaPixels: PixelArea | null;
    widthValue: number;
    heightValue: number;
    unit: DimensionUnit;
    dpi: number;
    border: BorderConfig;
    beautify: BeautifyConfig;
    replacePhotoBackground: boolean;
    photoBackgroundColor: string;
    backgroundTolerance: number;
    backgroundEdgeSoftness: number;
    backgroundBrushStrokes: BackgroundBrushStroke[];
    backgroundBrushMode: BackgroundBrushStroke['mode'];
    backgroundBrushRadius: number;
    rotation: number;
    flipHorizontal: boolean;
    flipVertical: boolean;
    sheet: SheetConfig;
    comboGroups: ComboSlotGroup[];
}

export function App() {
    const [mode, setMode] = useState<AppMode>('single');
    const [imageSrc, setImageSrc] = useState<string | null>(null);
    const [sourceFileName, setSourceFileName] = useState<string | null>(null);
    const [uploadNotice, setUploadNotice] = useState<string | null>(null);
    const [replacePhotoBackground, setReplacePhotoBackground] = useState(false);
    const [photoBackgroundColor, setPhotoBackgroundColor] = useState('#ffffff');
    const [backgroundTolerance, setBackgroundTolerance] = useState(35);
    const [backgroundEdgeSoftness, setBackgroundEdgeSoftness] = useState(35);
    const [backgroundBrushStrokes, setBackgroundBrushStrokes] = useState<BackgroundBrushStroke[]>([]);
    const [backgroundBrushMode, setBackgroundBrushMode] = useState<BackgroundBrushStroke['mode']>('remove');
    const [backgroundBrushRadius, setBackgroundBrushRadius] = useState(0.03);
    const [backgroundRemovedImage, setBackgroundRemovedImage] = useState<{source: string; url: string} | null>(null);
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
    const [rotation, setRotation] = useState(0);
    const [flipHorizontal, setFlipHorizontal] = useState(false);
    const [flipVertical, setFlipVertical] = useState(false);
    const [transformedSources, setTransformedSources] = useState<Record<string, string>>({});
    const [transformedSignature, setTransformedSignature] = useState('');
    const [isTransforming, setIsTransforming] = useState(false);
    const [showOriginalPreview, setShowOriginalPreview] = useState(false);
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
    const comboPhotoUrlsRef = useRef(new Set<string>());
    const backgroundUrlsRef = useRef(new Set<string>());
    const comboBackgroundUrlsRef = useRef(new Set<string>());
    const comboBackgroundBySourceRef = useRef(new Map<string, string>());
    const transformUrlsRef = useRef(new Set<string>());
    const singlePreviewTransformRef = useRef<{imageSrc: string; source: string} | null>(null);

    const editorSnapshot: EditorSnapshot = {
        crop,
        zoom,
        croppedAreaPixels,
        widthValue,
        heightValue,
        unit,
        dpi,
        border,
        beautify,
        replacePhotoBackground,
        photoBackgroundColor,
        backgroundTolerance,
        backgroundEdgeSoftness,
        backgroundBrushStrokes,
        backgroundBrushMode,
        backgroundBrushRadius,
        rotation,
        flipHorizontal,
        flipVertical,
        sheet,
        comboGroups,
    };

    const restoreEditorSnapshot = (snapshot: EditorSnapshot) => {
        setCrop(snapshot.crop);
        setZoom(snapshot.zoom);
        setCroppedAreaPixels(snapshot.croppedAreaPixels);
        setWidthValue(snapshot.widthValue);
        setHeightValue(snapshot.heightValue);
        setUnit(snapshot.unit);
        setDpi(snapshot.dpi);
        setBorder(snapshot.border);
        setBeautify(snapshot.beautify);
        setReplacePhotoBackground(snapshot.replacePhotoBackground);
        setPhotoBackgroundColor(snapshot.photoBackgroundColor);
        setBackgroundTolerance(snapshot.backgroundTolerance);
        setBackgroundEdgeSoftness(snapshot.backgroundEdgeSoftness);
        setBackgroundBrushStrokes(snapshot.backgroundBrushStrokes);
        setBackgroundBrushMode(snapshot.backgroundBrushMode);
        setBackgroundBrushRadius(snapshot.backgroundBrushRadius);
        setRotation(snapshot.rotation);
        setFlipHorizontal(snapshot.flipHorizontal);
        setFlipVertical(snapshot.flipVertical);
        setSheet(snapshot.sheet);
        setComboGroups(snapshot.comboGroups);
        setComboValidationError(null);
        setBackgroundError(null);
        setExportSuccess(false);
    };
    const history = useUndoRedo(editorSnapshot, restoreEditorSnapshot);

    useEffect(() => {
        return () => {
            if (imageSrc) {
                URL.revokeObjectURL(imageSrc);
            }
        };
    }, [imageSrc]);

    useEffect(() => () => {
        comboPhotoUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
        comboPhotoUrlsRef.current.clear();
        backgroundUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
        comboBackgroundUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
        transformUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
        comboBackgroundBySourceRef.current.clear();
    }, []);

    useEffect(() => {
        if (mode !== 'single' || !imageSrc || !replacePhotoBackground) {
            setIsRemovingBackground(false);
            return;
        }

        let cancelled = false;
        const abortController = new AbortController();
        let generatedUrl: string | null = null;
        setBackgroundError(null);
        setIsRemovingBackground(true);
        const timeoutId = window.setTimeout(() => {
            createBackgroundRemovedImage(
                imageSrc,
                backgroundTolerance,
                backgroundEdgeSoftness,
                backgroundBrushStrokes,
                abortController.signal,
            )
                .then((url) => {
                    generatedUrl = url;
                    if (cancelled) {
                        URL.revokeObjectURL(url);
                        return;
                    }
                    backgroundUrlsRef.current.add(url);
                    setBackgroundRemovedImage({source: imageSrc, url});
                    generatedUrl = null;
                })
                .catch((err: unknown) => {
                    if (!cancelled && !(err instanceof DOMException && err.name === 'AbortError')) {
                        setBackgroundError(
                            err instanceof Error ? err.message : 'Unable to replace the photo background.',
                        );
                    }
                })
                .finally(() => {
                    if (!cancelled) setIsRemovingBackground(false);
                });
        }, 120);

        return () => {
            cancelled = true;
            window.clearTimeout(timeoutId);
            abortController.abort();
            if (generatedUrl) URL.revokeObjectURL(generatedUrl);
        };
    }, [imageSrc, mode, replacePhotoBackground, backgroundTolerance, backgroundEdgeSoftness, backgroundBrushStrokes]);

    useEffect(() => {
        if (mode !== 'combo' || !replacePhotoBackground) {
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
        const abortController = new AbortController();
        const generatedUrls: string[] = [];
        setBackgroundError(null);
        setIsProcessingComboBackgrounds(true);

        Promise.all(
            sources.map(async (source) => {
                const processed = await createBackgroundRemovedImage(
                    source,
                    backgroundTolerance,
                    backgroundEdgeSoftness,
                    [],
                    abortController.signal,
                );
                generatedUrls.push(processed);
                return [source, processed] as const;
            }),
        )
            .then((entries) => {
                if (cancelled) {
                    generatedUrls.forEach((url) => URL.revokeObjectURL(url));
                    generatedUrls.length = 0;
                    return;
                }
                const nextSources = Object.fromEntries(entries);
                setComboBackgroundSources((current) => ({...current, ...nextSources}));
                for (const [source, url] of entries) {
                    comboBackgroundUrlsRef.current.add(url);
                    comboBackgroundBySourceRef.current.set(source, url);
                }
                generatedUrls.length = 0;
            })
            .catch((err: unknown) => {
                abortController.abort();
                generatedUrls.forEach((url) => URL.revokeObjectURL(url));
                generatedUrls.length = 0;
                if (!cancelled && !(err instanceof DOMException && err.name === 'AbortError')) {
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
            abortController.abort();
            generatedUrls.forEach((url) => URL.revokeObjectURL(url));
        };
    }, [mode, replacePhotoBackground, imageSrc, comboGroups, backgroundTolerance, backgroundEdgeSoftness]);

    const currentBackgroundSource = backgroundRemovedImage?.source === imageSrc
        ? backgroundRemovedImage.url
        : null;
    const transformInputs = useMemo(() => {
        if (mode === 'single') {
            const source = replacePhotoBackground ? currentBackgroundSource ?? imageSrc : imageSrc;
            return source ? [source] : [];
        }
        return Array.from(new Set(
            [imageSrc, ...comboGroups.map((group) => group.imageSrc)]
                .filter((source): source is string => Boolean(source))
                .map((source) => replacePhotoBackground ? comboBackgroundSources[source] ?? source : source),
        ));
    }, [mode, imageSrc, comboGroups, replacePhotoBackground, currentBackgroundSource, comboBackgroundSources]);
    const transformSignature = JSON.stringify([transformInputs, rotation, flipHorizontal, flipVertical]);

    useEffect(() => {
        if (transformInputs.length === 0) {
            setTransformedSources({});
            setIsTransforming(false);
            return;
        }

        let cancelled = false;
        const generatedUrls: string[] = [];
        const previousUrls = [...transformUrlsRef.current];
        setIsTransforming(rotation !== 0 || flipHorizontal || flipVertical);

        Promise.all(transformInputs.map(async (source) => {
            const transformed = await createTransformedImage(source, rotation, flipHorizontal, flipVertical);
            if (transformed !== source) {
                if (cancelled) URL.revokeObjectURL(transformed);
                else generatedUrls.push(transformed);
            }
            return [source, transformed] as const;
        }))
            .then((entries) => {
                if (!cancelled) {
                    setTransformedSources(Object.fromEntries(entries));
                    setTransformedSignature(transformSignature);
                    for (const url of generatedUrls) transformUrlsRef.current.add(url);
                    generatedUrls.length = 0;
                    if (mode === 'single' && entries[0]) {
                        singlePreviewTransformRef.current = {imageSrc: imageSrc ?? '', source: entries[0][1]};
                    }
                    const nextUrls = new Set(entries.map(([, url]) => url));
                    const supersededUrls = previousUrls.filter((url) => !nextUrls.has(url));
                    if (supersededUrls.length > 0) {
                        window.setTimeout(() => {
                            supersededUrls.forEach((url) => {
                                URL.revokeObjectURL(url);
                            });
                        }, 1000);
                        supersededUrls.forEach((url) => transformUrlsRef.current.delete(url));
                    }
                    const activeBackgroundUrls = new Set<string>();
                    if (
                        mode === 'single' &&
                        replacePhotoBackground &&
                        backgroundRemovedImage?.source === imageSrc
                    ) {
                        activeBackgroundUrls.add(backgroundRemovedImage.url);
                    }
                    if (mode === 'combo' && replacePhotoBackground) {
                        const activeSources = new Set(
                            [imageSrc, ...comboGroups.map((group) => group.imageSrc)].filter(
                                (source): source is string => Boolean(source),
                            ),
                        );
                        activeSources.forEach((source) => {
                            const url = comboBackgroundBySourceRef.current.get(source);
                            if (url) activeBackgroundUrls.add(url);
                        });
                    }
                    for (const [urls, activeUrls] of [
                        [backgroundUrlsRef.current, mode === 'single' ? activeBackgroundUrls : new Set<string>()],
                        [comboBackgroundUrlsRef.current, mode === 'combo' ? activeBackgroundUrls : new Set<string>()],
                    ] as const) {
                        for (const url of urls) {
                            if (activeUrls.has(url)) continue;
                            urls.delete(url);
                            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                        }
                    }
                }
            })
            .catch((error: unknown) => {
                if (!cancelled) {
                    setExportError(error instanceof Error ? error.message : 'Unable to transform the photo.');
                }
            })
            .finally(() => {
                if (!cancelled) setIsTransforming(false);
            });

        return () => {
            cancelled = true;
            generatedUrls.forEach((url) => URL.revokeObjectURL(url));
        };
    }, [transformInputs, rotation, flipHorizontal, flipVertical, transformSignature, imageSrc, mode]);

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
        if (!packResult) return null;
        return {
            ...packResult,
            placed: packResult.placed.map((rect) => ({
                ...rect,
                imageSrc: transformedSources[
                    replacePhotoBackground ? comboBackgroundSources[rect.imageSrc] ?? rect.imageSrc : rect.imageSrc
                ] ?? (replacePhotoBackground ? comboBackgroundSources[rect.imageSrc] ?? rect.imageSrc : rect.imageSrc),
            })),
        };
    }, [packResult, replacePhotoBackground, comboBackgroundSources, transformedSources, transformedSignature, transformSignature]);

    const loadSelectedFile = (file: File) => {
        const validationError = validateImageFile(file);
        if (validationError) {
            setUploadNotice(validationError);
            return;
        }

        setUploadNotice(null);
        setExportError(null);
        setExportSuccess(false);
        history.reset();
        setBackgroundBrushStrokes([]);
        singlePreviewTransformRef.current = null;
        setRotation(0);
        setFlipHorizontal(false);
        setFlipVertical(false);
        setShowOriginalPreview(false);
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
        comboPhotoUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
        comboPhotoUrlsRef.current.clear();
        history.reset();
        setBackgroundBrushStrokes([]);
        singlePreviewTransformRef.current = null;
        setRotation(0);
        setFlipHorizontal(false);
        setFlipVertical(false);
        setShowOriginalPreview(false);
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
        if (nextW === widthValue && nextH === heightValue && nextUnit === unit) return;
        history.record();
        setWidthValue(nextW);
        setHeightValue(nextH);
        setUnit(nextUnit);
        setExportSuccess(false);
    };

    const handleResetView = () => {
        if (crop.x === 0 && crop.y === 0 && zoom === 1 && rotation === 0 && !flipHorizontal && !flipVertical) return;
        history.record();
        setCrop({x: 0, y: 0});
        setZoom(1);
        setRotation(0);
        setFlipHorizontal(false);
        setFlipVertical(false);
    };

    const handleApplySavedPreset = (preset: SavedPreset) => {
        if (
            !isValidOutputDimension(preset.width, preset.unit, preset.dpi) ||
            !isValidOutputDimension(preset.height, preset.unit, preset.dpi)
        ) {
            setUploadNotice(`Saved preset dimensions must be within ${MAX_OUTPUT_PX}px per side at ${preset.dpi} DPI.`);
            return;
        }
        history.record();
        setUploadNotice(null);
        setWidthValue(preset.width);
        setHeightValue(preset.height);
        setUnit(preset.unit);
        setDpi(preset.dpi);
        setBorder({...preset.border});
        setBeautify({...preset.beautify});
        setExportSuccess(false);
    };

    const handleRotate = (degrees: number) => {
        history.record();
        setRotation((current) => (current + degrees + 360) % 360);
        setCrop({x: 0, y: 0});
        setZoom(1);
        setCroppedAreaPixels(null);
        setExportSuccess(false);
    };

    const handleFlipHorizontal = () => {
        history.record();
        setFlipHorizontal((current) => !current);
        setCroppedAreaPixels(null);
        setExportSuccess(false);
    };

    const handleFlipVertical = () => {
        history.record();
        setFlipVertical((current) => !current);
        setCroppedAreaPixels(null);
        setExportSuccess(false);
    };

    const handleApplyComboTemplate = (templateId: string) => {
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
        history.record();
        setExportSuccess(false);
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
        history.record();
        setComboGroups((prev) => [
            ...prev,
            {id: `slot-${Date.now()}`, width: 1, height: 1, unit: sheet.unit, quantity: 1},
        ]);
    };

    const handleBatchUpload = (files: File[]) => {
        const validFiles: File[] = [];
        const rejectedNames: string[] = [];
        for (const file of files) {
            const error = validateImageFile(file);
            if (error) rejectedNames.push(file.name);
            else validFiles.push(file);
        }

        if (validFiles.length === 0) {
            if (files.length > 0) setUploadNotice(`No photos were added. Unsupported files: ${rejectedNames.join(', ')}`);
            return;
        }

        const groupTemplate = comboGroups[0] ?? {width: 1, height: 1, unit: sheet.unit};
        history.record();
        const addedGroups = validFiles.map((file, index): ComboSlotGroup => {
            const imageSrc = URL.createObjectURL(file);
            comboPhotoUrlsRef.current.add(imageSrc);
            return {
                id: `batch-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
                width: groupTemplate.width,
                height: groupTemplate.height,
                unit: groupTemplate.unit,
                quantity: 1,
                imageSrc,
                fileName: file.name,
            };
        });
        setComboGroups((current) => [...current, ...addedGroups]);
        setUploadNotice(
            rejectedNames.length > 0
                ? `Added ${validFiles.length} photo${validFiles.length === 1 ? '' : 's'}. Unsupported files skipped: ${rejectedNames.join(', ')}`
                : null,
        );
        setExportSuccess(false);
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
        history.record();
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
        history.record();
        if (patch.imageSrc) comboPhotoUrlsRef.current.add(patch.imageSrc);
        setComboGroups((prev) =>
            prev.map((g) => {
                if (g.id !== groupId) return g;
                return {...g, ...patch};
            }),
        );
    };

    const handleRemoveGroup = (groupId: string) => {
        if (!comboGroups.some((group) => group.id === groupId)) return;
        history.record();
        setComboGroups((prev) => {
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
                const imageBlob = await exportCroppedImage({
                    imageSrc: transformedSingleSource ?? imageSrc,
                    pixelCrop: croppedAreaPixels,
                    targetWidthPx: singleTarget.widthPx,
                    targetHeightPx: singleTarget.heightPx,
                    format: format === 'jpg' ? 'jpg' : 'png',
                    quality: jpgQuality,
                    border,
                    dpi,
                    backgroundColor: replacePhotoBackground ? photoBackgroundColor : undefined,
                    beautify,
                });
                const blob = format === 'pdf'
                    ? await exportImageAsPdf(imageBlob, singleTarget.widthPx, singleTarget.heightPx, dpi)
                    : imageBlob;
                const fileName = buildExportFileName(sourceFileName, singleTarget, format);
                triggerBlobDownload(blob, fileName);
            } else {
                if (!packResult || packResult.placed.length === 0) return;
                const imageBlob = await exportComboSheetImage({
                    sheetWidthPx: packResult.sheetWidthPx,
                    sheetHeightPx: packResult.sheetHeightPx,
                    backgroundColor: sheet.backgroundColor,
                    showCutGuides: sheet.showCutGuides,
                    placedRects: comboPackResult?.placed ?? packResult.placed,
                    format: format === 'jpg' ? 'jpg' : 'png',
                    quality: jpgQuality,
                    border,
                    dpi,
                    photoBackgroundColor: replacePhotoBackground ? photoBackgroundColor : undefined,
                    beautify,
                });
                const blob = format === 'pdf'
                    ? await exportImageAsPdf(imageBlob, packResult.sheetWidthPx, packResult.sheetHeightPx, dpi)
                    : imageBlob;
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
        !isTransforming &&
        !isRemovingBackground &&
        !isProcessingComboBackgrounds &&
        transformedSignature === transformSignature && (
            mode === 'single'
                ? Boolean(croppedAreaPixels) &&
                (!replacePhotoBackground || Boolean(currentBackgroundSource))
                : Boolean(
                    comboPackResult &&
                    comboPackResult.placed.length > 0 &&
                    (!replacePhotoBackground ||
                        (!isProcessingComboBackgrounds &&
                            comboPackResult.placed.every((rect) =>
                                Object.values(comboBackgroundSources).includes(rect.imageSrc),
                            ))),
                )
        );
    const singleDisplaySource = replacePhotoBackground ? currentBackgroundSource ?? imageSrc : imageSrc;
    const transformedSingleSource = singleDisplaySource && transformedSignature === transformSignature
        ? transformedSources[singleDisplaySource] ?? singleDisplaySource
        : singlePreviewTransformRef.current?.imageSrc === imageSrc
            ? singlePreviewTransformRef.current.source
            : singleDisplaySource;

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
                                onClick={history.undo}
                                disabled={!history.canUndo}
                                aria-label="Undo"
                                title="Undo (Ctrl+Z)"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                <Undo2 className="h-3.5 w-3.5"/>
                                <span className="hidden sm:inline">Undo</span>
                            </button>
                            <button
                                type="button"
                                onClick={history.redo}
                                disabled={!history.canRedo}
                                aria-label="Redo"
                                title="Redo (Ctrl+Shift+Z)"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                <Redo2 className="h-3.5 w-3.5"/>
                                <span className="hidden sm:inline">Redo</span>
                            </button>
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
                            imageSrc={transformedSingleSource ?? imageSrc}
                            originalImageSrc={imageSrc}
                            aspectRatio={singleTarget.aspectRatio}
                            targetWidthPx={singleTarget.widthPx}
                            targetHeightPx={singleTarget.heightPx}
                            dpi={dpi}
                            border={border}
                            backgroundColor={!showOriginalPreview && replacePhotoBackground ? photoBackgroundColor : undefined}
                            beautify={beautify}
                            crop={crop}
                            zoom={zoom}
                            showGrid={showGrid}
                            showOriginal={showOriginalPreview}
                            onToggleOriginal={() => setShowOriginalPreview((current) => !current)}
                            onCropChange={(nextCrop) => {
                                if (nextCrop.x === crop.x && nextCrop.y === crop.y) return;
                                history.record();
                                setCrop(nextCrop);
                            }}
                            onZoomChange={(nextZoom) => {
                                if (nextZoom === zoom) return;
                                history.record();
                                setZoom(nextZoom);
                            }}
                            onToggleGrid={() => setShowGrid((prev) => !prev)}
                            onResetView={handleResetView}
                            onCropComplete={setCroppedAreaPixels}
                        />
                    ) : (
                        comboPackResult && (
                            <ComboSheetWorkspace
                                sheet={sheet}
                                packResult={showOriginalPreview ? packResult! : comboPackResult}
                                border={border}
                                dpi={dpi}
                                beautify={beautify}
                                photoBackgroundColor={!showOriginalPreview && replacePhotoBackground ? photoBackgroundColor : undefined}
                                showOriginal={showOriginalPreview}
                                onToggleOriginal={() => setShowOriginalPreview((current) => !current)}
                            />
                        )
                    )}

                    <aside
                        className="flex flex-col justify-between gap-5 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
                        {mode === 'single' ? (
                            <>
                                <PresetSelector
                                    widthValue={widthValue}
                                    heightValue={heightValue}
                                    unit={unit}
                                    dpi={dpi}
                                    onChangeDimensions={handleChangeDimensions}
                                    onChangeDpi={(nextDpi) => {
                                        if (nextDpi === dpi) return;
                                        history.record();
                                        setDpi(nextDpi);
                                        setExportSuccess(false);
                                    }}
                                />
                                <SavedPresetsControls
                                    width={widthValue}
                                    height={heightValue}
                                    unit={unit}
                                    dpi={dpi}
                                    border={border}
                                    beautify={beautify}
                                    onApply={handleApplySavedPreset}
                                />
                            </>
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
                                    if (nextDpi === dpi) return;
                                    setComboValidationError(null);
                                    history.record();
                                    setDpi(nextDpi);
                                    setExportSuccess(false);
                                }}
                                onApplyTemplate={handleApplyComboTemplate}
                                onAddGroup={handleAddGroup}
                                onUpdateGroup={handleUpdateGroup}
                                onRemoveGroup={handleRemoveGroup}
                                onFillRemainingWithGroup={handleFillRemainingWithGroup}
                                onBatchUpload={handleBatchUpload}
                            />
                        )}

                        <TransformControls
                            rotation={rotation}
                            flipHorizontal={flipHorizontal}
                            flipVertical={flipVertical}
                            onRotate={handleRotate}
                            onFlipHorizontal={handleFlipHorizontal}
                            onFlipVertical={handleFlipVertical}
                        />

                        <BorderControls
                            border={border}
                            dpi={dpi}
                            onChange={(next) => {
                                if (next.sizeMm === border.sizeMm && next.color === border.color) return;
                                history.record();
                                setBorder(next);
                                setExportSuccess(false);
                            }}
                        />

                        {(mode === 'single' || mode === 'combo') && (
                            <BeautifyControls
                                value={beautify}
                                onChange={(next) => {
                                    if (Object.keys(next).every(
                                        (key) => next[key as keyof BeautifyConfig] === beautify[key as keyof BeautifyConfig],
                                    )) return;
                                    history.record();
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
                                    if (enabled === replacePhotoBackground) return;
                                    history.record();
                                    setReplacePhotoBackground(enabled);
                                    setExportSuccess(false);
                                }}
                                onColorChange={(color) => {
                                    if (color === photoBackgroundColor) return;
                                    history.record();
                                    setPhotoBackgroundColor(color);
                                    setExportSuccess(false);
                                }}
                                onToleranceChange={(tolerance) => {
                                    if (tolerance === backgroundTolerance) return;
                                    history.record();
                                    setBackgroundTolerance(tolerance);
                                    setExportSuccess(false);
                                }}
                                onEdgeSoftnessChange={(softness) => {
                                    if (softness === backgroundEdgeSoftness) return;
                                    history.record();
                                    setBackgroundEdgeSoftness(softness);
                                    setExportSuccess(false);
                                }}
                                brushSource={mode === 'single' ? imageSrc : null}
                                brushStrokes={backgroundBrushStrokes}
                                brushMode={backgroundBrushMode}
                                brushRadius={backgroundBrushRadius}
                                brushTolerance={backgroundTolerance}
                                brushEdgeSoftness={backgroundEdgeSoftness}
                                onBrushModeChange={setBackgroundBrushMode}
                                onBrushRadiusChange={setBackgroundBrushRadius}
                                onAddBrushStroke={(stroke) => {
                                    history.record();
                                    setBackgroundBrushStrokes((current) => [...current, stroke]);
                                }}
                                onClearBrush={() => {
                                    if (backgroundBrushStrokes.length === 0) return;
                                    history.record();
                                    setBackgroundBrushStrokes([]);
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
