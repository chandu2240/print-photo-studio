export type DimensionUnit = 'cm' | 'in' | 'px';

export type RasterExportFormat = 'png' | 'jpg';

export type ExportFormat = RasterExportFormat | 'pdf';

export type AppMode = 'single' | 'combo';

export interface PrintPreset {
    id: string;
    label: string;
    width: number;
    height: number;
    unit: DimensionUnit;
    ratioLabel: string;
}

export interface TargetDimensions {
    widthValue: number;
    heightValue: number;
    unit: DimensionUnit;
    dpi: number;
    widthPx: number;
    heightPx: number;
    aspectRatio: number;
    label: string;
}

export interface PixelArea {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface BorderConfig {
    sizeMm: number;
    color: string;
}

export interface BeautifyConfig {
    brightness: number;
    contrast: number;
    saturation: number;
    warmth: number;
}

export interface BackgroundBrushStroke {
    mode: 'remove' | 'restore';
    radius: number;
    points: {x: number; y: number}[];
}

export interface ComboSlotGroup {
    id: string;
    width: number;
    height: number;
    unit: DimensionUnit;
    quantity: number;
    imageSrc?: string;
    fileName?: string;
}

export interface SheetConfig {
    width: number;
    height: number;
    unit: DimensionUnit;
    backgroundColor: string;
    gapMm: number;
    marginMm?: number;
    bleedMm?: number;
    showCutGuides: boolean;
}

export interface PlacedComboRect {
    id: string;
    groupId: string;
    xPx: number;
    yPx: number;
    widthPx: number;
    heightPx: number;
    widthValue: number;
    heightValue: number;
    unit: DimensionUnit;
    label: string;
    imageSrc: string;
    bleedPx?: number;
}
