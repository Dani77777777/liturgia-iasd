'use client';

import { CAMPO } from '@/components/escala/estilo';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const NOMES: Record<string, string> = {
    '#ef4444': 'Vermelho', '#f97316': 'Laranja', '#eab308': 'Amarelo', '#22c55e': 'Verde', '#14b8a6': 'Verde-água', '#3b82f6': 'Azul',
    '#6366f1': 'Anil', '#a855f7': 'Roxo', '#ec4899': 'Cor-de-rosa', '#6b7280': 'Cinzento', '#000000': 'Preto', '#ffffff': 'Branco',
    '#111827': 'Quase preto', '#0b1f3a': 'Azul-escuro', '#0f2e22': 'Verde-escuro', '#f8fafc': 'Branco suave',
    '#facc15': 'Amarelo vivo', '#38bdf8': 'Azul-claro', '#86efac': 'Verde-claro', '#2563eb': 'Azul forte',
};
const CORES = ['#ef4444', '#f97316', '#eab308', '#22c55e', '#14b8a6', '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#6b7280', '#000000', '#ffffff'];

/** Colour swatches + native picker + code. The name of the chosen colour is always written. */
export function ColorPicker({ titulo, value, onChange, cores = CORES }: { titulo: string; value: string; onChange: (cor: string) => void; cores?: string[] }) {
    return (
        <fieldset className="min-w-0 space-y-3">
            <legend className="mb-2 font-bold">{titulo}: <span className="font-normal">{NOMES[value.toLowerCase()] ?? 'outra cor'}</span></legend>
            <div className="flex flex-wrap gap-3">
                {cores.map(cor => {
                    const ligada = value.toLowerCase() === cor;
                    return (
                        <button key={cor} type="button" aria-label={NOMES[cor] ?? cor} aria-pressed={ligada} onClick={() => onChange(cor)}
                            className={cn('size-12 cursor-pointer rounded-full border-2 border-input outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60', ligada && 'ring-4 ring-primary ring-offset-2')}
                            style={{ backgroundColor: cor }} />
                    );
                })}
            </div>
            <div className="flex flex-wrap gap-3">
                <Input type="color" aria-label={`${titulo}: escolher outra cor`} className="h-14 w-20 cursor-pointer p-1" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#808080'} onChange={e => onChange(e.target.value)} />
                <Input aria-label={`${titulo}: código da cor`} value={value} onChange={e => onChange(e.target.value)} placeholder="#000000" className={cn(CAMPO, 'w-auto min-w-0 flex-1 basis-32')} />
            </div>
        </fieldset>
    );
}
