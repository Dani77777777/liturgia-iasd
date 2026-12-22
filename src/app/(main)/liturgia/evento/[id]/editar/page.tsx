'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import { Loader2, ArrowLeft, Eye, Save, Clock, Plus, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Evento, EscalaItem, EventoCargo, Funcao, Participante, TipoItem } from '@/types/database';
import { guardarParticipantes, participantesDoItem } from '@/lib/participantes';
import { ParticipantesEditor } from '@/components/liturgia/participantes-editor';
import { CampoMusica } from '@/components/liturgia/campo-musica';
import { SELECT_CARGOS, SELECT_ESCALA } from '@/hooks/use-evento';
import { useMembros } from '@/hooks/use-membros';
import { dataParaBD, formatarDataEvento, parseDataEvento } from '@/lib/datas';
import { faltaMigracao, MSG_MIGRACAO } from '@/lib/acoes';
import { cn } from '@/lib/utils';
import { useConfirmar } from '@/components/confirm-provider';
import { usePermissoes } from '@/components/auth-provider';
import { Aviso } from '@/components/protecao';
import { DatePicker } from '@/components/date-picker';
import { DragHandle, SortableList } from '@/components/sortable-list';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

// The type only sets the icon/colour and what counts as "missing" — any item can have people and music.
const TIPOS: { value: TipoItem; label: string }[] = [
  { value: 'musica', label: 'Hino / música' },
  { value: 'responsabilidade', label: 'Participação' },
  { value: 'fixo', label: 'Informativo' },
  { value: 'seccao', label: '— Secção (cabeçalho) —' },
];

/** Select value for "who": a member id, 'external' or 'null'. */
function valorPessoa(row: { pessoa_id?: number | null; pessoa_nome?: string | null }) {
  return row.pessoa_id?.toString() || (row.pessoa_nome ? 'external' : 'null');
}

