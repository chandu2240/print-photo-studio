import {loadImage} from './cropCanvas';

export async function createTransformedImage(
    source: string,
    rotation: number,
    flipHorizontal: boolean,
    flipVertical: boolean,
): Promise<string> {
    const normalizedRotation = ((rotation % 360) + 360) % 360;
    if (normalizedRotation === 0 && !flipHorizontal && !flipVertical) return source;

    const image = await loadImage(source);
    const sourceWidth = image.naturalWidth || image.width;
    const sourceHeight = image.naturalHeight || image.height;
    const swapsDimensions = normalizedRotation === 90 || normalizedRotation === 270;
    const canvas = document.createElement('canvas');
    canvas.width = swapsDimensions ? sourceHeight : sourceWidth;
    canvas.height = swapsDimensions ? sourceWidth : sourceHeight;

    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize image transform canvas.');

    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate((normalizedRotation * Math.PI) / 180);
    context.scale(flipHorizontal ? -1 : 1, flipVertical ? -1 : 1);
    context.drawImage(image, -sourceWidth / 2, -sourceHeight / 2);

    const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
            if (!result) {
                reject(new Error('Could not create transformed image.'));
                return;
            }
            resolve(result);
        }, 'image/png');
    });
    return URL.createObjectURL(blob);
}
