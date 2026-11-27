import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { ImagePlus, Upload, AlertCircle } from 'lucide-react';

const ACCEPTED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ACCEPTED_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

export function validateImageFile(file: File): string | null {
  const hasValidType = ACCEPTED_MIME_TYPES.has(file.type.toLowerCase());
  const hasValidExt = ACCEPTED_EXTENSIONS.test(file.name);
  if (!hasValidType && !hasValidExt) {
    return 'Unsupported file format. Please upload a JPG, JPEG, PNG, or WEBP image.';
  }
  return null;
}

interface DropzoneUploaderProps {
  onImageSelect: (file: File) => void;
}

export function DropzoneUploader({ onImageSelect }: DropzoneUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const validationError = validateImageFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    onImageSelect(file);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    handleFile(event.dataTransfer.files?.[0]);
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    handleFile(event.target.files?.[0]);
    event.target.value = '';
  };

  return (
    <div className="flex flex-1 items-center justify-center p-4 sm:p-8">
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload an image by clicking or dragging and dropping"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`group relative flex w-full max-w-xl cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition-all duration-150 sm:px-10 sm:py-20 ${
          isDragging
            ? 'border-indigo-400 bg-indigo-500/10 scale-[1.01]'
            : 'border-slate-700 bg-slate-900/60 hover:border-indigo-500/70 hover:bg-slate-900/90'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          onChange={handleInputChange}
          className="hidden"
          data-testid="file-input"
        />

        <div
          className={`mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border transition-colors ${
            isDragging
              ? 'border-indigo-400/50 bg-indigo-500/20 text-indigo-300'
              : 'border-slate-700 bg-slate-800/80 text-indigo-400 group-hover:border-indigo-500/40 group-hover:bg-indigo-500/15'
          }`}
        >
          {isDragging ? <Upload className="h-7 w-7" /> : <ImagePlus className="h-7 w-7" />}
        </div>

        <h2 className="text-lg font-semibold text-slate-100 sm:text-xl">
          {isDragging ? 'Drop your image to start cropping' : 'Upload an image to crop'}
        </h2>
        <p className="mt-2 max-w-sm text-sm text-slate-400">
          Drag and drop your photo here, or click to browse from your device.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {['JPG', 'JPEG', 'PNG', 'WEBP'].map((ext) => (
            <span
              key={ext}
              className="rounded-md border border-slate-700/80 bg-slate-800/70 px-2.5 py-0.5 text-xs font-medium tracking-wide text-slate-300"
            >
              {ext}
            </span>
          ))}
        </div>

        <span className="mt-7 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-colors group-hover:bg-indigo-500">
          <Upload className="h-4 w-4" />
          Choose Image
        </span>

        {error && (
          <div
            role="alert"
            onClick={(e) => e.stopPropagation()}
            className="mt-6 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-left text-xs text-rose-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </div>
  );
}
