import {describe, expect, it, vi} from 'vitest';
import {buildBeautifyFilter, computeCoverCropArea, drawCroppedToCanvas} from './cropCanvas';

describe('cropCanvas utilities', () => {
    it('builds a CSS filter string for image adjustments', () => {
        expect(buildBeautifyFilter({
            brightness: 110,
            contrast: 95,
            saturation: 120,
            warmth: 20,
        })).toBe('brightness(110%) contrast(95%) saturate(120%) sepia(20%)');
        expect(buildBeautifyFilter()).toBe('none');
    });

    it('uses progressive step-downsampling for large downscales and fills white background for JPG', () => {
        const mockContexts: CanvasRenderingContext2D[] = [];
        const mockCanvases: HTMLCanvasElement[] = [];

        const createSpy = vi.spyOn(document, 'createElement').mockImplementation(() => {
            const ctx = {
                fillStyle: '',
                fillRect: vi.fn(),
                clearRect: vi.fn(),
                drawImage: vi.fn(),
                save: vi.fn(),
                restore: vi.fn(),
                imageSmoothingEnabled: false,
                imageSmoothingQuality: 'low',
            } as unknown as CanvasRenderingContext2D;

            const canvas = {
                width: 0,
                height: 0,
                getContext: vi.fn(() => ctx),
            } as unknown as HTMLCanvasElement;

            mockContexts.push(ctx);
            mockCanvases.push(canvas);
            return canvas;
        });

        const fakeImage = {} as CanvasImageSource;
        // 1000x1000 -> 236x236 steps 1000 -> 500 -> 250 -> 236
        const result = drawCroppedToCanvas(
            fakeImage,
            {x: 10, y: 20, width: 1000, height: 1000},
            236,
            236,
            'jpg',
        );

        expect(mockCanvases).toHaveLength(3);
        expect(mockCanvases[0].width).toBe(236);
        expect(mockCanvases[1].width).toBe(500);
        expect(mockCanvases[2].width).toBe(250);
        expect(result.width).toBe(236);
        expect(result.height).toBe(236);

        const finalCtx = mockContexts[0];
        expect(finalCtx.fillStyle).toBe('#ffffff');
        expect(finalCtx.fillRect).toHaveBeenCalledWith(0, 0, 236, 236);
        expect(finalCtx.clearRect).not.toHaveBeenCalled();
        expect(finalCtx.imageSmoothingEnabled).toBe(true);
        expect(finalCtx.imageSmoothingQuality).toBe('high');
        expect(finalCtx.drawImage).toHaveBeenCalledWith(
            mockCanvases[2],
            0,
            0,
            250,
            250,
            0,
            0,
            236,
            236,
        );

        createSpy.mockRestore();
    });

    it('draws inset colored border inside exact target dimensions', () => {
        const fillRect = vi.fn();
        const clearRect = vi.fn();
        const drawImage = vi.fn();

        const mockCtx = {
            fillStyle: '',
            fillRect,
            clearRect,
            drawImage,
            save: vi.fn(),
            restore: vi.fn(),
            imageSmoothingEnabled: false,
            imageSmoothingQuality: 'low',
        } as unknown as CanvasRenderingContext2D;

        const mockCanvas = {
            width: 0,
            height: 0,
            getContext: vi.fn(() => mockCtx),
        } as unknown as HTMLCanvasElement;

        const createSpy = vi.spyOn(document, 'createElement').mockReturnValueOnce(mockCanvas);

        // 2 mm at 300 DPI = 24 px border on a 236x236 target -> image draws in (24, 24, 188, 188)
        drawCroppedToCanvas(
            {} as CanvasImageSource,
            {x: 0, y: 0, width: 300, height: 300},
            236,
            236,
            'png',
            {sizeMm: 2, color: '#1e3a8a'},
            300,
        );

        expect(fillRect).toHaveBeenCalledWith(0, 0, 236, 236);
        expect(clearRect).toHaveBeenCalledWith(24, 24, 188, 188);
        expect(drawImage).toHaveBeenCalledWith(
            expect.anything(),
            0,
            0,
            300,
            300,
            24,
            24,
            188,
            188,
        );

        createSpy.mockRestore();
    });

    it('computes centered cover-crop area without aspect distortion', () => {
        // Wide 1600x800 cropped to 1:1 -> 800x800 centered at x=400
        expect(computeCoverCropArea(1600, 800, 1)).toEqual({
            x: 400,
            y: 0,
            width: 800,
            height: 800,
        });
        // Tall 800x1600 cropped to 1:1 -> 800x800 centered at y=400
        expect(computeCoverCropArea(800, 1600, 1)).toEqual({
            x: 0,
            y: 400,
            width: 800,
            height: 800,
        });
    });

    it('fills transparent crop pixels with the selected photo background color', () => {
        const fillRect = vi.fn();
        const mockCtx = {
            fillStyle: '',
            fillRect,
            clearRect: vi.fn(),
            drawImage: vi.fn(),
            save: vi.fn(),
            restore: vi.fn(),
            imageSmoothingEnabled: false,
            imageSmoothingQuality: 'low',
        } as unknown as CanvasRenderingContext2D;
        const mockCanvas = {
            width: 0,
            height: 0,
            getContext: vi.fn(() => mockCtx),
        } as unknown as HTMLCanvasElement;
        const createSpy = vi.spyOn(document, 'createElement').mockReturnValueOnce(mockCanvas);

        drawCroppedToCanvas(
            {} as CanvasImageSource,
            {x: 0, y: 0, width: 100, height: 100},
            100,
            100,
            'png',
            undefined,
            300,
            '#ff0000',
        );

        expect(fillRect).toHaveBeenCalledWith(0, 0, 100, 100);
        expect(mockCtx.fillStyle).toBe('#ff0000');
        expect(mockCtx.drawImage).toHaveBeenCalled();
        createSpy.mockRestore();
    });
});
