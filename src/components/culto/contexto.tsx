'use client';

import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { usePermissoes } from '@/components/auth-provider';
import { Aviso } from '@/components/protecao';
import { useEvento } from '@/hooks/use-evento';
import { useMembros } from '@/hooks/use-membros';
import { Permissoes } from '@/lib/acessos';
import { carregarEquipas, funcoesDaIgreja } from '@/lib/consultas';
import { CultoEquipa, diaDoCulto, funcoesDaEscala, funcoesPedidas } from '@/lib/escala-geral';
import { Grupo, gruposDoCulto } from '@/lib/linhas';
import { EscalaItem, Evento, EventoCargo, Funcao, MembroResumo } from '@/types/database';

interface Culto {
    evento: Evento;
    escala: EscalaItem[];
    cargos: EventoCargo[];
    grupos: Grupo[];
    /** Roles of this service: the ones in its team and the ones the schedule asks for. */
    funcoes: Funcao[];
    membros: MembroResumo[];
    permissoes: Permissoes;
    setEscala: (escala: EscalaItem[]) => void;
    /** Read everything again after a change. */
    recarregar: () => Promise<void>;
}

const CultoContext = createContext<Culto | null>(null);

/** The service that is open. Only inside /liturgia/evento/[id]/culto. */
export function useCulto(): Culto {
    const culto = useContext(CultoContext);
    if (!culto) throw new Error('useCulto outside of CultoProvider');
    return culto;
}

/** Loads a service once for all its screens (list, moment, role...) and keeps it live. */
export function CultoProvider({ id, children }: { id: string; children: ReactNode }) {
    const { evento, escala, cargos, loading, refetch, setEscala } = useEvento(id);
    const igrejaId = evento?.igreja_id;
    const dia = evento?.data.slice(0, 10);
    const membros = useMembros(igrejaId);
    const permissoes = usePermissoes(igrejaId); // of this service's church, not the one chosen at the top
    const [extra, setExtra] = useState<{ chave: string; funcoes: Funcao[]; doDia: CultoEquipa[] } | null>(null);
    const chave = `${igrejaId}|${dia}`;

    // Without these the page still works: it only shows the roles already in the team.
    useEffect(() => {
        if (!igrejaId || !dia) return;
        let ativo = true;
        Promise.all([funcoesDaIgreja(igrejaId), carregarEquipas(igrejaId, dia, dia)])
            .then(([funcoes, doDia]) => { if (ativo) setExtra({ chave: `${igrejaId}|${dia}`, funcoes, doDia }); })
            .catch(e => {
                console.error('Erro ao carregar as funções:', e);
                if (ativo) setExtra({ chave: `${igrejaId}|${dia}`, funcoes: [], doDia: [] });
            });
        return () => { ativo = false; };
    }, [igrejaId, dia]);

    const valor = useMemo<Culto | null>(() => {
        if (!evento || extra?.chave !== chave) return null;
        const este = { evento, cargos };
        const outros = extra.doDia.filter(c => c.evento.id !== evento.id && diaDoCulto(c) === dia);
        const pedidas = funcoesPedidas(este, [este, ...outros], funcoesDaEscala(extra.funcoes));
        const funcoes = new Map(pedidas.map(f => [f.id, f]));
        for (const c of cargos) if (c.funcao) funcoes.set(c.funcao_id, c.funcao);
        return {
            evento, escala, cargos, membros, permissoes, setEscala, recarregar: refetch,
            grupos: gruposDoCulto(escala, cargos, pedidas),
            funcoes: [...funcoes.values()],
        };
    }, [evento, escala, cargos, membros, permissoes, setEscala, refetch, extra, chave, dia]);

    if (!loading && !evento) {
        return (
            <Aviso titulo="Não foi possível abrir este culto">
                <p className="text-muted-foreground">Pode ter sido apagado. Se não foi, verifica a ligação à internet e tenta outra vez.</p>
            </Aviso>
        );
    }
    if (evento && !permissoes.papel) return <Aviso titulo="Não tens acesso à igreja deste culto" />;
    if (loading || !valor) return <Loader2 className="mx-auto my-20 size-8 animate-spin" aria-label="A carregar" />;
    return <CultoContext.Provider value={valor}>{children}</CultoContext.Provider>;
}
