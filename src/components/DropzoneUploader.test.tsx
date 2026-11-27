import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DropzoneUploader } from './DropzoneUploader';

describe('DropzoneUploader', () => {
  it('accepts valid image formats and rejects unsupported files', () => {
    const onImageSelect = vi.fn();
    render(<DropzoneUploader onImageSelect={onImageSelect} />);

    const input = screen.getByTestId('file-input') as HTMLInputElement;

    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(input, { target: { files: [badFile] } });
    expect(screen.getByRole('alert')).toHaveTextContent(/unsupported file format/i);
    expect(onImageSelect).not.toHaveBeenCalled();

    const goodFile = new File(['img'], 'sample.webp', { type: 'image/webp' });
    fireEvent.change(input, { target: { files: [goodFile] } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(onImageSelect).toHaveBeenCalledWith(goodFile);
  });
});
