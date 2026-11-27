import {useState, type ReactNode} from 'react';
import {ChevronDown} from 'lucide-react';

interface AccordionSectionProps {
    title: string;
    description?: string;
    defaultOpen?: boolean;
    children: ReactNode;
}

export function AccordionSection({
                                     title,
                                     description,
                                     defaultOpen = false,
                                     children,
                                 }: AccordionSectionProps) {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    const contentId = `accordion-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

    return (
        <section className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/40">
            <h2>
                <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={contentId}
                    onClick={() => setIsOpen((open) => !open)}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left hover:bg-slate-800/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500"
                >
          <span>
            <span className="block text-sm font-semibold text-slate-100">{title}</span>
              {description && <span className="mt-0.5 block text-xs text-slate-400">{description}</span>}
          </span>
                    <ChevronDown
                        aria-hidden="true"
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                </button>
            </h2>
            {isOpen && (
                <div id={contentId} className="border-t border-slate-800 p-3.5">
                    {children}
                </div>
            )}
        </section>
    );
}
