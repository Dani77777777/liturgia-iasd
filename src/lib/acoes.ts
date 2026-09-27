import { supabase } from '@/lib/supabase';

/** PostgREST error codes meaning "the migration hasn't been run yet". */
const FUNCAO_EM_FALTA = 'PGRST202';

/**
 * Put `itemId` on air (or stop everything with null). Uses the atomic
 * `definir_item_atual` RPC; falls back to the old two-step update when the
 * migration hasn't been applied yet.
 */
export async function definirItemAtual(eventoId: number, itemId: number | null): Promise<void> {
    const { error } = await supabase.rpc('definir_item_atual', { p_evento_id: eventoId, p_item_id: itemId });
    if (!error) return;
    if (error.code !== FUNCAO_EM_FALTA) throw error;

    const { error: e1 } = await supabase
        .from('dbEscalas')
        .update({ status: 'concluido' })
        .eq('evento_id', eventoId)
        .eq('status', 'atual');
    if (e1) throw e1;

    if (itemId) {
        const { error: e2 } = await supabase
            .from('dbEscalas')
            .update({ status: 'atual', hora_inicio: new Date().toISOString() })
            .eq('id', itemId);
        if (e2) throw e2;
    }
}

/** Postgres "undefined column/table" — the migration hasn't been run. */
export function faltaMigracao(error: { code?: string } | null | undefined): boolean {
    return !!error && ['42703', '42P01', 'PGRST204', 'PGRST205', FUNCAO_EM_FALTA].includes(error.code ?? '');
}

export const MSG_MIGRACAO = 'Esta funcionalidade precisa da atualização da base de dados (supabase/migrations/20260927_melhorias_liturgia.sql).';
