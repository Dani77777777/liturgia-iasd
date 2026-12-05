'use client';

import { FormEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Check, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useChurch } from '@/components/church-provider';
import { useConfirmar } from '@/components/confirm-provider';
import { useMembros } from '@/hooks/use-membros';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const MAX_ALCUNHA = 40;
const MAX_NOME = 120;

/**
 * In the original installation (Abrantes/Tomar/Entroncamento) dbMembros belongs
 * to the Comissão de Nomeações and is read-only here. A new installation has no
 * other program, so members are managed on this page (see NOVA-IGREJA.md).
 */
const EDITAR_MEMBROS = process.env.NEXT_PUBLIC_EDITAR_MEMBROS === 'true';

/** Lowercase without accents, for searching. */
const simples = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const limpar = (t: string, max: number) => t.trim().replace(/\s+/g, ' ').slice(0, max);

/** Copy of the drafts without this member's. */
function semRascunho(r: Record<number, string>, id: number) {
  const copia = { ...r };
  delete copia[id];
  return copia;
}

export default function MembrosPage() {
  const { selectedChurchId } = useChurch();
  const confirmar = useConfirmar();
  const [versao, setVersao] = useState(0);
  const membros = useMembros(selectedChurchId, versao);
  /** Saved nicknames (membro_id → alcunha); null while loading. */
  const [guardadas, setGuardadas] = useState<Record<number, string> | null>(null);
  const [rascunho, setRascunho] = useState<Record<number, string>>({});
  const [rascunhoNome, setRascunhoNome] = useState<Record<number, string>>({});
  const [aGuardar, setAGuardar] = useState<number | null>(null);
  const [guardadoAgora, setGuardadoAgora] = useState<number | null>(null);
  const [semTabela, setSemTabela] = useState(false);
  const [filtro, setFiltro] = useState('');
  const [novoNome, setNovoNome] = useState('');
  const [aCriar, setACriar] = useState(false);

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
        if (error) {
          console.error('Erro ao carregar as alcunhas:', error.message);
          setSemTabela(true);
          setGuardadas({});
          return;
        }
        setSemTabela(false);
        setGuardadas(Object.fromEntries((data || []).map(a => [a.membro_id, a.alcunha])));
        setRascunho({});
      });
    return () => { cancelado = true; };
  }, [idsMembros]);

  const valor = (id: number) => rascunho[id] ?? guardadas?.[id] ?? '';

  function marcarGuardado(id: number) {
    setGuardadoAgora(id);
    setTimeout(() => setGuardadoAgora(atual => (atual === id ? null : atual)), 1500);
  }

  async function guardar(id: number) {
    if (!guardadas || rascunho[id] === undefined) return;
    const nova = limpar(rascunho[id], MAX_ALCUNHA);
    const antiga = guardadas[id] ?? '';
    if (nova === antiga) {
      setRascunho(r => semRascunho(r, id));
      return;
    }

    setAGuardar(id);
    const { error } = nova
      ? await supabase.from('dbLiturgiaAlcunhas').upsert({ membro_id: id, alcunha: nova, updated_at: new Date().toISOString() })
      : await supabase.from('dbLiturgiaAlcunhas').delete().eq('membro_id', id);
    setAGuardar(null);

    if (error) {
      console.error('Erro ao guardar a alcunha:', error.message);
      toast.error(semTabela ? 'Falta executar a atualização da base de dados (migração de 05/12).' : 'Erro ao guardar a alcunha.');
      return;
    }
    setGuardadas(g => {
      const copia = { ...g };
      if (nova) copia[id] = nova;
      else delete copia[id];
      return copia;
    });
    setRascunho(r => semRascunho(r, id));
    marcarGuardado(id);
  }

  async function guardarNome(id: number, atual: string) {
    if (rascunhoNome[id] === undefined) return;
    const nome = limpar(rascunhoNome[id], MAX_NOME);
    if (!nome || nome === atual) {
      setRascunhoNome(r => semRascunho(r, id));
      return;
    }
    setAGuardar(id);
    const { error } = await supabase.from('dbMembros').update({ nome }).eq('id', id);
    setAGuardar(null);
    if (error) {
      console.error('Erro ao mudar o nome:', error.message);
      toast.error('Erro ao mudar o nome.');
      return;
    }
    setRascunhoNome(r => semRascunho(r, id));
    setVersao(v => v + 1);
    marcarGuardado(id);
  }

  async function criar(e: FormEvent) {
    e.preventDefault();
    const nome = limpar(novoNome, MAX_NOME);
    if (!nome || !selectedChurchId) return;
    setACriar(true);
    const { error } = await supabase.from('dbMembros').insert({ nome, id_igreja: selectedChurchId });
    setACriar(false);
    if (error) {
      console.error('Erro ao criar o membro:', error.message);
      toast.error('Erro ao acrescentar o membro.');
      return;
    }
    setNovoNome('');
    setVersao(v => v + 1);
    toast.success(`${nome} acrescentado.`);
  }

  async function apagar(id: number, nome: string) {
    const ok = await confirmar({
      titulo: `Apagar ${nome}?`,
      descricao: 'Os cultos já preparados continuam a mostrar o nome, mas deixa de ser possível escolher esta pessoa.',
      confirmar: 'Apagar',
      destrutivo: true,
    });
    if (!ok) return;
    const { error } = await supabase.from('dbMembros').delete().eq('id', id);
    if (error) {
      console.error('Erro ao apagar o membro:', error.message);
      toast.error('Não foi possível apagar o membro.');
      return;
    }
    setVersao(v => v + 1);
  }

  const termo = simples(filtro.trim());
  const visiveis = termo
    ? membros.filter(m => simples(m.nome).includes(termo) || simples(valor(m.id)).includes(termo))
    : membros;
  const aCarregar = !selectedChurchId || guardadas === null && membros.length > 0;
  const colunas = EDITAR_MEMBROS ? 3 : 2;

  return (
    <div className="container mx-auto py-10 px-4 space-y-8">
      <div className="flex flex-col sm:flex-row justify-between sm:items-end gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Membros</h1>
          <p className="text-muted-foreground max-w-2xl">
            A alcunha é o nome que aparece no cartão do OBS/Streamlabs em vez do nome completo.
            {EDITAR_MEMBROS
              ? ' No resto da liturgia aparece sempre o nome completo.'
              : ' O nome completo não é alterado aqui (é o mesmo usado nos outros programas da igreja).'}
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input value={filtro} onChange={e => setFiltro(e.target.value)} placeholder="Procurar" className="pl-8" />
        </div>
      </div>

      {semTabela && (
        <p className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
          As alcunhas ainda não estão disponíveis: falta executar <code>supabase/migrations/20261205_alcunhas.sql</code> no Supabase.
        </p>
      )}

      {EDITAR_MEMBROS && (
        <form onSubmit={criar} className="flex gap-2 max-w-xl">
          <Input
            value={novoNome}
            onChange={e => setNovoNome(e.target.value)}
            maxLength={MAX_NOME}
            placeholder="Nome completo do novo membro"
            aria-label="Nome completo do novo membro"
          />
          <Button type="submit" disabled={aCriar || !novoNome.trim() || !selectedChurchId}>
            {aCriar ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
            Acrescentar
          </Button>
        </form>
      )}

      <div className="border rounded-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome completo</TableHead>
              <TableHead className="w-[45%]">Alcunha no OBS</TableHead>
              {EDITAR_MEMBROS && <TableHead className="w-12"><span className="sr-only">Apagar</span></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {aCarregar ? (
              <TableRow>
                <TableCell colSpan={colunas} className="text-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : visiveis.length === 0 ? (
              <TableRow>
                <TableCell colSpan={colunas} className="text-center py-10 text-muted-foreground">
                  {membros.length === 0 ? 'Nenhum membro registado nesta igreja.' : 'Nenhum membro encontrado.'}
                </TableCell>
              </TableRow>
            ) : (
              visiveis.map(m => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium">
                    {EDITAR_MEMBROS ? (
                      <Input
                        value={rascunhoNome[m.id] ?? m.nome}
                        maxLength={MAX_NOME}
                        aria-label={`Nome completo de ${m.nome}`}
                        onChange={e => setRascunhoNome(r => ({ ...r, [m.id]: e.target.value }))}
                        onBlur={() => guardarNome(m.id, m.nome)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') e.currentTarget.blur();
                          if (e.key === 'Escape') setRascunhoNome(r => semRascunho(r, m.id));
                        }}
                      />
                    ) : m.nome}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Input
                        value={valor(m.id)}
                        maxLength={MAX_ALCUNHA}
                        disabled={semTabela}
                        placeholder="Sem alcunha (usa o primeiro e o último nome)"
                        aria-label={`Alcunha de ${m.nome}`}
                        onChange={e => setRascunho(r => ({ ...r, [m.id]: e.target.value }))}
                        onBlur={() => guardar(m.id)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') e.currentTarget.blur();
                          if (e.key === 'Escape') setRascunho(r => semRascunho(r, m.id));
                        }}
                      />
                      <span className="w-4 shrink-0">
                        {aGuardar === m.id ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                          : guardadoAgora === m.id ? <Check className="h-4 w-4 text-green-600" /> : null}
                      </span>
                    </div>
                  </TableCell>
                  {EDITAR_MEMBROS && (
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" onClick={() => apagar(m.id, m.nome)} aria-label={`Apagar ${m.nome}`}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <p className="text-sm text-muted-foreground">
        As alterações ficam guardadas ao sair do campo (ou com Enter). Deixe a alcunha vazia para a tirar.
      </p>
    </div>
  );
}
