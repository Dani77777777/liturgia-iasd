'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { addDays, addMonths, endOfMonth, endOfWeek, format, isSameMonth, isToday, startOfMonth, startOfWeek } from 'date-fns';
import { ChevronLeft, ChevronRight, FileDown, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { carregarCultos, CultoCompleto } from '@/lib/consultas';
import { dataParaBD, LOCALE, parseDataEvento } from '@/lib/datas';
import { pendencias } from '@/lib/participantes';
import { cn } from '@/lib/utils';

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** Month grid: each service coloured green when complete, amber when something is missing. */
export function CalendarioMensal({ igrejaId }: { igrejaId: number }) {
    const [mes, setMes] = useState(() => startOfMonth(new Date()));
    const [resultado, setResultado] = useState<{ chave: string; cultos: CultoCompleto[] } | null>(null);

    const inicio = startOfWeek(startOfMonth(mes), { weekStartsOn: 0 });
    const fim = endOfWeek(endOfMonth(mes), { weekStartsOn: 0 });
    const chave = `${igrejaId}-${dataParaBD(mes)}`;

    useEffect(() => {
        let ativo = true;
        carregarCultos(igrejaId, dataParaBD(inicio), dataParaBD(fim))
            .then(cultos => { if (ativo) setResultado({ chave, cultos }); })
            .catch(() => { if (ativo) setResultado({ chave, cultos: [] }); });
        return () => { ativo = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [chave]);

    const cultos = resultado?.chave === chave ? resultado.cultos : null;
    const dias: Date[] = [];
    for (let d = inicio; d <= fim; d = addDays(d, 1)) dias.push(d);

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <Button variant="outline" size="icon" onClick={() => setMes(m => addMonths(m, -1))} title="Mês anterior"><ChevronLeft className="h-4 w-4" /></Button>
                    <h2 className="text-xl font-bold capitalize w-48 text-center">{format(mes, "MMMM yyyy", { locale: LOCALE })}</h2>
                    <Button variant="outline" size="icon" onClick={() => setMes(m => addMonths(m, 1))} title="Mês seguinte"><ChevronRight className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="sm" onClick={() => setMes(startOfMonth(new Date()))}>Hoje</Button>
                    {!cultos && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                </div>
                <Button asChild variant="outline">
                    <Link href={`/share/mes/${format(mes, 'yyyy-MM')}?igreja=${igrejaId}`} target="_blank">
                        <FileDown className="mr-2 h-4 w-4" /> Exportar mês
                    </Link>
                </Button>
            </div>

            <div className="flex gap-4 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-green-500" /> Tudo preenchido</span>
                <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Falta preencher</span>
            </div>

            <div className="grid grid-cols-7 border rounded-lg overflow-hidden text-sm">
                {DIAS.map(d => (
                    <div key={d} className="bg-muted/50 px-2 py-1.5 text-center text-xs font-semibold uppercase text-muted-foreground border-b">{d}</div>
                ))}
                {dias.map(dia => {
                    const doDia = (cultos || []).filter(c => dataParaBD(parseDataEvento(c.evento.data)) === dataParaBD(dia));
                    return (
                        <div
                            key={dia.toISOString()}
                            className={cn(
                                "min-h-24 border-b border-r p-1.5 space-y-1",
                                !isSameMonth(dia, mes) && "bg-muted/20 text-muted-foreground",
                            )}
                        >
                            <div className={cn(
                                "text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full",
                                isToday(dia) && "bg-primary text-primary-foreground",
                            )}>
                                {format(dia, 'd')}
                            </div>
                            {doDia.map(c => {
                                const faltam = pendencias(c.escala, c.cargos).length;
                                return (
                                    <Link
                                        key={c.evento.id}
                                        href={`/liturgia/evento/${c.evento.id}/culto`}
                                        title={faltam ? `${faltam} por preencher` : 'Tudo preenchido'}
                                        className={cn(
                                            "block rounded px-1.5 py-1 text-xs leading-tight border-l-4 hover:opacity-80",
                                            faltam ? "bg-amber-50 border-amber-500 text-amber-900" : "bg-green-50 border-green-500 text-green-900",
                                        )}
                                    >
                                        {c.evento.hora && <span className="font-semibold">{c.evento.hora.slice(0, 5)} </span>}
                                        <span className="line-clamp-2">{c.evento.titulo}</span>
                                        {faltam > 0 && <span className="block text-[10px] opacity-80">{faltam} por preencher</span>}
                                    </Link>
                                );
                            })}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
