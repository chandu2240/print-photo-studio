import type {ComboSlotGroup, PlacedComboRect, SheetConfig} from '../types/cropper';
import {formatDimensionNumber, mmToPixels, toPixels} from './dimensions';

interface FreeRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

export interface SheetPackResult {
    sheetWidthPx: number;
    sheetHeightPx: number;
    gapPx: number;
    placed: PlacedComboRect[];
    unplacedCount: number;
    usedAreaPercent: number;
}

interface ExpandedItem {
    id: string;
    groupId: string;
    widthPx: number;
    heightPx: number;
    widthValue: number;
    heightValue: number;
    unit: ComboSlotGroup['unit'];
    label: string;
    imageSrc: string;
}

/**
 * Splits overlapping maximal free rectangles when an item of size (pw x ph) is placed at (px, py)
 * with optional spacing gapPx around placed items.
 */
function subtractPlacedRect(
    freeRects: FreeRect[],
    px: number,
    py: number,
    pw: number,
    ph: number,
): FreeRect[] {
    const next: FreeRect[] = [];
    const right = px + pw;
    const bottom = py + ph;

    for (const r of freeRects) {
        const rRight = r.x + r.w;
        const rBottom = r.y + r.h;

        if (px >= rRight || right <= r.x || py >= rBottom || bottom <= r.y) {
            next.push(r);
            continue;
        }

        if (px > r.x) {
            next.push({x: r.x, y: r.y, w: px - r.x, h: r.h});
        }
        if (right < rRight) {
            next.push({x: right, y: r.y, w: rRight - right, h: r.h});
        }
        if (py > r.y) {
            next.push({x: r.x, y: r.y, w: r.w, h: py - r.y});
        }
        if (bottom < rBottom) {
            next.push({x: r.x, y: bottom, w: r.w, h: rBottom - bottom});
        }
    }

    // Prune any rectangle fully contained inside another free rectangle
    return next.filter((a, i) => {
        if (a.w <= 0 || a.h <= 0) return false;
        return !next.some(
            (b, j) =>
                i !== j &&
                a.x >= b.x &&
                a.y >= b.y &&
                a.x + a.w <= b.x + b.w &&
                a.y + a.h <= b.y + b.h,
        );
    });
}

function findTopLeftFit(freeRects: FreeRect[], itemW: number, itemH: number): FreeRect | null {
    let best: FreeRect | null = null;
    for (const rect of freeRects) {
        if (rect.w >= itemW && rect.h >= itemH) {
            if (!best || rect.y < best.y || (rect.y === best.y && rect.x < best.x)) {
                best = rect;
            }
        }
    }
    return best;
}

/**
 * Packs a combination of differently sized photo groups onto a physical sheet using a
 * top-left Maximal Rectangles heuristic (largest items placed first).
 */
