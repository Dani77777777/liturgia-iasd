'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { LiturgiaModelo, LiturgiaModeloItem, TipoItem } from '@/types/database';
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

  const [loading, setLoading] = useState(false);
  const [nome, setNome] = useState(initialData?.nome || '');
  const [itens, setItens] = useState<LiturgiaModeloItem[]>(
    initialData?.itens || [
      { id: uuidv4(), titulo: 'Hino Inicial', tipo: 'musica', fixo: false, instrucoes: '' },
      { id: uuidv4(), titulo: 'Oração', tipo: 'responsabilidade', fixo: false, instrucoes: '' },
    ]
  );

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
        igreja_id: selectedChurchId
      };

      let error;
      if (initialData?.id) {
        const { error: updateError } = await supabase
          .from('dbLiturgiaModelos')
          .update(payload)
          .eq('id', initialData.id);
        error = updateError;
      } else {
        const { error: insertError } = await supabase
          .from('dbLiturgiaModelos')
          .insert([payload]);
        error = insertError;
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
        <div className="grid gap-2">
          <Label htmlFor="nome" className="text-lg font-semibold">Nome do Modelo</Label>
          <Input 
            id="nome" 
            placeholder="Ex: Culto Divino Padrão" 
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className="text-lg p-6"
          />
        </div>
      </div>

      <div className="space-y-4">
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
