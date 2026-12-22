import { supabase } from '@/lib/supabase';
import { EventoCargo, Funcao } from '@/types/database';
import { cargoPreenchido } from '@/lib/escala';
import { chavePessoa, CultoEquipa } from '@/lib/escala-geral';

/** A member, or the name of someone who isn't one. */
export type Pessoa = { id: number } | { nome: string };

/** Puts things back as they were. Throws when it isn't possible. */
export type Desfazer = () => Promise<void>;

const VAZIO = { pessoa_id: null, pessoa_nome: null, substituto_id: null, motivo_substitucao: null, confirmado: false };

const SEM_PERMISSAO = { code: '42501', message: 'Nothing changed: no permission, or the row is gone.' };

type Dados = Omit<typeof VAZIO, 'confirmado'> | Partial<EventoCargo>;

/** Fills a place only if it is still empty; false when someone else took it. */
async function ocupar(id: number, dados: Dados): Promise<boolean> {
    const { data, error } = await supabase.from('dbEventoCargos').update(dados).eq('id', id)
        .is('pessoa_id', null).is('pessoa_nome', null).select('id');
    if (error) throw error;
    return data.length > 0;
}

async function criarLugar(dados: Dados & { evento_id: number; funcao_id: number }): Promise<number> {
    const { data, error } = await supabase.from('dbEventoCargos').insert(dados).select('id').single();
    if (error) throw error;
    return data.id;
}

async function esvaziar(id: number) {
    const { data, error } = await supabase.from('dbEventoCargos').update(VAZIO).eq('id', id).select('id');
    if (error) throw error;
    if (!data.length) throw SEM_PERMISSAO;
}

async function apagarLugar(id: number) {
    const { data, error } = await supabase.from('dbEventoCargos').delete().eq('id', id).select('id');
    if (error) throw error;
    if (!data.length) throw SEM_PERMISSAO;
}

/** Assign someone: takes an empty place of that role, or creates one. */
export async function juntarPessoa(culto: CultoEquipa, funcaoId: number, pessoa: Pessoa): Promise<Desfazer> {
    const dados = {
        ...VAZIO,
        ...('id' in pessoa ? { pessoa_id: pessoa.id } : { pessoa_nome: pessoa.nome.trim() }),
        confirmado: true,
    };
    for (const lugar of culto.cargos) {
        if (lugar.funcao_id !== funcaoId || cargoPreenchido(lugar)) continue;
        if (await ocupar(lugar.id, dados)) return () => esvaziar(lugar.id);
    }
    const id = await criarLugar({ evento_id: culto.evento.id, funcao_id: funcaoId, ...dados });
    return () => apagarLugar(id);
}

/** Take someone out: deletes the place when the role has more than its minimum, else leaves it empty. */
export async function tirarPessoa(culto: CultoEquipa, funcao: Funcao, cargo: EventoCargo): Promise<Desfazer> {
    const antes = {
        pessoa_id: cargo.pessoa_id ?? null,
        pessoa_nome: cargo.pessoa_nome ?? null,
        substituto_id: cargo.substituto_id ?? null,
        motivo_substitucao: cargo.motivo_substitucao ?? null,
        confirmado: cargo.confirmado,
    };
    const repor = async () => { await criarLugar({ evento_id: culto.evento.id, funcao_id: funcao.id, ...antes }); };

    if (culto.cargos.filter(c => c.funcao_id === funcao.id).length > (funcao.minimo ?? 1)) {
        await apagarLugar(cargo.id);
        return repor;
    }
    await esvaziar(cargo.id);
    return async () => { if (!(await ocupar(cargo.id, antes))) await repor(); };
}

export const chaveDe = (p: Pessoa) => ('id' in p ? `m:${p.id}` : `e:${p.nome.trim()}`);

/** Someone else takes this place, without any substitution left from before. */
async function trocarPessoa(cargo: EventoCargo, pessoa: Pessoa): Promise<Desfazer> {
    const gravar = async (dados: Dados & { confirmado: boolean }) => {
        const { data, error } = await supabase.from('dbEventoCargos').update(dados).eq('id', cargo.id).select('id');
        if (error) throw error;
        if (!data.length) throw SEM_PERMISSAO;
    };
    await gravar({ ...VAZIO, ...('id' in pessoa ? { pessoa_id: pessoa.id } : { pessoa_nome: pessoa.nome.trim() }), confirmado: true });
    return () => gravar({
        pessoa_id: cargo.pessoa_id ?? null,
        pessoa_nome: cargo.pessoa_nome ?? null,
        substituto_id: cargo.substituto_id ?? null,
        motivo_substitucao: cargo.motivo_substitucao ?? null,
        confirmado: cargo.confirmado,
    });
}

/** Leaves exactly these people in a role, touching only the places that change. All or nothing. */
export async function mudarEquipa(culto: CultoEquipa, funcao: Funcao, pessoas: Pessoa[]): Promise<Desfazer> {
    const lugares = culto.cargos.filter(c => c.funcao_id === funcao.id && cargoPreenchido(c));
    const chaves = pessoas.map(chaveDe);
    const saem = lugares.filter(c => !chaves.includes(chavePessoa(c)!));
    const entram = pessoas.filter(p => !lugares.some(c => chavePessoa(c) === chaveDe(p)));
    const trocas = Math.min(saem.length, entram.length);

    const feitos: Desfazer[] = [];
    const desfazer = async () => { for (const d of feitos.splice(0).reverse()) await d(); };
    try {
        for (let i = 0; i < trocas; i++) feitos.push(await trocarPessoa(saem[i], entram[i]));
        for (const pessoa of entram.slice(trocas)) feitos.push(await juntarPessoa(culto, funcao.id, pessoa));
        let atual = culto;
        for (const cargo of saem.slice(trocas)) {
            const apaga = atual.cargos.filter(c => c.funcao_id === funcao.id).length > (funcao.minimo ?? 1);
            feitos.push(await tirarPessoa(atual, funcao, cargo));
            if (apaga) atual = { ...atual, cargos: atual.cargos.filter(c => c.id !== cargo.id) };
        }
    } catch (e) {
        await desfazer().catch(erro => console.error(erro));
        throw e;
    }
    return desfazer;
}
