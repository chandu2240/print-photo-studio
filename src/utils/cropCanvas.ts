import type {
    BeautifyConfig,
    BorderConfig,
    ExportFormat,
    PixelArea,
    PlacedComboRect,
} from '../types/cropper';
import {DEFAULT_DPI, mmToPixels} from './dimensions';

/**
 * Loads an image element from a URL or object URL.
 */
export function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Failed to load image for cropping.'));
        img.src = src;
    });
}

function createConfiguredCanvas(width: number, height: number): {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
} {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('Could not initialize 2D canvas context.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    return {canvas, ctx};
}

/**
 * Computes a centered cover-crop PixelArea matching targetAspect without distortion.
 */
export function computeCoverCropArea(
    sourceWidth: number,
    sourceHeight: number,
    targetAspect: number,
): PixelArea {
    const sourceAspect = sourceWidth / sourceHeight;
    if (sourceAspect > targetAspect) {
        const cropWidth = Math.max(1, Math.round(sourceHeight * targetAspect));
        return {
            x: Math.round((sourceWidth - cropWidth) / 2),
            y: 0,
            width: cropWidth,
            height: sourceHeight,
        };
    }
    const cropHeight = Math.max(1, Math.round(sourceWidth / targetAspect));
    return {
        x: 0,
        y: Math.round((sourceHeight - cropHeight) / 2),
        width: sourceWidth,
        height: cropHeight,
    };
}

/**
 * Downsamples a cropped region in progressive 50% steps to avoid aliasing on large reductions,
 * then draws it onto destinationCtx at (destX, destY, destW, destH).
 */
function drawSteppedRegion(
    image: CanvasImageSource,
    pixelCrop: PixelArea,
    destCtx: CanvasRenderingContext2D,
    destX: number,
    destY: number,
    destW: number,
    destH: number,
): void {
    let currentSource: CanvasImageSource = image;
    let srcX = pixelCrop.x;
    let srcY = pixelCrop.y;
    let srcW = Math.max(1, Math.round(pixelCrop.width));
    let srcH = Math.max(1, Math.round(pixelCrop.height));

    while (srcW * 0.5 > destW && srcH * 0.5 > destH) {
        const nextW = Math.max(destW, Math.round(srcW * 0.5));
        const nextH = Math.max(destH, Math.round(srcH * 0.5));
        const {canvas: stepCanvas, ctx: stepCtx} = createConfiguredCanvas(nextW, nextH);

        stepCtx.drawImage(currentSource, srcX, srcY, srcW, srcH, 0, 0, nextW, nextH);

        currentSource = stepCanvas;
        srcX = 0;
        srcY = 0;
        srcW = nextW;
        srcH = nextH;
    }

    destCtx.drawImage(currentSource, srcX, srcY, srcW, srcH, destX, destY, destW, destH);
}

export function resolveClampedBorderPx(
    border: BorderConfig | undefined,
    dpi: number,
    widthPx: number,
    heightPx: number,
): number {
    if (!border || border.sizeMm <= 0) return 0;
    const rawPx = mmToPixels(border.sizeMm, dpi);
    const maxAllowed = Math.max(0, Math.floor(Math.min(widthPx, heightPx) / 2) - 1);
    return Math.min(rawPx, maxAllowed);
}

export function buildBeautifyFilter(settings?: BeautifyConfig): string {
    if (!settings) return 'none';
    const warmth = Math.max(0, Math.min(100, settings.warmth));
    return `brightness(${settings.brightness}%) contrast(${settings.contrast}%) saturate(${settings.saturation}%) sepia(${warmth}%)`;
}

/**
 * Draws the cropped source rectangle onto an HTML5 Canvas sized to the exact print pixel target.
 * Applies an optional inset border inside the exact target dimensions.
 */
export function drawCroppedToCanvas(
    image: CanvasImageSource,
    pixelCrop: PixelArea,
    targetWidthPx: number,
    targetHeightPx: number,
    format: ExportFormat,
    border?: BorderConfig,
    dpi: number = DEFAULT_DPI,
    backgroundColor?: string,
    beautify?: BeautifyConfig,
): HTMLCanvasElement {
    const {canvas, ctx} = createConfiguredCanvas(targetWidthPx, targetHeightPx);
    const borderPx = resolveClampedBorderPx(border, dpi, targetWidthPx, targetHeightPx);

    const innerX = borderPx;
    const innerY = borderPx;
    const innerW = targetWidthPx - borderPx * 2;
    const innerH = targetHeightPx - borderPx * 2;

    if (borderPx > 0 && border) {
        ctx.fillStyle = border.color;
        ctx.fillRect(0, 0, targetWidthPx, targetHeightPx);
        if (backgroundColor || format === 'jpg') {
            ctx.fillStyle = backgroundColor ?? '#ffffff';
            ctx.fillRect(innerX, innerY, innerW, innerH);
        } else {
            ctx.clearRect(innerX, innerY, innerW, innerH);
        }
    } else if (backgroundColor) {
        ctx.fillStyle = backgroundColor;
        ctx.fillRect(0, 0, targetWidthPx, targetHeightPx);
    } else if (format === 'jpg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetWidthPx, targetHeightPx);
    } else {
        ctx.clearRect(0, 0, targetWidthPx, targetHeightPx);
    }

    ctx.save();
    ctx.filter = buildBeautifyFilter(beautify);
    drawSteppedRegion(image, pixelCrop, ctx, innerX, innerY, innerW, innerH);
    ctx.restore();
    return canvas;
}

export interface ExportCropOptions {
    imageSrc: string;
    pixelCrop: PixelArea;
    targetWidthPx: number;
    targetHeightPx: number;
    format: ExportFormat;
    quality?: number;
    border?: BorderConfig;
    dpi?: number;
    backgroundColor?: string;
    beautify?: BeautifyConfig;
}

/**
 * Renders the cropped image at print-ready resolution and returns an encoded Blob.
 */
export async function exportCroppedImage({
                                             imageSrc,
                                             pixelCrop,
                                             targetWidthPx,
                                             targetHeightPx,
                                             format,
                                             quality = 0.95,
                                             border,
                                             dpi = DEFAULT_DPI,
                                             backgroundColor,
                                             beautify,
                                         }: ExportCropOptions): Promise<Blob> {
    const image = await loadImage(imageSrc);
    const canvas = drawCroppedToCanvas(
        image,
        pixelCrop,
        targetWidthPx,
        targetHeightPx,
        format,
        border,
        dpi,
        backgroundColor,
        beautify,
    );
    return canvasToBlob(canvas, format, quality);
}

export interface ExportComboSheetOptions {
    sheetWidthPx: number;
    sheetHeightPx: number;
    backgroundColor: string;
    showCutGuides: boolean;
    placedRects: PlacedComboRect[];
    format: ExportFormat;
    quality?: number;
    border?: BorderConfig;
    dpi?: number;
    photoBackgroundColor?: string;
    beautify?: BeautifyConfig;
}

/**
 * Renders a multi-photo combination sheet onto a high-resolution HTML5 Canvas and returns a Blob.
 */
export async function exportComboSheetImage({
                                                sheetWidthPx,
                                                sheetHeightPx,
                                                backgroundColor,
                                                showCutGuides,
                                                placedRects,
                                                format,
                                                quality = 0.95,
                                                border,
                                                dpi = DEFAULT_DPI,
                                                photoBackgroundColor,
                                                beautify,
                                            }: ExportComboSheetOptions): Promise<Blob> {
    const uniqueSources = Array.from(new Set(placedRects.map((r) => r.imageSrc)));
    const imageMap = new Map<string, HTMLImageElement>();
    await Promise.all(
        uniqueSources.map(async (src) => {
            const img = await loadImage(src);
            imageMap.set(src, img);
        }),
    );

    const {canvas, ctx} = createConfiguredCanvas(sheetWidthPx, sheetHeightPx);
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, sheetWidthPx, sheetHeightPx);

    for (const rect of placedRects) {
        const img = imageMap.get(rect.imageSrc);
        if (!img) continue;

        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        const borderPx = resolveClampedBorderPx(border, dpi, rect.widthPx, rect.heightPx);

        const innerX = rect.xPx + borderPx;
        const innerY = rect.yPx + borderPx;
        const innerW = rect.widthPx - borderPx * 2;
        const innerH = rect.heightPx - borderPx * 2;

        if (borderPx > 0 && border) {
            ctx.fillStyle = border.color;
            ctx.fillRect(rect.xPx, rect.yPx, rect.widthPx, rect.heightPx);
        }

        const coverCrop = computeCoverCropArea(srcW, srcH, innerW / innerH);
        if (photoBackgroundColor) {
            ctx.fillStyle = photoBackgroundColor;
            ctx.fillRect(innerX, innerY, innerW, innerH);
        }
        ctx.save();
        ctx.filter = buildBeautifyFilter(beautify);
        drawSteppedRegion(img, coverCrop, ctx, innerX, innerY, innerW, innerH);
        ctx.restore();

        if (showCutGuides) {
            ctx.save();
            ctx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
            ctx.lineWidth = Math.max(1, Math.round(dpi / 150));
            ctx.setLineDash([8, 6]);
            ctx.strokeRect(rect.xPx + 0.5, rect.yPx + 0.5, rect.widthPx - 1, rect.heightPx - 1);
            ctx.restore();
        }
    }

    return canvasToBlob(canvas, format, quality);
}

function canvasToBlob(
    canvas: HTMLCanvasElement,
    format: ExportFormat,
    quality: number,
): Promise<Blob> {
    const mimeType = format === 'png' ? 'image/png' : 'image/jpeg';
    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => {
                if (!blob) {
                    reject(new Error('Canvas export failed to produce an image blob.'));
                    return;
                }
                resolve(blob);
            },
            mimeType,
            format === 'jpg' ? quality : undefined,
        );
    });
}

/**
 * Triggers a browser file download for a Blob and cleans up the temporary object URL.
 */
export function triggerBlobDownload(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
