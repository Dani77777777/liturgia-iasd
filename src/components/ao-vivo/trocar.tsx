'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ListaPessoas } from '@/components/culto/lista-pessoas';
import { ocupacoes } from '@/components/culto/ocupacoes';
import { OPCAO } from '@/components/culto/pergunta-hino';
import { CAMPO, mensagemErro } from '@/components/escala/estilo';
import { PRINCIPAL, SO_TEXTO } from '@/components/simples/pecas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Lugar, lugaresDoCulto } from '@/lib/ao-vivo';
import { Desfazer } from '@/lib/marcar';
import { guardarParticipantes, participantesDoItem } from '@/lib/participantes';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { EscalaItem, EventoCargo, MembroResumo } from '@/types/database';

/** Someone takes this place just for this service; `null` gives it back to who was chosen first. */
async function trocar(lugar: Lugar, por: MembroResumo | null, motivo: string, cargos: EventoCargo[]): Promise<Desfazer> {
  if ('cargo' in lugar) {
    const { cargo } = lugar;
    const gravar = async (campos: Partial<EventoCargo>) => {
      const { data, error } = await supabase.from('dbEventoCargos').update(campos).eq('id', cargo.id).select('id');
      if (error || !data.length) throw error ?? { code: '42501' };
    };
    await gravar(por ? { substituto_id: por.id, motivo_substitucao: motivo || null, confirmado: false } : { substituto_id: null, motivo_substitucao: null });
    return () => gravar({ substituto_id: cargo.substituto_id ?? null, motivo_substitucao: cargo.motivo_substitucao ?? null, confirmado: cargo.confirmado });
  }
  const { item, indice } = lugar;
  const antes = participantesDoItem(item);
  const gravar = async (lista: typeof antes) => {
    const erro = await guardarParticipantes(item.id, lista, cargos);
    if (erro) throw new Error(erro);
  };
  await gravar(antes.map((p, i) => i !== indice ? p : {
    ...p, substituto_id: por?.id ?? null, substituto_nome: por?.nome ?? null, motivo_substitucao: (por && motivo) || null,
  }));
  return () => gravar(antes);
}

/** Who is or was in this place: they can't be chosen for it. */
function jaNoLugar(lugar: Lugar): (number | null | undefined)[] {
  const p = 'cargo' in lugar ? lugar.cargo : participantesDoItem(lugar.item)[lugar.indice];
  return [p?.pessoa_id, p?.substituto_id];
}

interface Props {
  eventoId: number;
  escala: EscalaItem[];
  cargos: EventoCargo[];
  membros: MembroResumo[];
  /** Can also choose people from outside, on the page of the service. */
  editar: boolean;
  onTrocado: (texto: string, desfazer: Desfazer) => void;
}

/** Who is missing, and who takes their place. */
export function TrocarPessoa({ eventoId, escala, cargos, membros, editar, onTrocado }: Props) {
  const [chave, setChave] = useState<string | null>(null);
  const [novo, setNovo] = useState<MembroResumo | null>(null);
  const [motivo, setMotivo] = useState('');
  const [pesquisa, setPesquisa] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');

  const lugares = lugaresDoCulto(escala, cargos);
  const lugar = lugares.find(l => l.chave === chave);

  const abrir = (l: Lugar | null) => {
    setChave(l?.chave ?? null);
    setNovo(null);
    setMotivo('');
    setPesquisa('');
    setErro('');
    window.scrollTo(0, 0);
  };
  const guardar = async (por: MembroResumo | null) => {
    if (!lugar) return;
    setOcupado(true);
    setErro('');
    try {
      const desfazer = await trocar(lugar, por, motivo.trim(), cargos);
      onTrocado(por ? `${por.nome} fica no lugar de ${lugar.original ?? lugar.nome}.` : `${lugar.original} volta ao seu lugar.`, desfazer);
    } catch (e) {
      console.error(e);
      setErro(mensagemErro(e));
      setOcupado(false);
    }
  };

  if (!lugar) {
    const grupos = [
      { titulo: 'Neste momento', linhas: lugares.filter(l => l.agora) },
      { titulo: lugares.some(l => l.agora) ? 'No resto do culto' : 'Neste culto', linhas: lugares.filter(l => !l.agora) },
    ].filter(g => g.linhas.length);
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold">Quem faltou?</h2>
        {grupos.map(g => (
          <section key={g.titulo} className="space-y-2.5" aria-label={g.titulo}>
            <h3 className="font-bold text-muted-foreground">{g.titulo}</h3>
            <ul className="space-y-2.5">
              {g.linhas.map(l => (
                <li key={l.chave}>
                  <button type="button" onClick={() => abrir(l)} className={OPCAO}>
                    <span className="min-w-0 flex-1 basis-40 wrap-anywhere">
                      <b>{l.nome}</b>
                      <span className="block text-lg text-muted-foreground">{l.onde}{l.original && `, em vez de ${l.original}`}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {!grupos.length && <p>Ainda não há ninguém escolhido neste culto.</p>}
        {editar && <Link href={`/liturgia/evento/${eventoId}/culto`} className={cn(SO_TEXTO, '-ml-2 text-left')}>Escolher quem ainda falta, ou alguém de fora</Link>}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <button type="button" onClick={() => abrir(null)} className={cn(SO_TEXTO, '-ml-2')}>Não é {lugar.nome}</button>
        <h2 className="text-2xl font-bold">Quem fica no lugar de {lugar.nome}?</h2>
        <p className="text-muted-foreground">{lugar.onde}. {lugar.motivo && `Motivo da troca: ${lugar.motivo}. `}A troca é só neste culto.</p>
      </div>
      {erro && <p role="alert" className="font-bold text-destructive">{erro}</p>}
      {novo ? (
        <form onSubmit={e => { e.preventDefault(); guardar(novo); }} className="space-y-5">
          <div className="rounded-xl border-2 border-primary bg-accent px-4 py-3">
            <p className="text-xl"><b>{novo.nome}</b></p>
            <button type="button" className={cn(SO_TEXTO, '-ml-2')} onClick={() => setNovo(null)}>Escolher outra pessoa</button>
          </div>
          <div className="space-y-2">
            <label htmlFor="motivo" className="block font-bold">Porquê? <span className="font-normal text-muted-foreground">Podes deixar vazio</span></label>
            <Input id="motivo" value={motivo} autoComplete="off" onChange={e => setMotivo(e.target.value)} className={CAMPO} />
          </div>
          <Button type="submit" className={PRINCIPAL} disabled={ocupado}>{ocupado ? 'A trocar…' : 'Trocar'}</Button>
        </form>
      ) : (
        <>
          {lugar.original && (
            <button type="button" disabled={ocupado} onClick={() => guardar(null)} className={cn(OPCAO, 'border-primary font-bold')}>Afinal {lugar.original} veio</button>
          )}
          <ListaPessoas membros={membros.filter(m => !jaNoLugar(lugar).includes(m.id))} escolhidas={[]} ocupados={ocupacoes(cargos)} permiteExterno={false}
            pesquisa={pesquisa} onPesquisa={setPesquisa}
            onEscolher={pessoa => { if ('id' in pessoa) { setNovo(membros.find(m => m.id === pessoa.id) ?? null); window.scrollTo(0, 0); } }} />
        </>
      )}
    </div>
  );
}
