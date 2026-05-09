'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { LiturgiaModelo, LiturgiaModeloItem, TipoItem, Funcao, ModeloCargo } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Trash2, ArrowUp, ArrowDown, Plus, Save, Loader2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { cn } from '@/lib/utils';

import { useChurch } from '@/components/church-provider';

interface ModelFormProps {
  initialData?: LiturgiaModelo | null;
}

export function ModelForm({ initialData }: ModelFormProps) {
  const router = useRouter();
  const { selectedChurchId } = useChurch();
  
  const [funcoes, setFuncoes] = useState<Funcao[]>([]);
  const fetchFuncoes = () => {
    if (selectedChurchId) {
        supabase.from('dbFuncoes').select('*').eq('igreja_id', selectedChurchId).order('nome')
        .then(({ data }) => setFuncoes(data || []));
    }
  };

  useEffect(() => {
    fetchFuncoes();
  }, [selectedChurchId]);

  const [loading, setLoading] = useState(false);
  const [nome, setNome] = useState(initialData?.nome || '');
  const [itens, setItens] = useState<LiturgiaModeloItem[]>(
    initialData?.itens || [
      { id: uuidv4(), titulo: 'Hino Inicial', tipo: 'musica', fixo: false, instrucoes: '' },
      { id: uuidv4(), titulo: 'Oração', tipo: 'responsabilidade', fixo: false, instrucoes: '' },
    ]
  );
  
  // New Role Dialog State
  const [newRoleDialogOpen, setNewRoleDialogOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleColor, setNewRoleColor] = useState('#808080'); // Default gray
  const [newRoleExternal, setNewRoleExternal] = useState(false);
  const [creatingRole, setCreatingRole] = useState(false);

  const handleCreateRole = async () => {
      if (!newRoleName.trim() || !selectedChurchId) return;
      setCreatingRole(true);
      try {
          const { data, error } = await supabase.from('dbFuncoes').insert([{
              nome: newRoleName,
              cor: newRoleColor,
              permite_externo: newRoleExternal,
              igreja_id: selectedChurchId
          }]).select().single();
          
          if (error) throw error;
          
          if (data) {
              await fetchFuncoes(); // Refresh list
              addCargo(data.id.toString()); // Auto-add to model
              setNewRoleDialogOpen(false);
              setNewRoleName('');
              setNewRoleColor('#808080');
          }
      } catch (error) {
          console.error('Error creating role:', error);
          alert('Erro ao criar função.');
      } finally {
          setCreatingRole(false);
      }
  };
  
  // Required Roles State
  const [cargos, setCargos] = useState<ModeloCargo[]>(initialData?.cargos || []);

  const addCargo = (funcaoId: string) => {
      const fId = parseInt(funcaoId);
      if (cargos.some(c => c.funcao_id === fId)) return;
      
      const funcao = funcoes.find(f => f.id === fId);
      
      setCargos([
          ...cargos, 
          { 
              id: Math.random(), // Temp ID for frontend keying
              modelo_id: initialData?.id || 0, 
              funcao_id: fId, 
              quantidade: 1,
              funcao: funcao
          }
      ]);
  };

  const removeCargo = (index: number) => {
      const newCargos = [...cargos];
      newCargos.splice(index, 1);
      setCargos(newCargos);
  };

  const addItem = () => {
    setItens([
      ...itens,
      { id: uuidv4(), titulo: '', tipo: 'musica', fixo: false, instrucoes: '' }
    ]);
  };

  const removeItem = (index: number) => {
    const newItens = [...itens];
    newItens.splice(index, 1);
    setItens(newItens);
  };

  const moveItem = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === itens.length - 1) return;

    const newItens = [...itens];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    [newItens[index], newItens[targetIndex]] = [newItens[targetIndex], newItens[index]];
    setItens(newItens);
  };

  const updateItem = (index: number, field: keyof LiturgiaModeloItem, value: any) => {
    const newItens = [...itens];
    newItens[index] = { ...newItens[index], [field]: value };
    setItens(newItens);
  };

  const handleSave = async () => {
    if (!nome.trim()) {
      alert('Por favor, dê um nome ao modelo.');
      return;
    }

    if (!selectedChurchId) {
        alert('Selecione uma igreja primeiro.');
        return;
    }

    setLoading(true);
    try {
      const payload = {
        nome,
        itens,
        igreja_id: selectedChurchId,
        // cargos are handled separately via relation insert in backend, 
        // OR we need to handle them here if we send a big json. 
        // Supabase doesn't support nested writes easily on existing rows without strict config.
        // For simplicity, we will save the model first, then save the cargos.
      };

      let error;

      if (initialData?.id) {
        const { error: updateError } = await supabase
          .from('dbLiturgiaModelos')
          .update(payload)
          .eq('id', initialData.id);
        error = updateError;
        
        // Update Cargos: Delete all, Insert all (simplest strategy)
        if (!error) {
             await supabase.from('dbModeloCargos').delete().eq('modelo_id', initialData.id);
             if (cargos.length > 0) {
                 const cargosPayload = cargos.map(c => ({
                     modelo_id: initialData.id,
                     funcao_id: c.funcao_id,
                     quantidade: 1
                 }));
                 const { error: cargoError } = await supabase.from('dbModeloCargos').insert(cargosPayload);
                 if (cargoError) console.error(cargoError);
             }
        }

      } else {
        const { data: newModel, error: insertError } = await supabase
          .from('dbLiturgiaModelos')
          .insert([payload])
          .select()
          .single();
        error = insertError;
        
        if (!error && newModel) {
             if (cargos.length > 0) {
                 const cargosPayload = cargos.map(c => ({
                     modelo_id: newModel.id,
                     funcao_id: c.funcao_id,
                     quantidade: 1
                 }));
                 await supabase.from('dbModeloCargos').insert(cargosPayload);
             }
        }
      }

      if (error) throw error;
      
      router.push('/liturgia/modelos');
      router.refresh();
    } catch (err) {
      console.error('Error saving model:', err);
      alert('Erro ao guardar modelo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-20">
      <div className="space-y-4">

        {/* --- MODEL NAME --- */}
        <div className="space-y-2">
          <Label htmlFor="model-name" className="text-sm font-semibold">Nome do Modelo</Label>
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
                <div className="flex justify-between items-center">
                    <CardTitle className="text-lg">Equipa Necessária (Staff)</CardTitle>
                    <div className="flex gap-2">
                         <Select onValueChange={addCargo}>
                            <SelectTrigger className="w-[180px] h-8 text-xs">
                                <SelectValue placeholder="+ Adicionar Cargo" />
                            </SelectTrigger>
                            <SelectContent>
                                <div className="p-1">
                                    <Button 
                                        variant="ghost" 
                                        size="sm" 
                                        className="w-full justify-start text-blue-600 font-semibold"
                                        onClick={(e) => {
                                            e.preventDefault();
                                            setNewRoleDialogOpen(true);
                                        }}
                                    >
                                        <Plus className="w-3 h-3 mr-2" /> Criar Novo Cargo...
                                    </Button>
                                </div>
                                {funcoes.map(f => (
                                    <SelectItem key={f.id} value={f.id.toString()}>
                                        <div className="flex items-center gap-2">
                                            <div className="w-2 h-2 rounded-full" style={{ background: f.cor }}></div>
                                            {f.nome}
                                        </div>
                                    </SelectItem>
                                ))}
                            </SelectContent>
                         </Select>
                    </div>
                </div>
                <p className="text-sm text-muted-foreground">
                    Defina quais funções são fixas neste modelo (ex: Pregador, Diácono, Som). 
                    Estas serão pedidas ao agendar o culto.
                </p>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {cargos.length === 0 && (
                     <div className="col-span-full text-center py-4 text-sm text-muted-foreground italic">
                         Nenhum cargo definido. Adicione acima.
                     </div>
                )}
                {cargos.map((cargo, index) => {
                    const func = funcoes.find(f => f.id === cargo.funcao_id) || cargo.funcao;
                    return (
                        <div key={index} className="flex items-center justify-between p-2 rounded border bg-background text-sm">
                            <div className="flex items-center gap-2">
                                <div className="w-3 h-3 rounded-full border shadow-sm" style={{ backgroundColor: func?.cor || 'gray' }} />
                                <span className="font-medium">{func?.nome || 'Cargo Desconhecido'}</span>
                            </div>
                            <Button size="icon" variant="ghost" className="h-6 w-6 text-muted-foreground hover:text-destructive" onClick={() => removeCargo(index)}>
                                <Trash2 className="w-3 h-3" />
                            </Button>
                        </div>
                    );
                })}
            </CardContent>
        </Card>

        <div className="flex justify-between items-center sticky top-0 z-10 bg-background/95 backdrop-blur py-4 border-b">
          <h3 className="text-xl font-semibold">Ordem do Culto</h3>
          <Button onClick={addItem} variant="outline" className="shadow-sm">
            <Plus className="mr-2 h-4 w-4" /> Adicionar Item
          </Button>
        </div>

        {itens.map((item, index) => (
          <Card key={item.id} className={cn(
             "relative group transition-colors",
             item.tipo === 'seccao' ? "bg-muted/50 border-primary/50 border-l-4" : "hover:border-primary/50"
          )}>
            <CardContent className="p-4 grid gap-4 grid-cols-1 md:grid-cols-12 items-center">
              
              {/* Controls */}
              <div className="flex flex-row md:flex-col gap-1 md:col-span-1 justify-center items-center">
                 <Button variant="ghost" size="icon" className="h-6 w-6" disabled={index === 0} onClick={() => moveItem(index, 'up')}>
                    <ArrowUp className="h-4 w-4" />
                 </Button>
                 <div className="text-xs font-bold text-muted-foreground">{index + 1}</div>
                 <Button variant="ghost" size="icon" className="h-6 w-6" disabled={index === itens.length - 1} onClick={() => moveItem(index, 'down')}>
                    <ArrowDown className="h-4 w-4" />
                 </Button>
              </div>

              {/* Main Content */}
              <div className="md:col-span-10 grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                   <Label className="text-xs text-muted-foreground">Título do Momento</Label>
                   <Input 
                      value={item.titulo} 
                      onChange={(e) => updateItem(index, 'titulo', e.target.value)}
                      placeholder="Ex: Hino Inicial"
                   />
                </div>
                <div className="space-y-2">
                   <Label className="text-xs text-muted-foreground">Tipo de Atividade</Label>
                   <Select 
                      value={item.tipo} 
                      onValueChange={(val) => updateItem(index, 'tipo', val as TipoItem)}
                   >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione o tipo" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="musica">Música (Requer nome do Hino)</SelectItem>
                      <SelectItem value="responsabilidade">Responsabilidade (Requer Pessoa)</SelectItem>
                      <SelectItem value="fixo">Fixo/Texto (Apenas Informativo)</SelectItem>
                      <SelectItem value="seccao">--- NOVA SECÇÃO (Cabeçalho) ---</SelectItem>
                    </SelectContent>
                   </Select>
                </div>
                
                {/* Default Music Input */}
                {item.tipo === 'musica' && (
                    <div className="md:col-span-2 space-y-2">
                        <Label className="text-xs text-blue-500 font-bold">Música Padrão (Opcional)</Label>
                        <Input 
                            value={item.musica_fixa || ''} 
                            onChange={(e) => updateItem(index, 'musica_fixa', e.target.value)}
                            placeholder="Ex: Doxologia (se for sempre a mesma)"
                            className="bg-blue-50/50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800"
                        />
                        <p className="text-[10px] text-muted-foreground">Se preenchido, este hino aparecerá automaticamente em todos os novos cultos.</p>
                    </div>
                )}

                {item.tipo !== 'seccao' && (
                    <div className="md:col-span-2 space-y-2">
                       <Label className="text-xs text-muted-foreground">Instruções ou Detalhes Padrão (Opcional)</Label>
                       <Input
                          value={item.instrucoes || ''}
                          onChange={(e) => updateItem(index, 'instrucoes', e.target.value)}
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
                                {item.hora_fim_fixa && <span className="ml-1 text-destructive">(desativado — hora de fim definida)</span>}
                            </Label>
                            <Input
                                type="number"
                                min="0"
                                value={item.duracao ?? ''}
                                disabled={!!item.hora_fim_fixa}
                                onChange={(e) => updateItem(index, 'duracao', e.target.value ? parseInt(e.target.value) : null)}
                                placeholder="Ex: 10"
                                className={item.hora_fim_fixa ? "opacity-40 cursor-not-allowed" : ""}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-xs text-muted-foreground">
                                Hora de Fim Fixa
                                {item.duracao && <span className="ml-1 text-destructive">(desativado — duração definida)</span>}
                            </Label>
                            <Input
                                type="time"
                                value={item.hora_fim_fixa || ''}
                                disabled={!!item.duracao}
                                onChange={(e) => updateItem(index, 'hora_fim_fixa', e.target.value || null)}
                                className={item.duracao ? "opacity-40 cursor-not-allowed" : ""}
                            />
                        </div>
                    </div>
                )}
              </div>

              {/* Delete */}
              <div className="md:col-span-1 flex justify-end">
                <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" onClick={() => removeItem(index)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

            </CardContent>
          </Card>
        ))}

        {itens.length === 0 && (
          <div className="text-center py-10 border-2 border-dashed rounded-lg text-muted-foreground">
            A lista está vazia. Adicione itens para começar.
          </div>
        )}
      </div>

     {/* NEW ROLE DIALOG */}
     {newRoleDialogOpen && (
         <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
             <div className="bg-background border rounded-lg shadow-lg max-w-sm w-full p-6 space-y-4">
                 <h3 className="text-lg font-bold">Criar Nova Função</h3>
                 <div className="space-y-2">
                     <Label>Nome da Função</Label>
                     <Input 
                        value={newRoleName} 
                        onChange={e => setNewRoleName(e.target.value)} 
                        placeholder="Ex: Sonoplastia" 
                        autoFocus
                     />
                 </div>
                 <div className="space-y-2">
                     <Label>Cor de Identificação</Label>
                     <div className="flex gap-2">
                         <Input 
                             type="color" 
                             className="w-12 h-10 p-1" 
                             value={newRoleColor} 
                             onChange={e => setNewRoleColor(e.target.value)} 
                         />
                         <Input 
                             value={newRoleColor} 
                             onChange={e => setNewRoleColor(e.target.value)} 
                         />
                     </div>
                 </div>
                 <div className="flex items-center gap-2">
                     <input 
                        type="checkbox" 
                        id="ext" 
                        checked={newRoleExternal} 
                        onChange={e => setNewRoleExternal(e.target.checked)} 
                        className="w-4 h-4"
                     />
                     <Label htmlFor="ext" className="font-normal cursor-pointer">Permitir pessoas externas?</Label>
                 </div>
                 <div className="flex justify-end gap-2 pt-2">
                     <Button variant="outline" onClick={() => setNewRoleDialogOpen(false)}>Cancelar</Button>
                     <Button onClick={handleCreateRole} disabled={creatingRole}>
                         {creatingRole ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Criar e Adicionar'}
                     </Button>
                 </div>
             </div>
         </div>
     )}

      <div className="sticky bottom-0 bg-background/95 backdrop-blur py-4 border-t flex justify-end gap-4">
        <Button variant="outline" onClick={() => router.back()}>Cancelar</Button>
        <Button onClick={handleSave} disabled={loading} size="lg">
          {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Guardar Modelo
        </Button>
      </div>
    </div>
  );
}
