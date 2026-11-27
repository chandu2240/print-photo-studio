import type {BackgroundBrushStroke} from '../types/cropper';

export function removeSolidBackgroundPixels(
    pixels: Uint8ClampedArray,
    width: number,
    height: number,
    tolerance: number,
    edgeSoftness = 35,
): number {
    if (width <= 0 || height <= 0 || pixels.length !== width * height * 4) {
        throw new Error('Invalid image pixel data.');
    }

    const seed = [pixels[0], pixels[1], pixels[2]];
    const seedIsTransparent = pixels[3] < 16;
    const threshold = (tolerance / 100) * 255;
    const featherRange = (edgeSoftness / 100) * 120;
    const lowerThreshold = Math.max(0, threshold - featherRange / 2);
    const upperThreshold = Math.min(255, threshold + featherRange / 2);
    const visited = new Uint8Array(width * height);
    const queue = new Int32Array(width * height);
    let head = 0;
    let tail = 0;
    let removed = 0;

    const colorDistance = (pixelIndex: number) => {
        const offset = pixelIndex * 4;
        return Math.max(
            Math.abs(pixels[offset] - seed[0]),
            Math.abs(pixels[offset + 1] - seed[1]),
            Math.abs(pixels[offset + 2] - seed[2]),
        );
    };

    const matchesBackground = (pixelIndex: number) => {
        const offset = pixelIndex * 4;
        if (seedIsTransparent) return pixels[offset + 3] < 16;
        return pixels[offset + 3] >= 16 && colorDistance(pixelIndex) <= upperThreshold;
    };

    const addPixel = (pixelIndex: number) => {
        if (visited[pixelIndex] || !matchesBackground(pixelIndex)) return;
        visited[pixelIndex] = 1;
        if (!seedIsTransparent && featherRange > 0) {
            const coverage = Math.max(
                0,
                Math.min(1, (colorDistance(pixelIndex) - lowerThreshold) / (upperThreshold - lowerThreshold || 1)),
            );
            pixels[pixelIndex * 4 + 3] = Math.round(pixels[pixelIndex * 4 + 3] * coverage);
        } else {
            pixels[pixelIndex * 4 + 3] = 0;
        }
        queue[tail++] = pixelIndex;
        removed += 1;
    };

    addPixel(0);
    while (head < tail) {
        const current = queue[head++];
        const x = current % width;
        const y = Math.floor(current / width);
        if (x > 0) addPixel(current - 1);
        if (x + 1 < width) addPixel(current + 1);
        if (y > 0) addPixel(current - width);
        if (y + 1 < height) addPixel(current + width);
        if (x > 0 && y > 0) addPixel(current - width - 1);
        if (x + 1 < width && y > 0) addPixel(current - width + 1);
        if (x > 0 && y + 1 < height) addPixel(current + width - 1);
        if (x + 1 < width && y + 1 < height) addPixel(current + width + 1);
    }

    return removed;
}

export function applyBackgroundBrushStrokes(
    pixels: Uint8ClampedArray,
    originalPixels: Uint8ClampedArray,
    width: number,
    height: number,
    strokes: BackgroundBrushStroke[],
): void {
    for (const stroke of strokes) {
        const radius = Math.max(1, stroke.radius * width);
        for (let pointIndex = 0; pointIndex < stroke.points.length; pointIndex += 1) {
            const from = stroke.points[Math.max(0, pointIndex - 1)];
            const to = stroke.points[pointIndex];
            const startX = from.x * width;
            const startY = from.y * height;
            const endX = to.x * width;
            const endY = to.y * height;
            const distance = Math.hypot(endX - startX, endY - startY);
            const steps = Math.max(1, Math.ceil(distance / Math.max(1, radius / 2)));

            for (let step = 0; step <= steps; step += 1) {
                const progress = step / steps;
                const centerX = startX + (endX - startX) * progress;
                const centerY = startY + (endY - startY) * progress;
                const left = Math.max(0, Math.floor(centerX - radius));
                const right = Math.min(width - 1, Math.ceil(centerX + radius));
                const top = Math.max(0, Math.floor(centerY - radius));
                const bottom = Math.min(height - 1, Math.ceil(centerY + radius));

                for (let y = top; y <= bottom; y += 1) {
                    for (let x = left; x <= right; x += 1) {
                        if ((x - centerX) ** 2 + (y - centerY) ** 2 > radius ** 2) continue;
                        const offset = (y * width + x) * 4 + 3;
                        pixels[offset] = stroke.mode === 'remove' ? 0 : originalPixels[offset];
                    }
                }
            }
        }
    }
}
