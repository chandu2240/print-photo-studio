import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DPI,
  PRINT_PRESETS,
  buildExportFileName,
  calculateTargetDimensions,
  findMatchingPresetId,
  toPixels,
} from './dimensions';

describe('dimensions utilities', () => {
  it('converts all 5 core physical presets accurately at 300 DPI', () => {
    const expectations: Record<string, { w: number; h: number; aspect: number }> = {
      '1x1-cm': { w: 118, h: 118, aspect: 1 },
      '2x2-cm': { w: 236, h: 236, aspect: 1 },
      '1x2-cm': { w: 118, h: 236, aspect: 0.5 },
      '2x1-cm': { w: 236, h: 118, aspect: 2 },
      '10x10-in': { w: 3000, h: 3000, aspect: 1 },
    };

    expect(PRINT_PRESETS).toHaveLength(5);

    for (const preset of PRINT_PRESETS) {
      const target = calculateTargetDimensions(preset.width, preset.height, preset.unit, DEFAULT_DPI);
      const expected = expectations[preset.id];
      expect(target.widthPx).toBe(expected.w);
      expect(target.heightPx).toBe(expected.h);
      expect(target.aspectRatio).toBeCloseTo(expected.aspect, 6);
    }
  });

  it('throws for non-positive or oversized output dimensions', () => {
    expect(() => toPixels(0, 'cm')).toThrow();
    expect(() => toPixels(-2, 'in')).toThrow();
    expect(() => calculateTargetDimensions(30, 30, 'in', 300)).toThrow(/exceed 8000px/i);
  });

  it('uses pixel dimensions directly, independent of DPI', () => {
    expect(toPixels(100, 'px', 300)).toBe(100);
    expect(toPixels(120, 'px', 600)).toBe(120);
    expect(calculateTargetDimensions(100, 120, 'px', 300)).toMatchObject({
      widthPx: 100,
      heightPx: 120,
      aspectRatio: 100 / 120,
      label: '100 px × 120 px',
    });
  });

  it('identifies matching presets or custom dimensions', () => {
    expect(findMatchingPresetId(1, 2, 'cm')).toBe('1x2-cm');
    expect(findMatchingPresetId(2, 1, 'cm')).toBe('2x1-cm');
    expect(findMatchingPresetId(4, 6, 'in')).toBe('custom');
  });

  it('formats descriptive export filenames', () => {
    const target = calculateTargetDimensions(2, 2, 'cm', 300);
    expect(buildExportFileName('Portrait Photo.JPG', target, 'png')).toBe(
      'portrait-photo-2x2cm-300dpi.png',
    );
    expect(buildExportFileName(null, target, 'jpg')).toBe('image-2x2cm-300dpi.jpg');
  });
});
