'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { Copy, Loader2, Printer } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { carregarCultos, CultoCompleto } from '@/lib/consultas';
import { dataParaBD, formatarDataEvento, LOCALE } from '@/lib/datas';
import { equipaPorFuncao, nomesDaFuncao } from '@/lib/escala';
import { nomesDoItem } from '@/lib/participantes';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';

/** Role names used in the month, in the order they first appear. */
function funcoesDoMes(cultos: CultoCompleto[]) {
    const vistas = new Map<number, string>();
    for (const c of cultos) for (const cargo of c.cargos) {
        if (cargo.funcao && !vistas.has(cargo.funcao_id)) vistas.set(cargo.funcao_id, cargo.funcao.nome);
    }
    return [...vistas.entries()].map(([id, nome]) => ({ id, nome }));
}

function linhaItem(c: CultoCompleto, i: CultoCompleto['escala'][number]) {
    return [i.titulo, nomesDoItem(i, c.cargos).join(', '), i.musica].filter(Boolean).join(' — ');
}

function textoWhatsApp(titulo: string, cultos: CultoCompleto[], comOrdem: boolean) {
    const blocos = cultos.map(c => {
        const linhas = [`*${formatarDataEvento(c.evento.data)}${c.evento.hora ? ` · ${c.evento.hora.slice(0, 5)}` : ''}* — ${c.evento.titulo}`];
        for (const f of equipaPorFuncao(c.cargos)) linhas.push(`${f.nome}: ${f.nomes.join(', ') || '—'}`);
        if (comOrdem) {
            let n = 0;
            for (const i of c.escala) {
                if (i.tipo === 'seccao') linhas.push(`_${i.titulo}_`);
                else linhas.push(`${++n}. ${linhaItem(c, i)}`);
            }
        }
        return linhas.join('\n');
    });
    return [`*${titulo}*`, ...blocos].join('\n\n');
}

function ExportarMes() {
    const params = useParams();
    const pesquisa = useSearchParams();
    const mes = String(params?.mes ?? '');
    const igrejaId = Number(pesquisa.get('igreja'));

    const [cultos, setCultos] = useState<CultoCompleto[] | null>(null);
    const [igreja, setIgreja] = useState<string | null>(null);
    const [comOrdem, setComOrdem] = useState(false);

    const [ano, m] = mes.split('-').map(Number);
    const valido = !!ano && !!m && !!igrejaId;
    const inicio = valido ? new Date(ano, m - 1, 1) : new Date();
    const fim = valido ? new Date(ano, m, 0) : new Date();
    const nomeMes = format(inicio, "MMMM 'de' yyyy", { locale: LOCALE });

    useEffect(() => {
        if (!valido) return;
        carregarCultos(igrejaId, dataParaBD(inicio), dataParaBD(fim)).then(setCultos).catch(() => setCultos([]));
        supabase.from('dbIgrejas').select('local').eq('id', igrejaId).maybeSingle().then(({ data }) => setIgreja(data?.local ?? null));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [mes, igrejaId]);

    if (!valido) return <div className="p-10 text-center">Endereço inválido.</div>;
    if (!cultos) return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin h-8 w-8 text-zinc-500" /></div>;

    const titulo = `Escalas — ${nomeMes}${igreja ? ` (${igreja})` : ''}`;
    const funcoes = funcoesDoMes(cultos);

    const copiar = async () => {
        await navigator.clipboard.writeText(textoWhatsApp(titulo, cultos, comOrdem));
        toast.success('Copiado. Cole no WhatsApp.');
    };

    return (
        <div className="min-h-screen bg-white text-zinc-900 p-6 max-w-6xl mx-auto">
            <style>{`@page { size: A4 landscape; margin: 12mm; }`}</style>

            <div className="print:hidden mb-6 flex flex-wrap justify-end items-center gap-3 border-b pb-3">
                <div className="flex items-center gap-2 mr-auto">
                    <Switch id="ordem" checked={comOrdem} onCheckedChange={setComOrdem} />
                    <Label htmlFor="ordem">Incluir a ordem de cada culto</Label>
                </div>
                <Button variant="outline" size="sm" onClick={copiar}><Copy className="h-4 w-4 mr-2" /> Copiar para WhatsApp</Button>
                <Button size="sm" onClick={() => window.print()}><Printer className="h-4 w-4 mr-2" /> Imprimir / PDF</Button>
            </div>

            <h1 className="text-2xl font-bold mb-4 first-letter:uppercase">{titulo}</h1>

            {cultos.length === 0 ? (
                <p className="text-zinc-500">Não há cultos neste mês.</p>
            ) : (
                <table className="w-full border-collapse text-sm">
                    <thead>
                        <tr className="bg-zinc-100">
                            <th className="border border-zinc-300 px-2 py-1.5 text-left">Data</th>
                            <th className="border border-zinc-300 px-2 py-1.5 text-left">Culto</th>
                            {funcoes.map(f => <th key={f.id} className="border border-zinc-300 px-2 py-1.5 text-left">{f.nome}</th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {cultos.map(c => (
                            <tr key={c.evento.id} className="break-inside-avoid">
                                <td className="border border-zinc-300 px-2 py-1.5 whitespace-nowrap">
                                    {formatarDataEvento(c.evento.data, "EEE d/MM")}{c.evento.hora && ` ${c.evento.hora.slice(0, 5)}`}
                                </td>
                                <td className="border border-zinc-300 px-2 py-1.5">{c.evento.titulo}</td>
                                {funcoes.map(f => {
                                    const temLugar = c.cargos.some(x => x.funcao_id === f.id);
                                    return <td key={f.id} className="border border-zinc-300 px-2 py-1.5">{temLugar ? (nomesDaFuncao(c.cargos, f.id).join(', ') || '—') : ''}</td>;
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}

            {comOrdem && cultos.map(c => (
                <section key={c.evento.id} className="mt-8 break-inside-avoid">
                    <h2 className="font-bold border-b-2 border-zinc-900 mb-2">
                        {formatarDataEvento(c.evento.data)}{c.evento.hora && ` · ${c.evento.hora.slice(0, 5)}`} — {c.evento.titulo}
                    </h2>
                    <ol className="text-sm space-y-0.5">
                        {c.escala.map(i => i.tipo === 'seccao'
                            ? <li key={i.id} className="block font-semibold uppercase text-xs pt-2 text-zinc-500">{i.titulo}</li>
                            : <li key={i.id} className="ml-5 list-decimal">{linhaItem(c, i)}</li>)}
                    </ol>
                </section>
            ))}

            <p className="mt-8 text-xs text-zinc-400 print:mt-4">Gerado em {new Date().toLocaleDateString('pt-PT')}</p>
        </div>
    );
}

export default function ExportarMesPage() {
    return (
        <Suspense fallback={<div className="p-10 text-center">A carregar...</div>}>
            <ExportarMes />
        </Suspense>
    );
}
