'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { faltaMigracao } from '@/lib/acoes';
import { carregarEquipas } from '@/lib/consultas';
import { formatarDataEvento } from '@/lib/datas';
import { nomesDaFuncao } from '@/lib/escala';
import { CultoEquipa, funcoesDaEscala, funcoesPedidas, quantosFaltam } from '@/lib/escala-geral';
import { limitesDoTrimestre, nomeTrimestre, trimestreValido } from '@/lib/trimestre';
import { Funcao } from '@/types/database';
import { FolhaEscala } from '@/components/share/folha-escala';

const textoFalta = (nomes: string[], faltam: number) =>
    !faltam ? '' : !nomes.length ? 'falta escolher' : faltam === 1 ? 'falta 1' : `faltam ${faltam}`;

function EscalaTrimestre() {
    const params = useParams();
    const trimestre = String(params?.trimestre ?? '');
    const igrejaId = Number(useSearchParams().get('igreja'));
    const valido = trimestreValido(trimestre) && !!igrejaId;

    const [dados, setDados] = useState<{ cultos: CultoEquipa[]; funcoes: Funcao[]; igreja: string | null } | null>(null);
    const [erro, setErro] = useState('');

    useEffect(() => {
        if (!valido) return;
        let ativo = true;
        const { desde, ate } = limitesDoTrimestre(trimestre);
        Promise.all([
            supabase.from('dbFuncoes').select('*').eq('igreja_id', igrejaId).eq('na_escala', true),
            carregarEquipas(igrejaId, desde, ate),
            supabase.from('dbIgrejas').select('local').eq('id', igrejaId).maybeSingle(),
        ]).then(([f, cultos, i]) => {
            if (f.error) throw f.error;
            if (ativo) setDados({ cultos, funcoes: funcoesDaEscala(f.data), igreja: i.data?.local ?? null });
        }).catch(e => {
            console.error('Erro ao carregar a escala:', e);
            if (ativo) setErro(faltaMigracao(e) ? 'A escala do trimestre ainda não está disponível nesta igreja.' : 'Não foi possível carregar a escala. Verifica a ligação à internet e abre esta página outra vez.');
        });
        return () => { ativo = false; };
    }, [trimestre, igrejaId, valido]);

    if (!valido) return <div className="p-10 text-center text-lg">Endereço inválido.</div>;
    if (erro) return <div className="p-10 text-center text-lg">{erro}</div>;
    if (!dados) return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin h-8 w-8 text-zinc-500" aria-label="A carregar" /></div>;

    const { funcoes, igreja } = dados;
    const pedidas = new Map(dados.cultos.map(c => [c.evento.id, funcoesPedidas(c, dados.cultos, funcoes)]));
    // Services with nothing from the schedule (e.g. a midweek one) would only be blank rows.
    const cultos = dados.cultos.filter(c => pedidas.get(c.evento.id)!.length > 0);
    const titulo = `Escala do ${nomeTrimestre(trimestre)}${igreja ? ` (${igreja})` : ''}`;

    const celula = (c: CultoEquipa, id: number) => {
        const funcao = pedidas.get(c.evento.id)!.find(f => f.id === id);
        if (!funcao) return null;
        const nomes = nomesDaFuncao(c.cargos, id);
        const falta = textoFalta(nomes, quantosFaltam(c, funcao));
        return (
            <>
                {nomes.join(', ')}{nomes.length > 0 && falta && ' '}
                {falta && <span className="inline-block whitespace-nowrap rounded border-2 border-dashed border-amber-700 bg-amber-50 px-1.5 font-bold text-amber-950">{falta}</span>}
            </>
        );
    };

    const textoWhatsApp = () => [
        `*${titulo}*`,
        ...cultos.map(c => [
            `*${formatarDataEvento(c.evento.data)}${c.evento.hora ? ` · ${c.evento.hora.slice(0, 5)}` : ''}* — ${c.evento.titulo}`,
            ...pedidas.get(c.evento.id)!.map(f => {
                const nomes = nomesDaFuncao(c.cargos, f.id);
                const falta = textoFalta(nomes, quantosFaltam(c, f));
                return `${f.nome}: ${[nomes.join(', '), falta && `_${falta}_`].filter(Boolean).join(' ')}`;
            }),
        ].join('\n')),
    ].join('\n\n');

    return <FolhaEscala titulo={titulo} funcoes={funcoes} cultos={cultos} celula={celula} vazio="Ainda não há cultos neste trimestre." textoWhatsApp={textoWhatsApp} cartoes />;
}

export default function EscalaTrimestrePage() {
    return (
        <Suspense fallback={<div className="p-10 text-center text-lg">A carregar...</div>}>
            <EscalaTrimestre />
        </Suspense>
    );
}
