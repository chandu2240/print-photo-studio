import {loadImage} from './cropCanvas';
import type {BackgroundBrushStroke} from '../types/cropper';

const DEFAULT_BACKGROUND_TOLERANCE = 35;

export {removeSolidBackgroundPixels} from './backgroundPixels';

export async function createBackgroundRemovedImage(
    imageSrc: string,
    tolerance = DEFAULT_BACKGROUND_TOLERANCE,
    edgeSoftness = 35,
    brushStrokes: BackgroundBrushStroke[] = [],
    signal?: AbortSignal,
): Promise<string> {
    const image = await loadImage(imageSrc);
    if (signal?.aborted) throw new DOMException('Background processing was cancelled.', 'AbortError');
    const bitmap = await createImageBitmap(image);
    if (signal?.aborted) {
        bitmap.close();
        throw new DOMException('Background processing was cancelled.', 'AbortError');
    }
    const worker = new Worker(new URL('./backgroundRemoval.worker.ts', import.meta.url), {type: 'module'});
    const blob = await new Promise<Blob>((resolve, reject) => {
        let bitmapTransferred = false;
        const cleanup = () => {
            signal?.removeEventListener('abort', abort);
            worker.terminate();
        };
        const abort = () => {
            if (!bitmapTransferred) bitmap.close();
            cleanup();
            reject(new DOMException('Background processing was cancelled.', 'AbortError'));
        };
        signal?.addEventListener('abort', abort, {once: true});
        worker.onmessage = ({data}: MessageEvent<{blob?: Blob; error?: string}>) => {
            cleanup();
            if (data.error) reject(new Error(data.error));
            else if (data.blob) resolve(data.blob);
            else reject(new Error('Background processing returned no image.'));
        };
        worker.onerror = (event) => {
            cleanup();
            reject(new Error(event.message || 'Background processing failed.'));
        };
        if (signal?.aborted) {
            abort();
            return;
        }
        try {
            worker.postMessage({
                bitmap,
                tolerance,
                edgeSoftness,
                brushStrokes,
            }, [bitmap]);
            bitmapTransferred = true;
        } catch (error) {
            bitmap.close();
            cleanup();
            reject(error);
        }
    });
    if (signal?.aborted) throw new DOMException('Background processing was cancelled.', 'AbortError');
    return URL.createObjectURL(blob);
}
