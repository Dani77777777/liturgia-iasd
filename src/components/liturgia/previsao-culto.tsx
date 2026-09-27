'use client';

import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import { EscalaItem, Evento } from '@/types/database';
import { previsaoCulto } from '@/lib/escala';
import { horaCurta } from '@/lib/datas';
import { cn } from '@/lib/utils';

/**
 * Expected end of the service. Renders nothing unless every item has a
 * duration or fixed end time.
 */
export function PrevisaoCultoBadge({ escala, evento, className }: { escala: EscalaItem[]; evento: Evento; className?: string }) {
    const [agora, setAgora] = useState(() => new Date());
    useEffect(() => {
        const t = setInterval(() => setAgora(new Date()), 15000);
        return () => clearInterval(t);
    }, []);

    const previsao = previsaoCulto(escala, evento, agora);
    if (!previsao) return null;

    const { fimPrevisto, fimPlaneado, atrasoMin } = previsao;
    const atrasado = atrasoMin !== null && atrasoMin > 0;
    const adiantado = atrasoMin !== null && atrasoMin < 0;

    return (
        <div className={cn("inline-flex items-center gap-3 rounded-lg border px-3 py-2 text-sm bg-muted/30", className)}>
            <Timer className="h-4 w-4 text-muted-foreground" />
            <span>Fim previsto: <strong>{horaCurta(fimPrevisto)}</strong></span>
            {fimPlaneado && atrasoMin !== null && (
                <span className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-semibold",
                    atrasado ? "bg-red-100 text-red-700" : adiantado ? "bg-green-100 text-green-700" : "bg-muted text-muted-foreground"
                )}>
                    {atrasoMin === 0 ? 'a horas' : `${atrasoMin > 0 ? '+' : ''}${atrasoMin} min`}
                </span>
            )}
        </div>
    );
}
