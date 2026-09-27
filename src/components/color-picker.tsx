'use client';

import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const CORES = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#6b7280', '#000000', '#ffffff'];

/** Colour swatches + native picker + hex field. */
export function ColorPicker({ value, onChange, cores = CORES }: { value: string; onChange: (cor: string) => void; cores?: string[] }) {
    return (
        <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
                {cores.map(cor => (
                    <button
                        key={cor}
                        type="button"
                        title={cor}
                        onClick={() => onChange(cor)}
                        className={cn(
                            "h-7 w-7 rounded-full border shadow-sm transition-transform hover:scale-110",
                            value.toLowerCase() === cor && "ring-2 ring-offset-2 ring-primary"
                        )}
                        style={{ backgroundColor: cor }}
                    />
                ))}
            </div>
            <div className="flex gap-2">
                <Input type="color" className="w-12 h-9 p-1 cursor-pointer" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#808080'} onChange={e => onChange(e.target.value)} />
                <Input value={value} onChange={e => onChange(e.target.value)} placeholder="#000000" className="font-mono h-9" />
            </div>
        </div>
    );
}