export function packComboSheet(
    sheet: SheetConfig,
    groups: ComboSlotGroup[],
    dpi: number,
    defaultImageSrc: string,
): SheetPackResult {
    const sheetWidthPx = toPixels(sheet.width, sheet.unit, dpi);
    const sheetHeightPx = toPixels(sheet.height, sheet.unit, dpi);
    const gapPx = mmToPixels(sheet.gapMm, dpi);
    const marginPx = mmToPixels(sheet.marginMm ?? 0, dpi);
    const bleedPx = mmToPixels(sheet.bleedMm ?? 0, dpi);
    const contentWidthPx = Math.max(0, sheetWidthPx - marginPx * 2);
    const contentHeightPx = Math.max(0, sheetHeightPx - marginPx * 2);

    const expanded: ExpandedItem[] = [];
    for (const group of groups) {
        if (group.quantity <= 0) continue;
        const widthPx = toPixels(group.width, group.unit, dpi);
        const heightPx = toPixels(group.height, group.unit, dpi);
        const label = `${formatDimensionNumber(group.width)}×${formatDimensionNumber(group.height)} ${group.unit}`;
        const src = group.imageSrc ?? defaultImageSrc;

        for (let i = 0; i < group.quantity; i += 1) {
            expanded.push({
                id: `${group.id}-${i + 1}`,
                groupId: group.id,
                widthPx,
                heightPx,
                widthValue: group.width,
                heightValue: group.height,
                unit: group.unit,
                label,
                imageSrc: src,
            });
        }
    }

    // Sort larger items first so big photos claim space cleanly before small filler photos
    expanded.sort((a, b) => {
        const areaDiff = b.widthPx * b.heightPx - a.widthPx * a.heightPx;
        if (areaDiff !== 0) return areaDiff;
        return b.heightPx - a.heightPx;
    });

    // Pad virtual workspace by gapPx on right/bottom so edge items don't require trailing gap
    let freeRects: FreeRect[] = [
        {
            x: marginPx,
            y: marginPx,
            w: contentWidthPx + gapPx,
            h: contentHeightPx + gapPx,
        },
    ];

    const placed: PlacedComboRect[] = [];
    let unplacedCount = 0;
    let usedAreaPx = 0;

    for (const item of expanded) {
        const footprintW = item.widthPx + bleedPx * 2;
        const footprintH = item.heightPx + bleedPx * 2;
        const neededW = footprintW + gapPx;
        const neededH = footprintH + gapPx;
        const spot = findTopLeftFit(freeRects, neededW, neededH);

        if (
            !spot ||
            spot.x + footprintW > sheetWidthPx - marginPx ||
            spot.y + footprintH > sheetHeightPx - marginPx
        ) {
            unplacedCount += 1;
            continue;
        }

        placed.push({
            id: item.id,
            groupId: item.groupId,
            xPx: spot.x + bleedPx,
            yPx: spot.y + bleedPx,
            widthPx: item.widthPx,
            heightPx: item.heightPx,
            widthValue: item.widthValue,
            heightValue: item.heightValue,
            unit: item.unit,
            label: item.label,
            imageSrc: item.imageSrc,
            bleedPx,
        });

        usedAreaPx += item.widthPx * item.heightPx;
        freeRects = subtractPlacedRect(freeRects, spot.x, spot.y, neededW, neededH);
    }

    const totalArea = sheetWidthPx * sheetHeightPx;
    const usedAreaPercent = totalArea > 0 ? Math.min(100, Math.round((usedAreaPx / totalArea) * 100)) : 0;

    return {
        sheetWidthPx,
        sheetHeightPx,
        gapPx,
        placed,
        unplacedCount,
        usedAreaPercent,
    };
}

/**
 * Computes how many additional items of the target group size can fit into the remaining space
 * on the sheet alongside all other groups.
 */
export function calculateMaxAdditionalForGroup(
    sheet: SheetConfig,
    groups: ComboSlotGroup[],
    targetGroupId: string,
    dpi: number,
    defaultImageSrc: string,
): number {
    const target = groups.find((g) => g.id === targetGroupId);
    if (!target) return 0;

    const otherGroups = groups.filter((g) => g.id !== targetGroupId);
    const sheetWidthPx = toPixels(sheet.width, sheet.unit, dpi);
    const sheetHeightPx = toPixels(sheet.height, sheet.unit, dpi);
    const itemW = toPixels(target.width, target.unit, dpi);
    const itemH = toPixels(target.height, target.unit, dpi);

    const upperBound = Math.floor((sheetWidthPx * sheetHeightPx) / Math.max(1, itemW * itemH));
    let bestQty = 0;

    for (let qty = 1; qty <= upperBound; qty += 1) {
        const candidateGroups: ComboSlotGroup[] = [...otherGroups, {...target, quantity: qty}];
        const result = packComboSheet(sheet, candidateGroups, dpi, defaultImageSrc);
        if (result.unplacedCount === 0) {
            bestQty = qty;
        } else if (qty > bestQty) {
            break;
        }
    }

    return bestQty;
}
