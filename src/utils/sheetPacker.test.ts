import { describe, expect, it } from 'vitest';
import type { ComboSlotGroup, SheetConfig } from '../types/cropper';
import { calculateMaxAdditionalForGroup, packComboSheet } from './sheetPacker';

const SHEET_4X5: SheetConfig = {
  width: 4,
  height: 5,
  unit: 'in',
  backgroundColor: '#ffffff',
  gapMm: 0,
  showCutGuides: true,
};

describe('sheetPacker', () => {
  it('packs 4x5 in sheet with two 2x2 in photos and twelve 1x1 in photos without overlap', () => {
    const groups: ComboSlotGroup[] = [
      { id: 'g1', width: 2, height: 2, unit: 'in', quantity: 2 },
      { id: 'g2', width: 1, height: 1, unit: 'in', quantity: 12 },
    ];

    const result = packComboSheet(SHEET_4X5, groups, 300, 'blob:photo');
    expect(result.sheetWidthPx).toBe(1200);
    expect(result.sheetHeightPx).toBe(1500);
    expect(result.placed).toHaveLength(14);
    expect(result.unplacedCount).toBe(0);
    expect(result.usedAreaPercent).toBe(100);

    // Ensure no two placed rectangles overlap
    for (let i = 0; i < result.placed.length; i += 1) {
      for (let j = i + 1; j < result.placed.length; j += 1) {
        const a = result.placed[i];
        const b = result.placed[j];
        const overlaps =
          a.xPx < b.xPx + b.widthPx &&
          a.xPx + a.widthPx > b.xPx &&
          a.yPx < b.yPx + b.heightPx &&
          a.yPx + a.heightPx > b.yPx;
        expect(overlaps).toBe(false);
      }
    }
  });

  it('computes max remaining 1x1 in photos when one 2x2 in photo is on a 4x5 in sheet', () => {
    const groups: ComboSlotGroup[] = [
      { id: 'g1', width: 2, height: 2, unit: 'in', quantity: 1 },
      { id: 'g2', width: 1, height: 1, unit: 'in', quantity: 0 },
    ];

    // 4x5 = 20 sq in, minus one 2x2 = 4 sq in -> 16 remaining 1x1 in photos fit
    const maxFill = calculateMaxAdditionalForGroup(SHEET_4X5, groups, 'g2', 300, 'blob:photo');
    expect(maxFill).toBe(16);
  });

  it('reports unplacedCount when requested photos exceed sheet capacity', () => {
    const groups: ComboSlotGroup[] = [
      { id: 'g1', width: 2, height: 2, unit: 'in', quantity: 6 },
    ];

    const result = packComboSheet(SHEET_4X5, groups, 300, 'blob:photo');
    expect(result.placed).toHaveLength(4);
    expect(result.unplacedCount).toBe(2);
  });
});
