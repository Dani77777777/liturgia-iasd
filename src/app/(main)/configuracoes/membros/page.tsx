'use client';

import { FormEvent, Suspense, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { useChurch } from '@/components/church-provider';
import { useConfirmar } from '@/components/confirm-provider';
import { avisoErro, avisoFeito, BOTAO, CAMPO, mensagemErro } from '@/components/escala/estilo';
import { Fechar, LinhaMudar, PAGINA, Pergunta, PRINCIPAL, Voltar } from '@/components/simples/pecas';
import { useVista } from '@/components/simples/vista';
import { useMembros } from '@/hooks/use-membros';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const MAX_ALCUNHA = 40;
const MAX_NOME = 120;

/**
 * In the original installation (Abrantes/Tomar/Entroncamento) dbMembros belongs
 * to the Comissão de Nomeações and is read-only here. A new installation has no
 * other program, so members are managed on this page (see NOVA-IGREJA.md).
 */
const EDITAR_MEMBROS = process.env.NEXT_PUBLIC_EDITAR_MEMBROS === 'true';

/** Lowercase without accents, for searching. */
const simples = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const limpar = (t: string, max: number) => t.trim().replace(/\s+/g, ' ').slice(0, max);

interface Membro { id: number; nome: string }

function FormMembro({ membro, alcunha, igrejaId, onGuardado }: {
  membro: Membro | null;
  /** `null` = nicknames can't be saved yet in this database. */
  alcunha: string | null;
  igrejaId: number;
  onGuardado: () => void;
}) {
  const confirmar = useConfirmar();
  const [nome, setNome] = useState(membro?.nome ?? '');
  const [novaAlcunha, setNovaAlcunha] = useState(alcunha ?? '');
  const [aGuardar, setAGuardar] = useState(false);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    const n = limpar(nome, MAX_NOME);
    const a = limpar(novaAlcunha, MAX_ALCUNHA);
    if (!n) return avisoErro('Falta o nome. Escreve o nome completo.');
    setAGuardar(true);
    try {
      if (!membro) {
        const { error } = await supabase.from('dbMembros').insert({ nome: n, id_igreja: igrejaId });
        if (error) throw error;
      } else {
        if (EDITAR_MEMBROS && n !== membro.nome) {
          const { error } = await supabase.from('dbMembros').update({ nome: n }).eq('id', membro.id);
          if (error) throw error;
        }
        if (alcunha !== null && a !== alcunha) {
          const { error } = a
            ? await supabase.from('dbLiturgiaAlcunhas').upsert({ membro_id: membro.id, alcunha: a, updated_at: new Date().toISOString() })
            : await supabase.from('dbLiturgiaAlcunhas').delete().eq('membro_id', membro.id);
          if (error) throw error;
        }
      }
      avisoFeito(membro ? `${n}: guardado.` : `${n} já está na lista.`);
      onGuardado();
    } catch (erro) {
      console.error('Erro ao guardar o membro:', erro);
      avisoErro(mensagemErro(erro));
      setAGuardar(false);
    }
  };

  const apagar = async () => {
    if (!membro || !await confirmar({
      titulo: `Apagar ${membro.nome}?`,
      descricao: 'Os cultos já preparados continuam a mostrar o nome, mas deixa de ser possível escolher esta pessoa.',
      confirmar: 'Apagar',
      destrutivo: true,
    })) return;
    const { error } = await supabase.from('dbMembros').delete().eq('id', membro.id);
    if (error) {
      console.error('Erro ao apagar o membro:', error.message);
      return avisoErro(mensagemErro(error));
    }
    avisoFeito(`${membro.nome} saiu da lista.`);
    onGuardado();
  };

  return (
    <>
      <form onSubmit={guardar} className="space-y-5">
        {EDITAR_MEMBROS && (
          <Pergunta id="nome" titulo="Nome completo">
            <Input id="nome" value={nome} maxLength={MAX_NOME} autoComplete="off" onChange={e => setNome(e.target.value)} className={CAMPO} />
          </Pergunta>
        )}
        {membro && (alcunha === null ? (
          <p>Ainda não se pode guardar alcunhas: falta uma atualização da base de dados (20261205_alcunhas.sql).</p>
        ) : (
          <Pergunta id="alcunha" titulo="Alcunha" ajuda="É o nome que aparece na transmissão. Se ficar vazio, usa o primeiro e o último nome.">
            <Input id="alcunha" aria-describedby="alcunha-ajuda" value={novaAlcunha} maxLength={MAX_ALCUNHA} autoComplete="off" onChange={e => setNovaAlcunha(e.target.value)} className={CAMPO} />
          </Pergunta>
        ))}
        {!EDITAR_MEMBROS && <p className="text-muted-foreground">O nome completo não se muda aqui. É o mesmo dos outros programas da igreja.</p>}
        <Button type="submit" className={PRINCIPAL} disabled={aGuardar || (!EDITAR_MEMBROS && alcunha === null)}>{aGuardar ? 'A guardar…' : 'Guardar'}</Button>
      </form>
      {EDITAR_MEMBROS && membro && (
        <div className="mt-12 border-t pt-6">
          <Button variant="outline" className={cn(BOTAO, 'border-destructive text-destructive hover:text-destructive')} onClick={apagar}>Apagar da lista</Button>
        </div>
      )}
    </>
  );
}