export default function EditarEventoPage() {
  const params = useParams();
  const id = params?.id as string | undefined;
  const confirmar = useConfirmar();

  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  const [escala, setEscala] = useState<EscalaItem[]>([]);
  const [cargos, setCargos] = useState<EventoCargo[]>([]);
  const [saving, setSaving] = useState(0);
  const membros = useMembros(evento?.igreja_id);
  const permissoes = usePermissoes(evento?.igreja_id); // of this service's church, not the one chosen at the top

  // Loaded once (no realtime) so other devices can't overwrite what is being typed.
  useEffect(() => {
    if (!id) return;
    (async () => {
      const [ev, es, ca] = await Promise.all([
        supabase.from('dbEventos').select('*').eq('id', id).single(),
        supabase.from('dbEscalas').select(SELECT_ESCALA).eq('evento_id', id).order('ordem'),
        supabase.from('dbEventoCargos').select(SELECT_CARGOS).eq('evento_id', id).order('id'),
      ]);
      if (ev.error && ev.error.code !== 'PGRST116') toast.error('Erro ao carregar o evento.');
      setEvento(ev.data ?? null);
      setEscala(es.data ?? []);
      setCargos(ca.data ?? []);
      setLoading(false);
    })();
  }, [id]);

  /** Runs a write with the "A guardar..." indicator and an error toast. */
  const gravar = async (acao: () => PromiseLike<{ error: { code?: string; message: string } | null }>, erro = 'Não foi possível guardar.') => {
    setSaving(n => n + 1);
    try {
      const { error } = await acao();
      if (error) {
        console.error(error);
        toast.error(faltaMigracao(error) ? MSG_MIGRACAO : erro);
        return false;
      }
      return true;
    } finally {
      setSaving(n => n - 1);
    }
  };

  // --- Event details ---

  const atualizarEvento = (campos: Partial<Evento>) => {
    if (!evento) return;
    setEvento({ ...evento, ...campos });
    return gravar(() => supabase.from('dbEventos').update(campos).eq('id', evento.id));
  };

  // --- Schedule items ---

  const updateLocal = <K extends keyof EscalaItem>(itemId: number, field: K, value: EscalaItem[K]) => {
    setEscala(prev => prev.map(item => {
      if (item.id !== itemId) return item;
      const novo = { ...item, [field]: value };
      if (field === 'pessoa_id' && value !== null) novo.pessoa_nome = null;
      return novo;
    }));
  };

  const pushToDatabase = <K extends keyof EscalaItem>(itemId: number, field: K, value: EscalaItem[K]) => {
    const payload: Partial<EscalaItem> = { [field]: value };
    if (field === 'pessoa_id' && value !== null) payload.pessoa_nome = null;
    return gravar(() => supabase.from('dbEscalas').update(payload).eq('id', itemId));
  };

  const setCampo = <K extends keyof EscalaItem>(itemId: number, field: K, value: EscalaItem[K]) => {
    updateLocal(itemId, field, value);
    pushToDatabase(itemId, field, value);
  };

  const reordenar = async (novos: EscalaItem[]) => {
    const renumerados = novos.map((item, i) => ({ ...item, ordem: i + 1 }));
    const alterados = renumerados.filter(item => escala.find(o => o.id === item.id)?.ordem !== item.ordem);
    setEscala(renumerados);
    await gravar(async () => {
      const resultados = await Promise.all(alterados.map(item => supabase.from('dbEscalas').update({ ordem: item.ordem }).eq('id', item.id)));
      return { error: resultados.find(r => r.error)?.error ?? null };
    }, 'Não foi possível guardar a nova ordem.');
  };

  const adicionarItem = async () => {
    if (!evento) return;
    const ordem = Math.max(0, ...escala.map(i => i.ordem)) + 1;
    setSaving(n => n + 1);
    const { data, error } = await supabase
      .from('dbEscalas')
      .insert({ evento_id: evento.id, ordem, titulo: 'Novo item', tipo: 'musica' })
      .select(SELECT_ESCALA)
      .single();
    setSaving(n => n - 1);
    if (error || !data) {
      toast.error('Não foi possível adicionar o item.');
      return;
    }
    setEscala(prev => [...prev, data]);
    setTimeout(() => {
      const input = document.getElementById(`titulo-${data.id}`) as HTMLInputElement | null;
      input?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      input?.select();
    }, 100);
  };

  const removerItem = async (item: EscalaItem) => {
    const ok = await confirmar({
      titulo: `Remover "${item.titulo}"?`,
      descricao: 'O item é removido apenas deste culto (o modelo não muda).',
      confirmar: 'Remover',
      destrutivo: true,
    });
    if (!ok) return;
    if (await gravar(() => supabase.from('dbEscalas').delete().eq('id', item.id), 'Não foi possível remover o item.')) {
      setEscala(prev => prev.filter(i => i.id !== item.id));
    }
  };

  const guardarPessoas = async (item: EscalaItem, lista: Participante[]) => {
    setEscala(prev => prev.map(i => (i.id === item.id ? { ...i, participantes: lista } : i)));
    setSaving(n => n + 1);
    const erro = await guardarParticipantes(item.id, lista, cargos);
    setSaving(n => n - 1);
    if (erro) toast.error(erro);
  };

  // Roles of this service that items can be linked to ("quem tiver a função")
  const funcoesDoCulto = cargos
    .map(c => c.funcao)
    .filter((f): f is Funcao => !!f)
    .filter((f, i, arr) => arr.findIndex(x => x.id === f.id) === i);

  // --- Staff roles ---

  const updateCargoLocal = <K extends keyof EventoCargo>(cargoId: number, field: K, value: EventoCargo[K]) => {
    setCargos(prev => prev.map(c => {
      if (c.id !== cargoId) return c;
      const novo = { ...c, [field]: value };
      if (field === 'pessoa_id' && value !== null) novo.pessoa_nome = null;
      return novo;
    }));
  };

  const pushCargoToDatabase = <K extends keyof EventoCargo>(cargoId: number, field: K, value: EventoCargo[K]) => {
    const payload: Partial<EventoCargo> = { [field]: value };
    if (field === 'pessoa_id') {
      if (value !== null) payload.pessoa_nome = null;
      // Direct assignment replaces any substitution and counts as confirmed
      payload.substituto_id = null;
      payload.motivo_substitucao = null;
      payload.confirmado = true;
    }
    return gravar(() => supabase.from('dbEventoCargos').update(payload).eq('id', cargoId));
  };

  if (loading) return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin h-8 w-8" /></div>;
  if (!evento) return <div className="p-10 text-center">Evento não encontrado</div>;
  if (!permissoes.abrirEditar) return <Aviso titulo="Não tens permissão para editar este culto" />;

  // Whoever is responsible for some roles (e.g. Diáconos) only sees those.
  const cargosVisiveis = cargos.filter(c => permissoes.marcar(c.funcao_id));

  return (
    <div className="container mx-auto py-10 px-4">

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/liturgia/agenda"><ArrowLeft className="h-5 w-5" /></Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Editar culto</h1>
            <p className="text-muted-foreground text-lg">
              {evento.titulo} — {formatarDataEvento(evento.data, "d 'de' MMMM")}
            </p>
          </div>
        </div>

        <Button variant="outline" asChild>
          <Link href={`/liturgia/evento/${id}`}>
            <Eye className="mr-2 h-4 w-4" />
            Ver modo ao vivo
          </Link>
        </Button>
      </div>

      {saving > 0 && (
        <div className="fixed bottom-4 right-4 z-50 bg-primary text-primary-foreground px-4 py-2 rounded-full shadow-lg text-sm flex items-center animate-in fade-in slide-in-from-bottom-5">
          <Save className="w-3 h-3 mr-2" /> A guardar...
        </div>
      )}

      <div className="space-y-4 max-w-5xl mx-auto pb-20">

        {/* EVENT DETAILS */}
        {permissoes.editar && <Card>
          <CardContent className="p-6 grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label>Título</Label>
              <Input
                defaultValue={evento.titulo ?? ''}
                onBlur={(e) => { if (e.target.value !== (evento.titulo ?? '')) atualizarEvento({ titulo: e.target.value }); }}
              />
            </div>
            <div className="space-y-2">
              <Label>Data</Label>
              <DatePicker
                value={parseDataEvento(evento.data)}
                onChange={(d) => { if (d) atualizarEvento({ data: dataParaBD(d) }); }}
              />
            </div>
            <div className="space-y-2">
              <Label>Hora de início</Label>
              <Input
                type="time"
                defaultValue={evento.hora?.slice(0, 5) ?? ''}
                onBlur={(e) => { if (e.target.value !== (evento.hora?.slice(0, 5) ?? '')) atualizarEvento({ hora: e.target.value || null }); }}
              />
            </div>
          </CardContent>
        </Card>}

        {/* STAFF SECTION */}
        {!permissoes.editar && cargosVisiveis.length === 0 && (
          <p className="text-center py-10 text-muted-foreground">Este culto não tem lugares das tuas funções.</p>
        )}
        {cargosVisiveis.length > 0 && (
          <div className="space-y-4 mb-8 pt-4">
            <h2 className="text-xl font-bold">Equipa de Apoio</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {cargosVisiveis.map(cargo => (
                <Card key={cargo.id} className="hover:border-primary/50 transition-colors">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center gap-2 mb-1">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: cargo.funcao?.cor || 'gray' }}></div>
                      <span className="font-semibold text-sm uppercase text-muted-foreground">{cargo.funcao?.nome}</span>
                    </div>

                    <div className="space-y-1">
                      <Label className="text-xs">Pessoa responsável</Label>
                      <Select
                        value={valorPessoa(cargo)}
                        onValueChange={(val) => {
                          const novo = val === 'external' || val === 'null' ? null : Number(val);
                          updateCargoLocal(cargo.id, 'pessoa_id', novo);
                          if (val === 'null') updateCargoLocal(cargo.id, 'pessoa_nome', null);
                          pushCargoToDatabase(cargo.id, 'pessoa_id', novo);
                        }}
                      >
                        <SelectTrigger className="h-9">
                          <SelectValue placeholder="Selecione..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="null">-- Ninguém --</SelectItem>
                          {membros.map(m => (
                            <SelectItem key={m.id} value={m.id.toString()}>{m.nome}</SelectItem>
                          ))}
                          {cargo.funcao?.permite_externo !== false && (
                            <>
                              <Separator className="my-2" />
                              <SelectItem value="external">+ Outro / convidado</SelectItem>
                            </>
                          )}
                        </SelectContent>
                      </Select>

                      {!cargo.pessoa_id && cargo.funcao?.permite_externo !== false && (
                        <Input
                          value={cargo.pessoa_nome || ''}
                          onChange={(e) => updateCargoLocal(cargo.id, 'pessoa_nome', e.target.value)}
                          onBlur={(e) => pushCargoToDatabase(cargo.id, 'pessoa_nome', e.target.value || null)}
                          placeholder="Nome externo..."
                          className="h-8 text-sm mt-2 bg-muted/30 border-dashed"
                        />
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {permissoes.editar && <>
        <div className="flex justify-between items-center pt-4">
          <h2 className="text-xl font-bold">Ordem do culto</h2>
          <Button onClick={adicionarItem} variant="outline" size="sm">
            <Plus className="mr-2 h-4 w-4" /> Adicionar item
          </Button>
        </div>
        <p className="text-sm text-muted-foreground -mt-2">Arraste pela pega <span className="font-mono">⋮⋮</span> para mudar a ordem.</p>

        <SortableList
          items={escala}
          getId={(i) => i.id}
          onReorder={reordenar}
          className="space-y-4"
          renderItem={(item, index, handle) => (
            <Card className={cn(
              "hover:border-primary/50 transition-colors",
              item.tipo === 'seccao' && "bg-muted/50 border-l-4 border-l-primary/50"
            )}>
              <CardContent className="p-4 md:p-6 flex gap-3 md:gap-4 items-start">
                <div className="flex flex-col items-center gap-2 pt-1">
                  <DragHandle handle={handle} />
                  {item.tipo !== 'seccao' && (
                    <div className="w-8 h-8 rounded-full bg-muted text-muted-foreground flex items-center justify-center font-bold text-sm">
                      {index + 1}
                    </div>
                  )}
                </div>

                <div className="flex-1 grid md:grid-cols-2 gap-4 md:gap-6">
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">{item.tipo === 'seccao' ? 'Nome da secção' : 'Título'}</Label>
                    <Input
                      id={`titulo-${item.id}`}
                      value={item.titulo}
                      onChange={(e) => updateLocal(item.id, 'titulo', e.target.value)}
                      onBlur={(e) => pushToDatabase(item.id, 'titulo', e.target.value)}
                      className={cn("font-semibold", item.tipo === 'seccao' && "text-lg")}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">Tipo</Label>
                    <div className="flex gap-2">
                      <Select value={item.tipo} onValueChange={(val) => setCampo(item.id, 'tipo', val as TipoItem)}>
                        <SelectTrigger className="flex-1"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {TIPOS.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10 shrink-0" title="Remover item" onClick={() => removerItem(item)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {item.tipo !== 'seccao' && (
                    <div className="md:col-span-2 space-y-2">
                      <Label className="text-xs text-green-600 font-bold uppercase">Pessoas</Label>
                      <ParticipantesEditor
                        key={JSON.stringify(participantesDoItem(item))}
                        participantes={participantesDoItem(item)}
                        onChange={(lista) => guardarPessoas(item, lista)}
                        membros={membros}
                        funcoes={funcoesDoCulto}
                      />
                    </div>
                  )}

                  {item.tipo !== 'seccao' && (
                    <div className="space-y-2">
                      <Label className="text-xs text-blue-500 font-bold uppercase">
                        Música / hino{item.tipo !== 'musica' && <span className="font-normal normal-case text-muted-foreground"> (opcional)</span>}
                      </Label>
                      <CampoMusica
                        value={item.musica || ''}
                        onChange={(v) => updateLocal(item.id, 'musica', v)}
                        onCommit={(v) => pushToDatabase(item.id, 'musica', v || null)}
                        placeholder={item.tipo === 'musica' ? 'Número ou nome do hino...' : 'Ex: o que vai ser cantado (ou nº do hino)'}
                        className="font-medium"
                      />
                    </div>
                  )}

                  {item.tipo !== 'seccao' && (
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">Observações / detalhes</Label>
                      <Textarea
                        value={item.observacoes || ''}
                        onChange={(e) => updateLocal(item.id, 'observacoes', e.target.value)}
                        onBlur={(e) => pushToDatabase(item.id, 'observacoes', e.target.value || null)}
                        placeholder="Instruções para a equipa..."
                        className="h-9 min-h-[2.25rem] resize-none focus:h-20 transition-all text-sm"
                      />
                    </div>
                  )}

                  {item.tipo !== 'seccao' && (
                    <div className="md:col-span-2 border-t pt-4 grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="w-3 h-3" /> Duração (minutos)
                          {item.hora_fim_fixa && <span className="text-destructive">(desativado)</span>}
                        </Label>
                        <Input
                          type="number"
                          min="0"
                          disabled={!!item.hora_fim_fixa}
                          value={item.duracao ?? ''}
                          onChange={(e) => updateLocal(item.id, 'duracao', e.target.value ? parseInt(e.target.value) : null)}
                          onBlur={(e) => pushToDatabase(item.id, 'duracao', e.target.value ? parseInt(e.target.value) : null)}
                          placeholder="Ex: 10"
                          className={cn("h-9", item.hora_fim_fixa ? "opacity-40 cursor-not-allowed" : "")}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="w-3 h-3" /> Hora de fim fixa
                          {item.duracao && <span className="text-destructive">(desativado)</span>}
                        </Label>
                        <Input
                          type="time"
                          disabled={!!item.duracao}
                          value={item.hora_fim_fixa ? item.hora_fim_fixa.slice(0, 5) : ''}
                          onChange={(e) => updateLocal(item.id, 'hora_fim_fixa', e.target.value || null)}
                          onBlur={(e) => pushToDatabase(item.id, 'hora_fim_fixa', e.target.value || null)}
                          className={cn("h-9", item.duracao ? "opacity-40 cursor-not-allowed" : "")}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        />

        {escala.length === 0 && (
          <div className="text-center py-10 border-2 border-dashed rounded-lg text-muted-foreground">
            Esta escala não tem itens.
          </div>
        )}

        <div className="flex justify-center pt-2">
          <Button onClick={adicionarItem} variant="outline">
            <Plus className="mr-2 h-4 w-4" /> Adicionar item
          </Button>
        </div>
        </>}
      </div>
    </div>
  );
}
