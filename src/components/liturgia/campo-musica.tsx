'use client';

import { useState } from 'react';
import { Music } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { formatarHino, procurarHinos } from '@/lib/hinario';
import { cn } from '@/lib/utils';

interface Props {
    value: string;
    onChange: (valor: string) => void;
    /** Called when the value is final (suggestion picked or field left). */
    onCommit?: (valor: string) => void;
    placeholder?: string;
    className?: string;
}

/**
 * Music field with suggestions from the Novo Hinário: type "53" or "bíblia"
 * and pick "53 - Que Diz a Bíblia". Free text is still allowed.
 */
export function CampoMusica({ value, onChange, onCommit, placeholder, className }: Props) {
    const [aberto, setAberto] = useState(false);
    const [ativo, setAtivo] = useState(0);
    const sugestoes = aberto ? procurarHinos(value) : [];
    // Nothing to suggest if the field already holds exactly a hymn
    const mostrar = sugestoes.length > 0 && !sugestoes.some(([n, t]) => formatarHino(n, t) === value);

    const escolher = (n: number, t: string) => {
        const v = formatarHino(n, t);
        onChange(v);
        onCommit?.(v);
        setAberto(false);
    };

    return (
        <div className="relative">
            <Input
                value={value}
                onChange={(e) => { onChange(e.target.value); setAberto(true); setAtivo(0); }}
                onFocus={() => setAberto(true)}
                onBlur={(e) => { setAberto(false); onCommit?.(e.target.value); }}
                onKeyDown={(e) => {
                    if (!mostrar) return;
                    if (e.key === 'ArrowDown') { e.preventDefault(); setAtivo(a => Math.min(a + 1, sugestoes.length - 1)); }
                    else if (e.key === 'ArrowUp') { e.preventDefault(); setAtivo(a => Math.max(a - 1, 0)); }
                    else if (e.key === 'Enter') { e.preventDefault(); escolher(...sugestoes[ativo]); }
                    else if (e.key === 'Escape') setAberto(false);
                }}
                placeholder={placeholder ?? 'Número ou nome do hino...'}
                className={className}
                autoComplete="off"
            />
            {mostrar && (
                <ul className="absolute z-30 mt-1 w-full max-h-72 overflow-auto rounded-md border bg-popover shadow-lg py-1 text-sm">
                    {sugestoes.map(([n, t], i) => (
                        <li key={n}>
                            <button
                                type="button"
                                // mousedown so it fires before the input's blur
                                onMouseDown={(e) => { e.preventDefault(); escolher(n, t); }}
                                onMouseEnter={() => setAtivo(i)}
                                className={cn("w-full text-left px-3 py-1.5 flex items-center gap-2", i === ativo && "bg-accent")}
                            >
                                <Music className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                                <span className="font-mono text-xs text-muted-foreground w-8">{n}</span>
                                <span>{t}</span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
