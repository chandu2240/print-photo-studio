import {useEffect, useRef, useState} from 'react';

interface UndoRedoActions {
    canUndo: boolean;
    canRedo: boolean;
    record: () => void;
    undo: () => void;
    redo: () => void;
    reset: () => void;
}

export function useUndoRedo<T>(
    value: T,
    restore: (snapshot: T) => void,
): UndoRedoActions {
    const valueRef = useRef(value);
    const pastRef = useRef<T[]>([]);
    const futureRef = useRef<T[]>([]);
    const lastEditAtRef = useRef(0);
    const [, refresh] = useState(0);

    valueRef.current = value;

    const record = () => {
        const now = Date.now();
        if (now - lastEditAtRef.current >= 500) {
            pastRef.current.push(valueRef.current);
            if (pastRef.current.length > 100) pastRef.current.shift();
        }
        lastEditAtRef.current = now;
        futureRef.current = [];
        refresh((version) => version + 1);
    };

    const undo = () => {
        const snapshot = pastRef.current.pop();
        if (!snapshot) return;
        futureRef.current.push(valueRef.current);
        restore(snapshot);
        refresh((version) => version + 1);
    };

    const redo = () => {
        const snapshot = futureRef.current.pop();
        if (!snapshot) return;
        pastRef.current.push(valueRef.current);
        restore(snapshot);
        refresh((version) => version + 1);
    };

    const reset = () => {
        pastRef.current = [];
        futureRef.current = [];
        lastEditAtRef.current = 0;
        refresh((version) => version + 1);
    };

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (!(event.ctrlKey || event.metaKey)) return;
            const target = event.target;
            if (
                target instanceof HTMLElement &&
                (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
            ) {
                return;
            }

            const key = event.key.toLowerCase();
            if ((key === 'z' && event.shiftKey) || key === 'y') {
                if (!futureRef.current.length) return;
                event.preventDefault();
                redo();
            } else if (key === 'z') {
                if (!pastRef.current.length) return;
                event.preventDefault();
                undo();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    });

    return {
        canUndo: pastRef.current.length > 0,
        canRedo: futureRef.current.length > 0,
        record,
        undo,
        redo,
        reset,
    };
}
