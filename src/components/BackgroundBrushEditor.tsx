import {useEffect, useRef, useState, type PointerEvent} from 'react';
import type {BackgroundBrushStroke} from '../types/cropper';
import {createBackgroundRemovedImage} from '../utils/imageBackground';

interface BackgroundBrushEditorProps {
    imageSrc: string;
    strokes: BackgroundBrushStroke[];
    mode: BackgroundBrushStroke['mode'];
    radius: number;
    zoom: number;
    tolerance: number;
    edgeSoftness: number;
    onAddStroke: (stroke: BackgroundBrushStroke) => void;
    onClear: () => void;
}

export function BackgroundBrushEditor({
    imageSrc,
    strokes,
    mode,
    radius,
    zoom,
    tolerance,
    edgeSoftness,
    onAddStroke,
    onClear,
}: BackgroundBrushEditorProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const imageRef = useRef<HTMLImageElement | null>(null);
    const activeStrokeRef = useRef<BackgroundBrushStroke | null>(null);
    const [activeStroke, setActiveStroke] = useState<BackgroundBrushStroke | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [imageLoaded, setImageLoaded] = useState(false);

    useEffect(() => {
        let cancelled = false;
        let previewUrl: string | null = null;
        setImageLoaded(false);
        setLoadError(null);
        createBackgroundRemovedImage(imageSrc, tolerance, edgeSoftness, strokes)
            .then((url) => {
                previewUrl = url;
                if (cancelled) {
                    URL.revokeObjectURL(url);
                    return;
                }
                const image = new Image();
                image.onload = () => {
                    if (cancelled) return;
                    imageRef.current = image;
                    const canvas = canvasRef.current;
                    if (canvas) {
                        canvas.width = image.naturalWidth;
                        canvas.height = image.naturalHeight;
                    }
                    setImageLoaded(true);
                };
                image.onerror = () => {
                    if (!cancelled) setLoadError('Unable to load the background preview.');
                };
                image.src = url;
            })
            .catch((error: unknown) => {
                if (!cancelled) {
                    setLoadError(error instanceof Error ? error.message : 'Unable to process the background preview.');
                }
            });
        return () => {
            cancelled = true;
            imageRef.current = null;
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [imageSrc, strokes, tolerance, edgeSoftness]);

    useEffect(() => {
        const canvas = canvasRef.current;
        const image = imageRef.current;
        const context = canvas?.getContext('2d');
        if (!canvas || !image || !context) return;

        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0);
        for (const stroke of activeStroke ? [activeStroke] : []) {
            if (stroke.points.length === 0) continue;
            context.save();
            context.strokeStyle = stroke.mode === 'remove' ? '#fb7185' : '#34d399';
            context.fillStyle = stroke.mode === 'remove' ? 'rgba(251, 113, 133, 0.32)' : 'rgba(52, 211, 153, 0.32)';
            context.lineWidth = Math.max(2, stroke.radius * canvas.width * 2);
            context.lineCap = 'round';
            context.lineJoin = 'round';
            context.beginPath();
            context.moveTo(stroke.points[0].x * canvas.width, stroke.points[0].y * canvas.height);
            for (const point of stroke.points.slice(1)) {
                context.lineTo(point.x * canvas.width, point.y * canvas.height);
            }
            if (stroke.points.length === 1) {
                context.arc(
                    stroke.points[0].x * canvas.width,
                    stroke.points[0].y * canvas.height,
                    stroke.radius * canvas.width,
                    0,
                    Math.PI * 2,
                );
                context.fill();
            } else {
                context.stroke();
            }
            context.restore();
        }
    }, [activeStroke, imageLoaded]);

    const getNormalizedPoint = (event: PointerEvent<HTMLCanvasElement>) => {
        const rect = event.currentTarget.getBoundingClientRect();
        return {
            x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
            y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
        };
    };

    const startStroke = (event: PointerEvent<HTMLCanvasElement>) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        const stroke: BackgroundBrushStroke = {
            mode,
            radius,
            points: [getNormalizedPoint(event)],
        };
        activeStrokeRef.current = stroke;
        setActiveStroke(stroke);
    };

    const extendStroke = (event: PointerEvent<HTMLCanvasElement>) => {
        const stroke = activeStrokeRef.current;
        if (!stroke) return;
        const nextStroke = {...stroke, points: [...stroke.points, getNormalizedPoint(event)]};
        activeStrokeRef.current = nextStroke;
        setActiveStroke(nextStroke);
    };

    const finishStroke = (event: PointerEvent<HTMLCanvasElement>) => {
        const stroke = activeStrokeRef.current;
        if (!stroke) return;
        activeStrokeRef.current = null;
        setActiveStroke(null);
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
        onAddStroke(stroke);
    };

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                <span>Paint over areas to {mode === 'remove' ? 'remove' : 'restore'}.</span>
                <button
                    type="button"
                    onClick={onClear}
                    disabled={strokes.length === 0}
                    className="text-indigo-300 hover:text-indigo-200 disabled:cursor-not-allowed disabled:opacity-40"
                >
                    Clear brush strokes
                </button>
            </div>
            <div className="max-h-[60vh] overflow-auto rounded-lg border border-slate-700 bg-[linear-gradient(45deg,#1e293b_25%,transparent_25%),linear-gradient(-45deg,#1e293b_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#1e293b_75%),linear-gradient(-45deg,transparent_75%,#1e293b_75%)] bg-[length:16px_16px]">
                <div className="mx-auto" style={{width: `${zoom * 100}%`}}>
                    <canvas
                        ref={canvasRef}
                        aria-label="Photo background brush editor"
                        className={`block h-auto w-full touch-none ${
                            loadError || !imageLoaded ? 'hidden' : 'cursor-crosshair'
                        }`}
                        onPointerDown={startStroke}
                        onPointerMove={extendStroke}
                        onPointerUp={finishStroke}
                        onPointerCancel={finishStroke}
                    />
                </div>
                {!imageLoaded && !loadError && (
                    <span className="self-center py-4 text-xs text-slate-400">Preparing background preview...</span>
                )}
            </div>
            {loadError && <p role="alert" className="text-xs text-rose-400">{loadError}</p>}
        </div>
    );
}
