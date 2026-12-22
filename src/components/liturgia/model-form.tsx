'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Minus, Trash2, Plus, Save, Loader2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '@/lib/supabase';
import { LiturgiaModelo, LiturgiaModeloItem, TipoItem, Funcao, ModeloCargo } from '@/types/database';
import { cn } from '@/lib/utils';
import { useChurch } from '@/components/church-provider';
import { ColorPicker } from '@/components/color-picker';
import { DragHandle, SortableList } from '@/components/sortable-list';
import { SlotsEditor } from '@/components/liturgia/participantes-editor';
import { CampoMusica } from '@/components/liturgia/campo-musica';
import { slotsDoModelo } from '@/lib/participantes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface ModelFormProps {
  initialData?: LiturgiaModelo | null;
}

export function ModelForm({ initialData }: ModelFormProps) {
  const router = useRouter();
  const { selectedChurchId } = useChurch();

  const [funcoes, setFuncoes] = useState<Funcao[]>([]);
  const fetchFuncoes = async () => {
    if (!selectedChurchId) return;
    const { data } = await supabase.from('dbFuncoes').select('*').eq('igreja_id', selectedChurchId).order('nome');
    setFuncoes(data || []);
  };

  useEffect(() => {
    fetchFuncoes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChurchId]);

  const [loading, setLoading] = useState(false);
  const [nome, setNome] = useState(initialData?.nome || '');
  const [itens, setItens] = useState<LiturgiaModeloItem[]>(
    initialData?.itens || [
      { id: uuidv4(), titulo: 'Hino Inicial', tipo: 'musica', fixo: false, instrucoes: '' },
      { id: uuidv4(), titulo: 'Oração', tipo: 'responsabilidade', fixo: false, instrucoes: '' },
    ]
  );

  // New role dialog
  const [newRoleDialogOpen, setNewRoleDialogOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleColor, setNewRoleColor] = useState('#6b7280');
  const [newRoleExternal, setNewRoleExternal] = useState(false);
  const [creatingRole, setCreatingRole] = useState(false);

  // Required roles
  const [cargos, setCargos] = useState<ModeloCargo[]>(initialData?.cargos || []);

  const addCargo = (funcaoId: number, lista = funcoes) => {
    if (cargos.some(c => c.funcao_id === funcaoId)) return;
    setCargos(prev => [
      ...prev,
      {
        id: Math.random(), // temp id for keying
        modelo_id: initialData?.id || 0,
        funcao_id: funcaoId,
        quantidade: 1,
        funcao: lista.find(f => f.id === funcaoId),
      }
    ]);
  };

  const handleCreateRole = async () => {
    if (!newRoleName.trim() || !selectedChurchId) return;
    setCreatingRole(true);
    const { data, error } = await supabase.from('dbFuncoes').insert([{
      nome: newRoleName.trim(),
      cor: newRoleColor,
      permite_externo: newRoleExternal,
      igreja_id: selectedChurchId
    }]).select().single();
    setCreatingRole(false);

    if (error || !data) {
      toast.error('Erro ao criar a função.');
      return;
    }
    const lista = [...funcoes, data].sort((a, b) => a.nome.localeCompare(b.nome, 'pt'));
    setFuncoes(lista);
    addCargo(data.id, lista);
    setNewRoleDialogOpen(false);
    setNewRoleName('');
    setNewRoleColor('#6b7280');
    setNewRoleExternal(false);
  };

  const mudarQuantidade = (funcaoId: number, quantidade: number) => {
    setCargos(prev => prev.map(c => c.funcao_id === funcaoId ? { ...c, quantidade: Math.min(20, Math.max(1, quantidade)) } : c));
  };

  const removeCargo = (funcaoId: number) => setCargos(prev => prev.filter(c => c.funcao_id !== funcaoId));

  const addItem = () => {
    const novo: LiturgiaModeloItem = { id: uuidv4(), titulo: '', tipo: 'musica', fixo: false, instrucoes: '', participantes: [] };
    setItens(prev => [...prev, novo]);
    setTimeout(() => {
      const input = document.getElementById(`item-${novo.id}`);
      input?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      input?.focus();
    }, 50);
  };

  const removeItem = (id: string) => setItens(prev => prev.filter(i => i.id !== id));

  const updateItem = <K extends keyof LiturgiaModeloItem>(id: string, field: K, value: LiturgiaModeloItem[K]) => {
    setItens(prev => prev.map(i => i.id === id ? { ...i, [field]: value } : i));
  };

  const guardarCargos = async (modeloId: number) => {
    // Roles used by items ("quem tiver a função") must exist in the service's team too
    const lugares = new Map(cargos.map(c => [c.funcao_id, c.quantidade || 1]));
    for (const item of itens) {
      for (const s of item.participantes ?? []) if (s.funcao_id && !lugares.has(s.funcao_id)) lugares.set(s.funcao_id, 1);
    }

    const { error: delError } = await supabase.from('dbModeloCargos').delete().eq('modelo_id', modeloId);
    if (delError) throw delError;
    if (lugares.size === 0) return;
    const { error } = await supabase.from('dbModeloCargos').insert(
      [...lugares].map(([funcao_id, quantidade]) => ({ modelo_id: modeloId, funcao_id, quantidade }))
    );
    if (error) throw error;
  };

  const handleSave = async () => {
    if (!nome.trim()) {
      toast.error('Dê um nome ao modelo.');
      return;
    }
    if (!selectedChurchId) {
      toast.error('Selecione uma igreja primeiro.');
      return;
    }

    setLoading(true);
    try {
      const payload = { nome: nome.trim(), itens, igreja_id: selectedChurchId };

      if (initialData?.id) {
        const { error } = await supabase.from('dbLiturgiaModelos').update(payload).eq('id', initialData.id);
        if (error) throw error;
        await guardarCargos(initialData.id);
      } else {
        const { data: newModel, error } = await supabase.from('dbLiturgiaModelos').insert([payload]).select().single();
        if (error) throw error;
        await guardarCargos(newModel.id);
      }

      toast.success('Modelo guardado.');
      router.push('/liturgia/modelos');
      router.refresh();
    } catch (err) {
      console.error('Error saving model:', err);
      toast.error('Erro ao guardar o modelo.');
    } finally {
      setLoading(false);
    }
  };

  const funcoesDisponiveis = funcoes.filter(f => !cargos.some(c => c.funcao_id === f.id));

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-20">
      <div className="space-y-4">

        {/* --- MODEL NAME --- */}
        <div className="space-y-2">
          <Label htmlFor="model-name" className="text-sm font-semibold">Nome do modelo</Label>
          <Input
            id="model-name"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex: Culto de Sábado de Manhã"
            className="text-lg"
          />
        </div>

        {/* --- REQUIRED ROLES SECTION --- */}
        <Card className="border-dashed border-2 bg-muted/20">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap gap-2 justify-between items-center">
              <CardTitle className="text-lg">Equipa necessária</CardTitle>
              <div className="flex gap-2">
                <Select value="" onValueChange={(v) => addCargo(parseInt(v))}>
                  <SelectTrigger className="w-[180px] h-8 text-xs">
                    <SelectValue placeholder="+ Adicionar cargo" />
                  </SelectTrigger>
                  <SelectContent>
                    {funcoesDisponiveis.length === 0 && (
                      <div className="px-2 py-1.5 text-xs text-muted-foreground">Sem funções por adicionar</div>
                    )}
                    {funcoesDisponiveis.map(f => (
                      <SelectItem key={f.id} value={f.id.toString()}>
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full" style={{ background: f.cor }}></div>
                          {f.nome}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => setNewRoleDialogOpen(true)}>
                  <Plus className="w-3 h-3 mr-1" /> Nova função
                </Button>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              Funções fixas deste modelo (ex: Pregador, Diácono, Som). São pedidas ao agendar o culto.
            </p>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {cargos.length === 0 && (
              <div className="col-span-full text-center py-4 text-sm text-muted-foreground italic">
                Nenhum cargo definido. Adicione acima.
              </div>
            )}
            {cargos.map((cargo) => {
              const func = funcoes.find(f => f.id === cargo.funcao_id) || cargo.funcao;
              return (
                <div key={cargo.funcao_id} className="flex flex-wrap items-center justify-between gap-2 p-2 rounded border bg-background text-sm">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full border shadow-sm" style={{ backgroundColor: func?.cor || 'gray' }} />
                    <span className="font-medium">{func?.nome || 'Cargo desconhecido'}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button size="icon" variant="outline" className="h-8 w-8" disabled={cargo.quantidade <= 1}
                      aria-label={`Menos uma pessoa em ${func?.nome}`} onClick={() => mudarQuantidade(cargo.funcao_id, cargo.quantidade - 1)}>
                      <Minus className="w-3 h-3" />
                    </Button>
                    <span className="min-w-16 text-center">{cargo.quantidade} {cargo.quantidade > 1 ? 'pessoas' : 'pessoa'}</span>
                    <Button size="icon" variant="outline" className="h-8 w-8"
                      aria-label={`Mais uma pessoa em ${func?.nome}`} onClick={() => mudarQuantidade(cargo.funcao_id, cargo.quantidade + 1)}>
                      <Plus className="w-3 h-3" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-8 w-8 ml-2 text-muted-foreground hover:text-destructive"
                      aria-label={`Tirar ${func?.nome} do modelo`} onClick={() => removeCargo(cargo.funcao_id)}>
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <div className="flex justify-between items-center sticky top-14 z-10 bg-background/95 backdrop-blur py-4 border-b">
          <div>
            <h3 className="text-xl font-semibold">Ordem do culto</h3>
            <p className="text-xs text-muted-foreground">Arraste pela pega para mudar a ordem.</p>
          </div>
          <Button onClick={addItem} variant="outline" className="shadow-sm">
            <Plus className="mr-2 h-4 w-4" /> Adicionar item
          </Button>
        </div>

        <SortableList
          items={itens}
          getId={(i) => i.id}
          onReorder={setItens}
          className="space-y-4"
          renderItem={(item, index, handle) => (
            <Card className={cn(
              "relative group transition-colors",
              item.tipo === 'seccao' ? "bg-muted/50 border-primary/50 border-l-4" : "hover:border-primary/50"
            )}>
              <CardContent className="p-4 flex gap-3 items-start">

                <div className="flex flex-col items-center gap-1 pt-6">
                  <DragHandle handle={handle} />
                  <div className="text-xs font-bold text-muted-foreground">{index + 1}</div>
                </div>

                <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">Título do momento</Label>
                    <Input
                      id={`item-${item.id}`}
                      value={item.titulo}
                      onChange={(e) => updateItem(item.id, 'titulo', e.target.value)}
                      placeholder="Ex: Hino Inicial"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">Tipo de atividade</Label>
                    <Select value={item.tipo} onValueChange={(val) => updateItem(item.id, 'tipo', val as TipoItem)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione o tipo" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="musica">Hino / música</SelectItem>
                        <SelectItem value="responsabilidade">Participação</SelectItem>
                        <SelectItem value="fixo">Informativo</SelectItem>
                        <SelectItem value="seccao">— Nova secção (cabeçalho) —</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {item.tipo !== 'seccao' && (
                    <div className="md:col-span-2 space-y-2">
                      <Label className="text-xs text-green-600 font-bold">Pessoas previstas</Label>
                      <SlotsEditor
                        slots={slotsDoModelo(item)}
                        onChange={(s) => updateItem(item.id, 'participantes', s)}
                        funcoes={funcoes}
                      />
                      <p className="text-[10px] text-muted-foreground">
                        Ligar a uma função (ex: Pregador) preenche o nome automaticamente em cada culto e acompanha as substituições.
                      </p>
                    </div>
                  )}

                  {item.tipo !== 'seccao' && (
                    <div className="md:col-span-2 space-y-2">
                      <Label className="text-xs text-blue-500 font-bold">Música padrão (opcional)</Label>
                      <CampoMusica
                        value={item.musica_fixa || ''}
                        onChange={(v) => updateItem(item.id, 'musica_fixa', v)}
                        placeholder="Ex: 595 ou Doxologia (se for sempre a mesma)"
                        className="bg-blue-50/50 border-blue-200"
                      />
                      <p className="text-[10px] text-muted-foreground">Se preenchido, este hino aparece automaticamente em todos os novos cultos.</p>
                    </div>
                  )}

                  {item.tipo !== 'seccao' && (
                    <div className="md:col-span-2 space-y-2">
                      <Label className="text-xs text-muted-foreground">Instruções ou detalhes padrão (opcional)</Label>
                      <Input
                        value={item.instrucoes || ''}
                        onChange={(e) => updateItem(item.id, 'instrucoes', e.target.value)}
                        placeholder="Ex: Ancião ouve a oração de joelhos..."
                        className="text-sm text-muted-foreground"
                      />
                    </div>
                  )}

                  {item.tipo !== 'seccao' && (
                    <div className="md:col-span-2 grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">
                          Duração (minutos)
                          {item.hora_fim_fixa && <span className="ml-1 text-destructive">(desativado)</span>}
                        </Label>
                        <Input
                          type="number"
                          min="0"
                          value={item.duracao ?? ''}
                          disabled={!!item.hora_fim_fixa}
                          onChange={(e) => updateItem(item.id, 'duracao', e.target.value ? parseInt(e.target.value) : null)}
                          placeholder="Ex: 10"
                          className={item.hora_fim_fixa ? "opacity-40 cursor-not-allowed" : ""}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">
                          Hora de fim fixa
                          {item.duracao && <span className="ml-1 text-destructive">(desativado)</span>}
                        </Label>
                        <Input
                          type="time"
                          value={item.hora_fim_fixa || ''}
                          disabled={!!item.duracao}
                          onChange={(e) => updateItem(item.id, 'hora_fim_fixa', e.target.value || null)}
                          className={item.duracao ? "opacity-40 cursor-not-allowed" : ""}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10 mt-5" title="Remover item" onClick={() => removeItem(item.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          )}
        />

        {itens.length === 0 && (
          <div className="text-center py-10 border-2 border-dashed rounded-lg text-muted-foreground">
            A lista está vazia. Adicione itens para começar.
          </div>
        )}
      </div>

      {/* NEW ROLE DIALOG */}
      <Dialog open={newRoleDialogOpen} onOpenChange={setNewRoleDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Criar nova função</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome da função</Label>
              <Input value={newRoleName} onChange={e => setNewRoleName(e.target.value)} placeholder="Ex: Sonoplastia" autoFocus />
            </div>
            <div className="space-y-2">
              <Label>Cor de identificação</Label>
              <ColorPicker value={newRoleColor} onChange={setNewRoleColor} />
            </div>
            <div className="flex items-center gap-2">
              <Switch id="ext" checked={newRoleExternal} onCheckedChange={setNewRoleExternal} />
              <Label htmlFor="ext" className="font-normal cursor-pointer">Permitir pessoas externas</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewRoleDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleCreateRole} disabled={creatingRole || !newRoleName.trim()}>
              {creatingRole ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Criar e adicionar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="sticky bottom-0 bg-background/95 backdrop-blur py-4 border-t flex justify-end gap-4">
        <Button variant="outline" onClick={() => router.back()}>Cancelar</Button>
        <Button onClick={handleSave} disabled={loading} size="lg">
          {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Guardar modelo
        </Button>
      </div>
    </div>
  );
}
