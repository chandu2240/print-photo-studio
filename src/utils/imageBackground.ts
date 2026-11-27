import {loadImage} from './cropCanvas';

const DEFAULT_BACKGROUND_TOLERANCE = 35;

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

    const matchesBackground = (pixelIndex: number) => {
        const offset = pixelIndex * 4;
        if (seedIsTransparent) return pixels[offset + 3] < 16;
        return pixels[offset + 3] >= 16 && colorDistance(pixelIndex) <= upperThreshold;
    };

    const colorDistance = (pixelIndex: number) => {
        const offset = pixelIndex * 4;
        return Math.max(
            Math.abs(pixels[offset] - seed[0]),
            Math.abs(pixels[offset + 1] - seed[1]),
            Math.abs(pixels[offset + 2] - seed[2]),
        );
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

export async function createBackgroundRemovedImage(
    imageSrc: string,
    tolerance = DEFAULT_BACKGROUND_TOLERANCE,
    edgeSoftness = 35,
): Promise<string> {
    const image = await loadImage(imageSrc);
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth || image.width;
    canvas.height = image.naturalHeight || image.height;

    const context = canvas.getContext('2d', {willReadFrequently: true});
    if (!context) throw new Error('Could not initialize image background processing.');

    context.drawImage(image, 0, 0);
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    removeSolidBackgroundPixels(imageData.data, canvas.width, canvas.height, tolerance, edgeSoftness);
    context.putImageData(imageData, 0, 0);

    const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
            if (result) resolve(result);
            else reject(new Error('Could not create the background-removed image.'));
        }, 'image/png');
    });
    return URL.createObjectURL(blob);
}
