import type { DimensionUnit, ExportFormat, PrintPreset, TargetDimensions } from '../types/cropper';

export const DEFAULT_DPI = 300;
export const CM_PER_INCH = 2.54;
export const MM_PER_INCH = 25.4;
export const MAX_OUTPUT_PX = 8000;

export const PRINT_PRESETS: readonly PrintPreset[] = [
  {
    id: '1x1-cm',
    label: '1 cm × 1 cm',
    width: 1,
    height: 1,
    unit: 'cm',
    ratioLabel: '1:1',
  },
  {
    id: '2x2-cm',
    label: '2 cm × 2 cm',
    width: 2,
    height: 2,
    unit: 'cm',
    ratioLabel: '1:1',
  },
  {
    id: '1x2-cm',
    label: '1 cm × 2 cm',
    width: 1,
    height: 2,
    unit: 'cm',
    ratioLabel: '1:2',
  },
  {
    id: '2x1-cm',
    label: '2 cm × 1 cm',
    width: 2,
    height: 1,
    unit: 'cm',
    ratioLabel: '2:1',
  },
  {
    id: '10x10-in',
    label: '10 in × 10 in',
    width: 10,
    height: 10,
    unit: 'in',
    ratioLabel: '1:1',
  },
] as const;

export const SHEET_PRESETS: readonly PrintPreset[] = [
  {
    id: 'sheet-4x5-in',
    label: '4 in × 5 in',
    width: 4,
    height: 5,
    unit: 'in',
    ratioLabel: '4:5',
  },
  {
    id: 'sheet-4x6-in',
    label: '4 in × 6 in',
    width: 4,
    height: 6,
    unit: 'in',
    ratioLabel: '2:3',
  },
  {
    id: 'sheet-5x7-in',
    label: '5 in × 7 in',
    width: 5,
    height: 7,
    unit: 'in',
    ratioLabel: '5:7',
  },
  {
    id: 'sheet-8x10-in',
    label: '8 in × 10 in',
    width: 8,
    height: 10,
    unit: 'in',
    ratioLabel: '4:5',
  },
  {
    id: 'sheet-a4-cm',
    label: '21 cm × 29.7 cm (A4)',
    width: 21,
    height: 29.7,
    unit: 'cm',
    ratioLabel: 'A4',
  },
] as const;

export const DIMENSION_OPTIONS_BY_UNIT: Record<DimensionUnit, readonly number[]> = {
  cm: [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10, 12, 15, 20, 21, 25, 29.7, 30],
  in: [1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 10, 12, 16, 20, 24],
  px: [10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 120, 140, 160, 180],
};

export const DPI_QUALITY_OPTIONS = [
  { dpi: 300, label: '300 DPI — High Quality Print' },
  { dpi: 600, label: '600 DPI — Ultra High Quality' },
  { dpi: 150, label: '150 DPI — Standard Web/Draft' },
] as const;

/**
 * Converts a dimension in cm or inches into pixels at the given DPI. Pixel values are already
 * expressed in output pixels and are independent of DPI.
 */
export function toPixels(value: number, unit: DimensionUnit, dpi: number = DEFAULT_DPI): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`Invalid dimension: ${value}`);
  }
  if (unit === 'px') {
    return Math.max(1, Math.round(value));
  }
  if (!Number.isFinite(dpi) || dpi <= 0) {
    throw new Error(`Invalid DPI value: ${dpi}`);
  }
  const inches = unit === 'in' ? value : value / CM_PER_INCH;
  return Math.max(1, Math.round(inches * dpi));
}

/**
 * Converts a millimeter measurement (such as border thickness or gap) to integer pixels.
 */
export function mmToPixels(mm: number, dpi: number = DEFAULT_DPI): number {
  if (!Number.isFinite(mm) || mm <= 0) return 0;
  return Math.max(1, Math.round((mm / MM_PER_INCH) * dpi));
}

export function isValidOutputDimension(
  value: number,
  unit: DimensionUnit,
  dpi: number,
): boolean {
  if (!Number.isFinite(value) || value <= 0 || !Number.isFinite(dpi) || dpi <= 0) return false;
  try {
    return toPixels(value, unit, dpi) <= MAX_OUTPUT_PX;
  } catch {
    return false;
  }
}

/**
 * Computes exact pixel targets, aspect ratio, and formatted label for the requested dimensions.
 */
export function calculateTargetDimensions(
  widthValue: number,
  heightValue: number,
  unit: DimensionUnit,
  dpi: number = DEFAULT_DPI,
): TargetDimensions {
  const widthPx = toPixels(widthValue, unit, dpi);
  const heightPx = toPixels(heightValue, unit, dpi);

  if (widthPx > MAX_OUTPUT_PX || heightPx > MAX_OUTPUT_PX) {
    throw new Error(`Output dimensions cannot exceed ${MAX_OUTPUT_PX}px per side.`);
  }

  return {
    widthValue,
    heightValue,
    unit,
    dpi,
    widthPx,
    heightPx,
    aspectRatio: widthValue / heightValue,
    label: `${formatDimensionNumber(widthValue)} ${unit} × ${formatDimensionNumber(heightValue)} ${unit}`,
  };
}

/**
 * Finds the matching preset ID for the given physical dimensions, or 'custom' if none matches.
 */
export function findMatchingPresetId(
  widthValue: number,
  heightValue: number,
  unit: DimensionUnit,
): string {
  const match = PRINT_PRESETS.find(
    (preset) =>
      preset.unit === unit &&
      Math.abs(preset.width - widthValue) < 1e-6 &&
      Math.abs(preset.height - heightValue) < 1e-6,
  );
  return match ? match.id : 'custom';
}

/**
 * Formats a clean download filename incorporating the physical size and DPI.
 */
export function buildExportFileName(
  sourceFileName: string | null,
  target: TargetDimensions,
  format: ExportFormat,
  suffix?: string,
): string {
  const base = (sourceFileName ?? 'image')
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'image';

  const dimTag = `${formatDimensionNumber(target.widthValue)}x${formatDimensionNumber(target.heightValue)}${target.unit}`;
  const extra = suffix ? `-${suffix}` : '';
  return `${base}-${dimTag}-${target.dpi}dpi${extra}.${format}`;
}

export function formatDimensionNumber(val: number): string {
  return Number.isInteger(val) ? String(val) : Number(val.toFixed(2)).toString();
}
