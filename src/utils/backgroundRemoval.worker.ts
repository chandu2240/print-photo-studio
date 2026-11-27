import {applyBackgroundBrushStrokes, removeSolidBackgroundPixels} from './backgroundPixels';
import type {BackgroundBrushStroke} from '../types/cropper';

interface BackgroundRemovalRequest {
    bitmap: ImageBitmap;
    tolerance: number;
    edgeSoftness: number;
    brushStrokes: BackgroundBrushStroke[];
}

interface BackgroundRemovalResponse {
    blob?: Blob;
    error?: string;
}

const workerScope = self as unknown as {
    onmessage: ((event: MessageEvent<BackgroundRemovalRequest>) => void) | null;
    postMessage: (message: BackgroundRemovalResponse, transfer: Transferable[]) => void;
};

workerScope.onmessage = ({data}) => {
    try {
        const canvas = new OffscreenCanvas(data.bitmap.width, data.bitmap.height);
        const context = canvas.getContext('2d', {willReadFrequently: true});
        if (!context) {
            data.bitmap.close();
            workerScope.postMessage({error: 'Could not initialize image background processing.'}, []);
            return;
        }
        context.drawImage(data.bitmap, 0, 0);
        data.bitmap.close();
        const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = imageData.data;
        const originalPixels = new Uint8ClampedArray(pixels);
        removeSolidBackgroundPixels(pixels, canvas.width, canvas.height, data.tolerance, data.edgeSoftness);
        applyBackgroundBrushStrokes(pixels, originalPixels, canvas.width, canvas.height, data.brushStrokes);
        context.putImageData(imageData, 0, 0);
        void canvas.convertToBlob({type: 'image/png'})
            .then((blob) => workerScope.postMessage({blob}, []))
            .catch((error: unknown) => {
                workerScope.postMessage({
                    error: error instanceof Error ? error.message : 'Could not create the background-removed image.',
                }, []);
            });
    } catch (error) {
        data.bitmap.close();
        workerScope.postMessage({
            error: error instanceof Error ? error.message : 'Unable to process the photo background.',
        }, []);
    }
};
