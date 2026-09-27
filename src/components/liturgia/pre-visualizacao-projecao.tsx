'use client';

import { useState } from 'react';
import { ChevronDown, MonitorPlay } from 'lucide-react';
import { Button } from '@/components/ui/button';

const LARGURA = 1280; // the projection is rendered at this size and scaled down
const ESCALA = 0.25;

/**
 * Live thumbnail of the platform screen, so the operator sees exactly what the
 * people up front see (countdown, current item, messages) without turning round.
 */
export function PreVisualizacaoProjecao({ eventoId }: { eventoId: number | string }) {
    const [aberta, setAberta] = useState(false);

    if (!aberta) {
        return (
            <Button variant="outline" size="sm" className="fixed bottom-24 right-4 z-40 shadow-md bg-background print:hidden" onClick={() => setAberta(true)}>
                <MonitorPlay className="h-4 w-4 mr-2" /> Ver projeção
            </Button>
        );
    }

    return (
        <div className="fixed bottom-24 right-4 z-40 rounded-lg border bg-background shadow-xl overflow-hidden print:hidden">
            <div className="flex items-center justify-between px-2 py-1 border-b text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><MonitorPlay className="h-3 w-3" /> Projeção (tribuna)</span>
                <button type="button" onClick={() => setAberta(false)} title="Esconder" className="p-0.5 hover:text-foreground">
                    <ChevronDown className="h-4 w-4" />
                </button>
            </div>
            <div style={{ width: LARGURA * ESCALA, height: LARGURA * ESCALA * 9 / 16 }} className="overflow-hidden bg-black">
                <iframe
                    src={`/present/${eventoId}`}
                    title="Pré-visualização da projeção"
                    className="pointer-events-none origin-top-left border-0"
                    style={{ width: LARGURA, height: LARGURA * 9 / 16, transform: `scale(${ESCALA})` }}
                />
            </div>
        </div>
    );
}
