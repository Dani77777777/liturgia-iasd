'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { format } from 'date-fns';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { carregarCultos, CultoCompleto } from '@/lib/consultas';
import { dataParaBD, formatarDataEvento, LOCALE } from '@/lib/datas';
import { equipaPorFuncao, nomesDaFuncao } from '@/lib/escala';
import { nomesDoItem } from '@/lib/participantes';
import { FolhaEscala } from '@/components/share/folha-escala';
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

    return (
        <FolhaEscala
            titulo={titulo}
            funcoes={funcoesDoMes(cultos)}
            cultos={cultos}
            celula={(c, id) => (c.cargos.some(x => x.funcao_id === id) ? nomesDaFuncao(c.cargos, id).join(', ') || '—' : null)}
            vazio="Não há cultos neste mês."
            textoWhatsApp={() => textoWhatsApp(titulo, cultos, comOrdem)}
            opcoes={<>
                <Switch id="ordem" checked={comOrdem} onCheckedChange={setComOrdem} />
                <Label htmlFor="ordem">Incluir a ordem de cada culto</Label>
            </>}
        >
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
        </FolhaEscala>
    );
}

export default function ExportarMesPage() {
    return (
        <Suspense fallback={<div className="p-10 text-center">A carregar...</div>}>
            <ExportarMes />
        </Suspense>
    );
}
