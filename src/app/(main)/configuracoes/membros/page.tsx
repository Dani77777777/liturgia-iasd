'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Check, Loader2, Search } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useChurch } from '@/components/church-provider';
import { useMembros } from '@/hooks/use-membros';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const MAX_ALCUNHA = 40;

/** Lowercase without accents, for searching. */
const simples = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Copy of the drafts without this member's. */
function semRascunho(r: Record<number, string>, id: number) {
  const copia = { ...r };
  delete copia[id];
  return copia;
}

export default function MembrosPage() {
  const { selectedChurchId } = useChurch();
  const membros = useMembros(selectedChurchId);
  /** Saved nicknames (membro_id → alcunha); null while loading. */
  const [guardadas, setGuardadas] = useState<Record<number, string> | null>(null);
  const [rascunho, setRascunho] = useState<Record<number, string>>({});
  const [aGuardar, setAGuardar] = useState<number | null>(null);
  const [guardadoAgora, setGuardadoAgora] = useState<number | null>(null);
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

  async function guardar(id: number) {
    if (!guardadas || rascunho[id] === undefined) return;
    const nova = rascunho[id].trim().replace(/\s+/g, ' ').slice(0, MAX_ALCUNHA);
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
    setGuardadoAgora(id);
    setTimeout(() => setGuardadoAgora(atual => (atual === id ? null : atual)), 1500);
  }

  const termo = simples(filtro.trim());
  const visiveis = termo
    ? membros.filter(m => simples(m.nome).includes(termo) || simples(valor(m.id)).includes(termo))
    : membros;
  const aCarregar = !selectedChurchId || guardadas === null && membros.length > 0;

  return (
    <div className="container mx-auto py-10 px-4 space-y-8">
      <div className="flex flex-col sm:flex-row justify-between sm:items-end gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Membros</h1>
          <p className="text-muted-foreground max-w-2xl">
            A alcunha é o nome que aparece no cartão do OBS/Streamlabs em vez do nome completo.
            O nome completo não é alterado aqui (é o mesmo usado nos outros programas da igreja).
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

      <div className="border rounded-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome completo</TableHead>
              <TableHead className="w-[45%]">Alcunha no OBS</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {aCarregar ? (
              <TableRow>
                <TableCell colSpan={2} className="text-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : visiveis.length === 0 ? (
              <TableRow>
                <TableCell colSpan={2} className="text-center py-10 text-muted-foreground">
                  {membros.length === 0 ? 'Nenhum membro registado nesta igreja.' : 'Nenhum membro encontrado.'}
                </TableCell>
              </TableRow>
            ) : (
              visiveis.map(m => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium">{m.nome}</TableCell>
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
                          if (e.key === 'Escape') {
                            setRascunho(r => semRascunho(r, m.id));
                          }
                        }}
                      />
                      <span className="w-4 shrink-0">
                        {aGuardar === m.id ? <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                          : guardadoAgora === m.id ? <Check className="h-4 w-4 text-green-600" /> : null}
                      </span>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <p className="text-sm text-muted-foreground">
        As alterações ficam guardadas ao sair do campo (ou com Enter). Deixe vazio para tirar a alcunha.
      </p>
    </div>
  );
}
