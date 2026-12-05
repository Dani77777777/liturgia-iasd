'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { MembroResumo } from '@/types/database';

/** Members of one church, sorted by name. Bump `versao` to fetch them again. */
export function useMembros(igrejaId: number | null | undefined, versao = 0) {
    const [resultado, setResultado] = useState<{ igrejaId: number; membros: MembroResumo[] } | null>(null);

    useEffect(() => {
        if (!igrejaId) return;
        supabase
            .from('dbMembros')
            .select('id, nome')
            .eq('id_igreja', igrejaId)
            .order('nome')
            .then(({ data }) => {
                const membros = (data || []).sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
                setResultado({ igrejaId, membros });
            });
    }, [igrejaId, versao]);

    // Never show another church's members while the new list loads.
    return resultado && resultado.igrejaId === igrejaId ? resultado.membros : [];
}
