import {describe, expect, it} from 'vitest';
import {removeSolidBackgroundPixels} from './imageBackground';

describe('photo background removal', () => {
    it('removes connected background pixels but preserves a contrasting subject', () => {
        const pixels = new Uint8ClampedArray([
            255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255,
            255, 255, 255, 255, 0, 0, 0, 255, 255, 255, 255, 255,
            255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255, 255,
        ]);

        const removed = removeSolidBackgroundPixels(pixels, 3, 3, 0);

        expect(removed).toBe(8);
        expect(pixels[3]).toBe(0);
        expect(pixels[19]).toBe(255);
    });

    it('softens shaded background edges and diagonal transitions', () => {
        const pixels = new Uint8ClampedArray([
            255, 255, 255, 255, 220, 220, 220, 255,
            220, 220, 220, 255, 0, 0, 0, 255,
        ]);

        removeSolidBackgroundPixels(pixels, 2, 2, 10, 35);

        expect(pixels[7]).toBeGreaterThan(0);
        expect(pixels[7]).toBeLessThan(255);
        expect(pixels[11]).toBeGreaterThan(0);
        expect(pixels[11]).toBeLessThan(255);
        expect(pixels[15]).toBe(255);
    });
});
