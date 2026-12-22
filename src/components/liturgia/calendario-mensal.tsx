'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { addDays, addMonths, endOfMonth, endOfWeek, format, isSameMonth, isToday, startOfMonth, startOfWeek } from 'date-fns';
import { Loader2 } from 'lucide-react';
import { usePermissoes } from '@/components/auth-provider';
import { BOTAO } from '@/components/escala/estilo';
import { Falta } from '@/components/simples/pecas';
import { Button } from '@/components/ui/button';
import { carregarCultos, CultoCompleto, funcoesDaIgreja } from '@/lib/consultas';
import { dataParaBD, formatarDataEvento, LOCALE, parseDataEvento } from '@/lib/datas';
import { faltasDoCulto } from '@/lib/linhas';
import { cn } from '@/lib/utils';
import { Funcao } from '@/types/database';

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** The month: a grid on a computer, a list on a phone (seven columns don't fit there with readable letters). */
export function CalendarioMensal({ igrejaId }: { igrejaId: number }) {
    const permissoes = usePermissoes(igrejaId);
    const [mes, setMes] = useState(() => startOfMonth(new Date()));
    const [resultado, setResultado] = useState<{ chave: string; cultos: CultoCompleto[]; funcoes: Funcao[]; erro?: boolean } | null>(null);
    const [tentativa, setTentativa] = useState(0);

    const inicio = startOfWeek(startOfMonth(mes), { weekStartsOn: 0 });
    const fim = endOfWeek(endOfMonth(mes), { weekStartsOn: 0 });
    const chave = `${igrejaId}-${dataParaBD(mes)}-${tentativa}`;

    useEffect(() => {
        let ativo = true;
        Promise.all([carregarCultos(igrejaId, dataParaBD(inicio), dataParaBD(fim)), funcoesDaIgreja(igrejaId)])
            .then(([cultos, funcoes]) => { if (ativo) setResultado({ chave, cultos, funcoes }); })
            .catch(e => { console.error(e); if (ativo) setResultado({ chave, cultos: [], funcoes: [], erro: true }); });
        return () => { ativo = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [chave]);

    const atual = resultado?.chave === chave ? resultado : null;
    const cultos = atual?.cultos ?? [];
    const dias: Date[] = [];
    for (let d = inicio; d <= fim; d = addDays(d, 1)) dias.push(d);

    const doMes = cultos.filter(c => isSameMonth(parseDataEvento(c.evento.data), mes));
    const estado = (c: CultoCompleto) => {
        const faltam = permissoes.abrirEditar && atual ? faltasDoCulto(c, cultos, atual.funcoes, permissoes).length : 0;
        return faltam > 0 && <Falta className="px-1.5 py-0.5 text-base">{faltam === 1 ? 'Falta 1' : `Faltam ${faltam}`}</Falta>;
    };

    return (
        <div className="space-y-5">
            <h2 className="flex items-center gap-3 text-2xl font-bold first-letter:uppercase" aria-live="polite">
                <span className="first-letter:uppercase">{format(mes, "MMMM 'de' yyyy", { locale: LOCALE })}</span>
                {!atual && <Loader2 className="size-6 animate-spin" aria-label="A carregar" />}
            </h2>
            <div className="flex flex-wrap gap-3">
                <Button variant="outline" className={BOTAO} onClick={() => setMes(m => addMonths(m, -1))}>Mês anterior</Button>
                <Button variant="outline" className={BOTAO} onClick={() => setMes(m => addMonths(m, 1))}>Mês seguinte</Button>
                <Button asChild variant="outline" className={BOTAO}>
                    <Link href={`/share/mes/${format(mes, 'yyyy-MM')}?igreja=${igrejaId}`} target="_blank">Enviar ou imprimir este mês</Link>
                </Button>
            </div>
            {atual?.erro && (
                <div className="space-y-3">
                    <p>Não foi possível ver este mês. Verifica a ligação à internet e tenta outra vez.</p>
                    <Button variant="outline" className={BOTAO} onClick={() => setTentativa(t => t + 1)}>Tentar outra vez</Button>
                </div>
            )}

            <ul className="space-y-3 md:hidden">
                {doMes.map(c => (
                    <li key={c.evento.id}>
                        <Link href={`/liturgia/evento/${c.evento.id}/culto`} className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl border-2 bg-card px-4 py-3 outline-none hover:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/60">
                            <span className="min-w-0 flex-1 basis-40 wrap-anywhere">
                                <b className="block first-letter:uppercase">{formatarDataEvento(c.evento.data, "EEEE, d")}</b>
                                <span className="block text-muted-foreground">{c.evento.titulo || 'Culto'}</span>
                            </span>
                            {estado(c)}
                        </Link>
                    </li>
                ))}
                {atual && !atual.erro && !doMes.length && <li className="rounded-xl bg-secondary px-4 py-4 text-foreground">Não há cultos neste mês.</li>}
            </ul>

            <div className="hidden grid-cols-7 overflow-hidden rounded-xl border-t border-l md:grid">
                {DIAS.map(d => <div key={d} className="border-r border-b bg-secondary px-2 py-2 text-center text-base font-bold text-foreground">{d}</div>)}
                {dias.map(dia => (
                    <div key={dia.toISOString()} className={cn('min-h-28 min-w-0 space-y-1.5 border-r border-b p-1.5', !isSameMonth(dia, mes) && 'bg-muted')}>
                        <p className={cn('text-base', isToday(dia) ? 'font-bold text-primary' : 'text-muted-foreground')}>{format(dia, 'd')}{isToday(dia) && ', hoje'}</p>
                        {cultos.filter(c => c.evento.data.slice(0, 10) === dataParaBD(dia)).map(c => (
                            <Link key={c.evento.id} href={`/liturgia/evento/${c.evento.id}/culto`}
                                className="block space-y-1 rounded-lg border-2 bg-card p-1.5 text-base leading-tight wrap-anywhere outline-none hover:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/60">
                                {c.evento.hora && <b className="block">{c.evento.hora.slice(0, 5)}</b>}
                                <span className="block">{c.evento.titulo || 'Culto'}</span>
                                {estado(c)}
                            </Link>
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
}
