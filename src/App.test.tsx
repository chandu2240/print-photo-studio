import {cleanup, render, screen, fireEvent} from '@testing-library/react';
import {describe, expect, it, vi, beforeEach, afterEach} from 'vitest';
import App from './App';

describe('Precision Image Cropper App', () => {
    beforeEach(() => {
        vi.stubGlobal('URL', {
            ...URL,
            createObjectURL: vi.fn(() => 'blob:mock-image-url'),
            revokeObjectURL: vi.fn(),
        });
    });

    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
    });

    it('supports single-photo dropdowns, border controls, and multi-photo combo sheet layouts', () => {
        render(<App/>);

        expect(screen.getByRole('heading', {name: 'Print Photo Studio'})).toBeInTheDocument();

        // Initial empty state
        expect(screen.getByText(/upload an image to crop/i)).toBeInTheDocument();

        // Upload valid image
        const input = screen.getByTestId('file-input') as HTMLInputElement;
        const file = new File(['mock-png'], 'sample.png', {type: 'image/png'});
        fireEvent.change(input, {target: {files: [file]}});

        // Single Photo Mode: Width, Height, Unit, Print Quality dropdowns
        const widthSelect = screen.getByLabelText('Width') as HTMLSelectElement;
        const heightSelect = screen.getByLabelText('Height') as HTMLSelectElement;
        const unitSelect = screen.getByLabelText('Unit') as HTMLSelectElement;
        const qualitySelect = screen.getByLabelText('Print quality') as HTMLSelectElement;

        fireEvent.change(unitSelect, {target: {value: 'in'}});
        fireEvent.change(widthSelect, {target: {value: '4'}});
        fireEvent.change(heightSelect, {target: {value: '6'}});
        expect(screen.getByText('1200 × 1800 px')).toBeInTheDocument();

        fireEvent.change(qualitySelect, {target: {value: '600'}});
        expect(screen.getByText('2400 × 3600 px')).toBeInTheDocument();

        fireEvent.change(qualitySelect, {target: {value: '300'}});

        fireEvent.change(qualitySelect, {target: {value: '__custom__'}});
        fireEvent.change(screen.getByLabelText('Custom DPI'), {target: {value: '240'}});
        expect(screen.getByText('960 × 1440 px')).toBeInTheDocument();
        expect(screen.getByText('240 DPI')).toBeInTheDocument();
        fireEvent.change(qualitySelect, {target: {value: '300'}});
        fireEvent.change(unitSelect, {target: {value: 'cm'}});

        // Border controls: select 2mm border and Navy color
        fireEvent.click(screen.getByRole('button', {name: /photo border/i}));
        fireEvent.click(screen.getByRole('button', {name: '2mm'}));
        fireEvent.click(screen.getByRole('button', {name: 'Border color Navy'}));
        expect(screen.getAllByText('2 mm (24 px)').length).toBeGreaterThanOrEqual(1);

        // Switch to Print Sheet / Combo mode
        fireEvent.click(screen.getByRole('tab', {name: /print sheet \/ combo/i}));

        // Default 4x5 in combo has two 2x2 in + twelve 1x1 in = 14 photos, 100% area, 1200 × 1500 px
        expect(screen.getByText('Print Sheet Combination')).toBeInTheDocument();
        expect(screen.getByText('14 photos')).toBeInTheDocument();
        expect(screen.getAllByText('100%').length).toBeGreaterThan(0);
        expect(screen.getByText('1200 × 1500 px')).toBeInTheDocument();
        expect(screen.getByRole('button', {name: /export sheet png/i})).toBeInTheDocument();

        const sheetQualitySelect = screen.getByLabelText('Sheet print quality');
        fireEvent.change(sheetQualitySelect, {target: {value: '__custom__'}});
        fireEvent.change(screen.getByLabelText('Custom sheet DPI'), {target: {value: '240'}});
        expect(screen.getByText('960 × 1200 px')).toBeInTheDocument();
        fireEvent.change(sheetQualitySelect, {target: {value: '300'}});

        fireEvent.change(sheetQualitySelect, {target: {value: '__custom__'}});
        fireEvent.change(screen.getByLabelText('Custom sheet DPI'), {target: {value: '1200'}});
        fireEvent.change(screen.getByLabelText('Slot 1 width'), {target: {value: '24'}});
        expect(screen.getByRole('alert')).toHaveTextContent(
            'Photo dimensions must be positive and no larger than 8000px per side at 1200 DPI.',
        );
        expect(screen.getByText('4800 × 6000 px')).toBeInTheDocument();
        fireEvent.change(sheetQualitySelect, {target: {value: '300'}});

        // Update Slot 1 quantity from 2 to 1, then click "Fill remaining space" on Slot 2 (1x1 in -> 16)
        const slot1Qty = screen.getByLabelText('Slot 1 quantity') as HTMLInputElement;
        fireEvent.change(slot1Qty, {target: {value: '1'}});
        fireEvent.click(screen.getByRole('button', {name: /fill remaining space with 1×1 in/i}));
        expect(screen.getByText('17 photos')).toBeInTheDocument();
        expect(screen.getAllByText('100%').length).toBeGreaterThan(0);
        fireEvent.click(screen.getByRole('button', {name: /beautify photo/i}));
        expect(screen.getByLabelText('Brightness')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', {name: /photo background/i}));
        fireEvent.click(screen.getByLabelText('Replace photo backgrounds'));
        expect(screen.getByLabelText('Photo background color')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Saturation'), {target: {value: '150'}});
        expect(screen.getAllByAltText('2×2 in')[0]).toHaveStyle({
            filter: 'brightness(100%) contrast(100%) saturate(150%) sepia(0%)',
        });
        fireEvent.click(screen.getByRole('button', {name: 'Undo'}));
        expect(screen.getByLabelText('Saturation')).toHaveValue('100');
        fireEvent.click(screen.getByRole('button', {name: 'Redo'}));
        expect(screen.getByLabelText('Saturation')).toHaveValue('150');
        fireEvent.keyDown(window, {key: 'z', ctrlKey: true});
        expect(screen.getByLabelText('Saturation')).toHaveValue('100');
        fireEvent.keyDown(window, {key: 'z', ctrlKey: true, shiftKey: true});
        expect(screen.getByLabelText('Saturation')).toHaveValue('150');

        // Apply 4x6 Six 2x2 template
        fireEvent.click(screen.getByRole('button', {name: /4×6 in: six 2×2 in grid/i}));
        expect(screen.getByText('1200 × 1800 px')).toBeInTheDocument();
        expect(screen.getByText('6 photos')).toBeInTheDocument();
    });

    it('prevents selecting print presets that exceed the output limit at the chosen DPI', () => {
        render(<App/>);
        const input = screen.getByTestId('file-input') as HTMLInputElement;
        fireEvent.change(input, {
            target: {files: [new File(['mock-png'], 'sample.png', {type: 'image/png'})]},
        });

        fireEvent.change(screen.getByLabelText('Unit'), {target: {value: 'px'}});
        fireEvent.change(screen.getByLabelText('Width'), {target: {value: '100'}});
        fireEvent.change(screen.getByLabelText('Height'), {target: {value: '120'}});
        fireEvent.change(screen.getByLabelText('Print quality'), {target: {value: '__custom__'}});
        fireEvent.change(screen.getByLabelText('Custom DPI'), {target: {value: '1500'}});

        expect(screen.getByRole('button', {name: /10 in × 10 in/i})).toBeDisabled();
        expect(screen.getByText('100 × 120 px')).toBeInTheDocument();
    });
});
