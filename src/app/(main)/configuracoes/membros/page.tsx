'use client';

import { FormEvent, Suspense, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { ACarregar } from '@/components/a-carregar';
import { useChurch } from '@/components/church-provider';
import { useConfirmar } from '@/components/confirm-provider';
import { avisoErro, avisoFeito, BOTAO, CAMPO, mensagemErro } from '@/components/escala/estilo';
import { Caixa, Fechar, LinhaMudar, PAGINA, Pergunta, PRINCIPAL, Voltar } from '@/components/simples/pecas';
import { useVista } from '@/components/simples/vista';
import { useMembros } from '@/hooks/use-membros';
import { ePastor, nomeDePastor, semTitulo } from '@/lib/pastor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const MAX_ALCUNHA = 40;
const MAX_NOME = 120;

/** Lowercase without accents, for searching. */
const simples = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const limpar = (t: string, max: number) => t.trim().replace(/\s+/g, ' ').slice(0, max);

interface Membro { id: number; nome: string }

/**
 * Deleting a member empties their id in the services. Writing the name there
 * first keeps who did what (e.g. a pastor who moved to another church).
 */
async function deixarNomeNosCultos({ id, nome }: Membro) {
  const soNome = { pessoa_id: null, pessoa_nome: nome, substituto_id: null, motivo_substitucao: null };
  for (const tabela of ['dbEventoCargos', 'dbEscalas']) {
    // Where someone replaced them, only the name of who was replaced changes.
    const marcado = await supabase.from(tabela).update({ pessoa_nome: nome }).eq('pessoa_id', id);
    if (marcado.error) throw marcado.error;
    const substituiu = await supabase.from(tabela).update(soNome).eq('substituto_id', id);
    if (substituiu.error) throw substituiu.error;
  }
}

async function tirarDaLista(membro: Membro) {
  await deixarNomeNosCultos(membro);
  const { error } = await supabase.from('dbMembros').delete().eq('id', membro.id);
  if (error) throw error;
}

/** One pastor leaves and another comes: a name and one button. */
function FormPastor({ membros, igrejaId, onGuardado }: { membros: Membro[]; igrejaId: number; onGuardado: () => void }) {
  const atuais = membros.filter(m => ePastor(m.nome));
  const [nome, setNome] = useState('');
  // With more than one, only the person knows which of them leaves.
  const [saem, setSaem] = useState<number[]>(atuais.length === 1 ? [atuais[0].id] : []);
  const [aGuardar, setAGuardar] = useState(false);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    const escrito = limpar(nome, MAX_NOME - 4);
    if (!escrito) return avisoErro('Falta o nome do pastor novo.');
    // Someone already on the list only gets the title, and keeps the name as it is there.
    const jaEsta = membros.find(m => simples(semTitulo(m.nome)) === simples(semTitulo(escrito)));
    const n = nomeDePastor(jaEsta?.nome ?? escrito);
    setAGuardar(true);
    try {
      // The one who leaves goes first: if the connection fails, pressing again finishes it without repeating names.
      for (const m of atuais) if (saem.includes(m.id) && m.id !== jaEsta?.id) await tirarDaLista(m);
      const { error } = jaEsta
        ? await supabase.from('dbMembros').update({ nome: n }).eq('id', jaEsta.id)
        : await supabase.from('dbMembros').insert({ nome: n, id_igreja: igrejaId });
      if (error) throw error;
      avisoFeito(`${n} já pode ser escolhido em qualquer função.`);
      onGuardado();
    } catch (erro) {
      console.error('Erro ao mudar de pastor:', erro);
      avisoErro(mensagemErro(erro));
      setAGuardar(false);
    }
  };

  return (
    <form onSubmit={guardar} className="space-y-5">
      <Pergunta id="pastor" titulo="Nome do pastor novo" ajuda="Aparece na lista com “Pr.” antes do nome.">
        <Input id="pastor" aria-describedby="pastor-ajuda" value={nome} maxLength={MAX_NOME - 4} autoComplete="off" onChange={e => setNome(e.target.value)} className={CAMPO} />
      </Pergunta>
      {atuais.map(m => (
        <Caixa key={m.id} ligada={saem.includes(m.id)} onMudar={sai => setSaem(sai ? [...saem, m.id] : saem.filter(id => id !== m.id))}
          titulo={`${m.nome} sai da lista`} texto="Nos cultos onde já está marcado, fica o nome." />
      ))}
      <Button type="submit" className={PRINCIPAL} disabled={aGuardar}>{aGuardar ? 'A guardar…' : 'Guardar'}</Button>
    </form>
  );
}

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
        if (n !== membro.nome) {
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
    try {
      await tirarDaLista(membro);
    } catch (erro) {
      console.error('Erro ao apagar o membro:', erro);
      return avisoErro(mensagemErro(erro));
    }
    avisoFeito(`${membro.nome} saiu da lista.`);
    onGuardado();
  };

  return (
    <>
      <form onSubmit={guardar} className="space-y-5">
        <Pergunta id="nome" titulo="Nome completo">
          <Input id="nome" value={nome} maxLength={MAX_NOME} autoComplete="off" onChange={e => setNome(e.target.value)} className={CAMPO} />
        </Pergunta>
        {membro && (alcunha === null ? (
          <p>Ainda não se pode guardar alcunhas: falta uma atualização da base de dados (20261205_alcunhas.sql).</p>
        ) : (
          <Pergunta id="alcunha" titulo="Alcunha" ajuda="É o nome que aparece na transmissão. Se ficar vazio, usa o primeiro e o último nome.">
            <Input id="alcunha" aria-describedby="alcunha-ajuda" value={novaAlcunha} maxLength={MAX_ALCUNHA} autoComplete="off" onChange={e => setNovaAlcunha(e.target.value)} className={CAMPO} />
          </Pergunta>
        ))}
        <Button type="submit" className={PRINCIPAL} disabled={aGuardar}>{aGuardar ? 'A guardar…' : 'Guardar'}</Button>
      </form>
      {membro && (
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
  const guardado = () => { fechar(); setVersao(v => v + 1); };

  if (!aCarregar && ((aberto && alcunhas) || ver === 'novo')) {
    return (
      <div className={`${PAGINA} space-y-5`}>
        <div className="space-y-1">
          <Fechar onClick={fechar}>Voltar aos membros</Fechar>
          <h1 ref={titulo} tabIndex={-1} className="text-3xl font-bold break-words outline-none">{aberto?.nome ?? 'Pessoa nova'}</h1>
        </div>
        <FormMembro key={ver} membro={aberto} alcunha={semTabela ? null : (aberto && alcunhas?.[aberto.id]) || ''} igrejaId={selectedChurchId}
          onGuardado={guardado} />
      </div>
    );
  }

  const pastores = membros.filter(m => ePastor(m.nome));

  if (!aCarregar && ver === 'pastor') {
    return (
      <div className={`${PAGINA} space-y-5`}>
        <div className="space-y-1">
          <Fechar onClick={fechar}>Voltar aos membros</Fechar>
          <h1 ref={titulo} tabIndex={-1} className="text-3xl font-bold outline-none">{pastores.length ? 'Mudar de pastor' : 'Juntar o pastor'}</h1>
        </div>
        <FormPastor membros={membros} igrejaId={selectedChurchId} onGuardado={guardado} />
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
        <p className="text-muted-foreground">São as pessoas que se podem escolher em qualquer função. Toca numa pessoa para mudar o nome ou a alcunha, que é o nome que aparece na transmissão.</p>
      </div>
      {!aCarregar && (
        <section className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-2xl border-2 bg-card p-4">
          <div className="min-w-0 flex-1 basis-48 break-words">
            <h2 className="text-xl font-bold">Pastor</h2>
            <p>{pastores.map(m => m.nome).join(', ') || 'Ainda não está na lista.'}</p>
          </div>
          <Button variant="outline" className={BOTAO} onClick={() => abrir('pastor')}>{pastores.length ? 'Mudar de pastor' : 'Juntar o pastor'}</Button>
        </section>
      )}
      <Button className={PRINCIPAL} onClick={() => abrir('novo')}>Juntar uma pessoa</Button>
      <Pergunta id="procurar" titulo="Procurar">
        <Input id="procurar" type="search" autoComplete="off" value={filtro} onChange={e => setFiltro(e.target.value)} placeholder="Nome ou alcunha" className={CAMPO} />
      </Pergunta>
      {aCarregar ? (
        <ACarregar />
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