function Membros() {
  const { selectedChurchId } = useChurch();
  const { ver, abrir, fechar, titulo } = useVista();
  const [versao, setVersao] = useState(0);
  const membros = useMembros(selectedChurchId, versao);
  /** Saved nicknames (membro_id → alcunha); null while loading. */
  const [alcunhas, setAlcunhas] = useState<Record<number, string> | null>(null);
  const [semTabela, setSemTabela] = useState(false);
  const [filtro, setFiltro] = useState('');

  const idsMembros = membros.map(m => m.id).join(',');

  useEffect(() => {
    if (!idsMembros) return;
    let cancelado = false;
    supabase
      .from('dbLiturgiaAlcunhas')
      .select('membro_id, alcunha')
      .in('membro_id', idsMembros.split(',').map(Number))
      .then(({ data, error }) => {
        if (cancelado) return;
        if (error) console.error('Erro ao carregar as alcunhas:', error.message);
        setSemTabela(!!error);
        setAlcunhas(Object.fromEntries((data || []).map(a => [a.membro_id, a.alcunha])));
      });
    return () => { cancelado = true; };
  }, [idsMembros, versao]);

  const aCarregar = !selectedChurchId || (alcunhas === null && membros.length > 0);
  const aberto = membros.find(m => String(m.id) === ver) ?? null;

  if (!aCarregar && ((aberto && alcunhas) || (EDITAR_MEMBROS && ver === 'novo'))) {
    return (
      <div className={`${PAGINA} space-y-5`}>
        <div className="space-y-1">
          <Fechar onClick={fechar}>Voltar aos membros</Fechar>
          <h1 ref={titulo} tabIndex={-1} className="text-3xl font-bold break-words outline-none">{aberto?.nome ?? 'Pessoa nova'}</h1>
        </div>
        <FormMembro key={ver} membro={aberto} alcunha={semTabela ? null : (aberto && alcunhas?.[aberto.id]) || ''} igrejaId={selectedChurchId}
          onGuardado={() => { fechar(); setVersao(v => v + 1); }} />
      </div>
    );
  }

  const termo = simples(filtro.trim());
  const visiveis = membros.filter(m => !termo || simples(m.nome).includes(termo) || simples(alcunhas?.[m.id] ?? '').includes(termo));

  return (
    <div className={`${PAGINA} space-y-6`}>
      <div className="space-y-1">
        <Voltar href="/definicoes">Voltar às definições</Voltar>
        <h1 ref={titulo} tabIndex={-1} className="text-3xl font-bold outline-none">Membros</h1>
        <p className="text-muted-foreground">Toca numa pessoa para mudar {EDITAR_MEMBROS ? 'o nome ou ' : ''}a alcunha, que é o nome que aparece na transmissão.</p>
      </div>
      {EDITAR_MEMBROS && <Button className={PRINCIPAL} onClick={() => abrir('novo')}>Juntar uma pessoa</Button>}
      <Pergunta id="procurar" titulo="Procurar">
        <Input id="procurar" type="search" autoComplete="off" value={filtro} onChange={e => setFiltro(e.target.value)} placeholder="Nome ou alcunha" className={CAMPO} />
      </Pergunta>
      {aCarregar ? (
        <div className="flex justify-center py-10"><Loader2 className="size-8 animate-spin text-muted-foreground" aria-label="A carregar" /></div>
      ) : visiveis.length === 0 ? (
        <p role="status">{membros.length === 0 ? 'Esta igreja ainda não tem membros na lista.' : 'Não encontrei ninguém com esse nome.'}</p>
      ) : (
        <ul className="divide-y border-y">
          {visiveis.map(m => (
            <li key={m.id}>
              <LinhaMudar titulo={m.nome} onClick={() => abrir(m.id)}>{alcunhas?.[m.id] && `Alcunha: ${alcunhas[m.id]}`}</LinhaMudar>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function MembrosPage() {
  return <Suspense><Membros /></Suspense>;
}
