'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { LiturgiaModelo } from '@/types/database';
import { criarCultosEmFalta } from '@/lib/cultos';
import { formatarDataEvento } from '@/lib/datas';
import { avisoErro, avisoFeito, BOTAO, CAMPO, mensagemErro } from '@/components/escala/estilo';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Creates the services of the Saturdays that don't have any. */
export function CriarCultos({ igrejaId, sabados, onCriado }: { igrejaId: number; sabados: string[]; onCriado: () => Promise<void> }) {
    const [aberto, setAberto] = useState(false);
    const [modelos, setModelos] = useState<LiturgiaModelo[] | null>(null);
    const [modeloId, setModeloId] = useState('');
    const [hora, setHora] = useState('');
    const [aCriar, setACriar] = useState(false);

    useEffect(() => {
        if (!aberto) return;
        let ativo = true;
        supabase.from('dbLiturgiaModelos').select('*, cargos:dbModeloCargos(*)').eq('igreja_id', igrejaId).order('nome').then(({ data, error }) => {
            if (!ativo) return;
            if (error) avisoErro('Não foi possível carregar os modelos. Verifica a ligação à internet e tenta outra vez.');
            setModelos(data ?? []);
            if (data?.length === 1) setModeloId(String(data[0].id));
        });
        return () => { ativo = false; };
    }, [aberto, igrejaId]);

    const criar = async () => {
        const modelo = modelos?.find(m => String(m.id) === modeloId);
        if (!modelo) return avisoErro('Escolhe primeiro o tipo de culto.');
        setACriar(true);
        try {
            const { criados, semEquipa } = await criarCultosEmFalta({ igrejaId, modelo, datas: sabados, hora });
            if (semEquipa) avisoErro('Os cultos foram criados, mas sem os lugares da equipa. Podes marcar as pessoas aqui na mesma.');
            else avisoFeito(criados === 0 ? 'Estes sábados já tinham culto.' : criados === 1 ? 'Foi criado 1 culto.' : `Foram criados ${criados} cultos.`);
        } catch (e) {
            console.error(e);
            avisoErro(mensagemErro(e));
        }
        await onCriado();
        setACriar(false);
    };

    const quantos = sabados.length;
    return (
        <section id="criar-cultos" className="scroll-mt-28 space-y-4 rounded-xl border-2 border-amber-600 bg-amber-50 p-4 sm:p-6">
            <h2 className="text-2xl font-bold">{quantos === 1 ? 'Falta 1 sábado' : `Faltam ${quantos} sábados`}</h2>
            <p>
                {quantos === 1 ? 'Ainda não tem culto criado: ' : 'Ainda não têm culto criado: '}
                {sabados.map(d => formatarDataEvento(d, "d 'de' MMMM")).join(', ')}.
            </p>
            {!aberto ? (
                <Button className={cn(BOTAO, 'w-full sm:w-auto')} onClick={() => setAberto(true)}>Criar os cultos</Button>
            ) : modelos === null ? (
                <Loader2 className="h-8 w-8 animate-spin" aria-label="A carregar" />
            ) : modelos.length === 0 ? (
                <p>Primeiro é preciso um modelo de culto. <Link className="font-bold underline" href="/liturgia/modelos/criar">Criar um modelo</Link></p>
            ) : (
                <form className="grid gap-4 sm:grid-cols-[1fr_12rem]" onSubmit={e => { e.preventDefault(); criar(); }}>
                    <label className="block font-bold">
                        Tipo de culto
                        <select className={cn(CAMPO, 'mt-1 font-normal')} value={modeloId} onChange={e => setModeloId(e.target.value)} required>
                            <option value="">Escolher…</option>
                            {modelos.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
                        </select>
                    </label>
                    <label className="block font-bold">
                        Hora de início
                        <input type="time" className={cn(CAMPO, 'mt-1 font-normal')} value={hora} onChange={e => setHora(e.target.value)} />
                    </label>
                    <Button type="submit" className={cn(BOTAO, 'sm:col-span-2 sm:w-fit')} disabled={aCriar}>
                        {aCriar && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
                        {aCriar ? 'A criar…' : quantos === 1 ? 'Criar 1 culto' : `Criar ${quantos} cultos`}
                    </Button>
                </form>
            )}
        </section>
    );
}
