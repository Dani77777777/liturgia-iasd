'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { LiturgiaModelo } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CalendarIcon, Loader2, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';

import { useChurch } from '@/components/church-provider';

export function ScheduleEventDialog() {
  const router = useRouter();
  const { selectedChurchId } = useChurch();

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [modelos, setModelos] = useState<LiturgiaModelo[]>([]);
  
  const [date, setDate] = useState<Date | undefined>(new Date());
  const [selectedModelId, setSelectedModelId] = useState<string>('');
  const [customTitle, setCustomTitle] = useState('');

  useEffect(() => {
    if (open && selectedChurchId) {
      fetchModelos();
    }
  }, [open, selectedChurchId]);

  const fetchModelos = async () => {
    if (!selectedChurchId) return;
    const { data } = await supabase
      .from('dbLiturgiaModelos')

      .select('*, cargos:dbModeloCargos(*)') // Fetch required roles
      .eq('igreja_id', selectedChurchId)
      .order('nome');
    setModelos(data || []);
  };

  const handleSchedule = async () => {
    if (!date || !selectedModelId) {
      alert('Selecione uma data e um modelo.');
      return;
    }

    if (!selectedChurchId) {
        alert('Selecione uma igreja primeiro.');
        return;
    }

    setLoading(true);
    try {
      const selectedModel = modelos.find(m => m.id.toString() === selectedModelId);
      if (!selectedModel) throw new Error('Modelo não encontrado');

      // 1. Create Event
      const { data: eventData, error: eventError } = await supabase
        .from('dbEventos')
        .insert([{
          igreja_id: selectedChurchId,
          data: format(date, 'yyyy-MM-dd'),
          titulo: customTitle || selectedModel.nome,
          modelo_id: selectedModel.id
        }])
        .select()
        .single();

      if (eventError) throw eventError;

      // 2. Copy Items to Escala
      if (selectedModel.itens && selectedModel.itens.length > 0) {
        const escalaItems = selectedModel.itens.map((item, index) => ({
          evento_id: eventData.id,
          ordem: index + 1,
          titulo: item.titulo,
          tipo: item.tipo,
          observacoes: item.instrucoes || null,
          musica: item.musica_fixa || null,
          duracao: item.duracao || null,
          hora_fim_fixa: item.hora_fim_fixa || null,
          pessoa_id: null
        }));

        const { error: escalaError } = await supabase
          .from('dbEscalas')
          .insert(escalaItems);

        if (escalaError) throw escalaError;
      }

      // 3. Copy Cargos to Evento (Staff)
      // @ts-ignore
      if (selectedModel.cargos && selectedModel.cargos.length > 0) {
          // @ts-ignore
          const eventoCargos = selectedModel.cargos.map(cargo => ({
              evento_id: eventData.id,
              funcao_id: cargo.funcao_id,
              // pessoa_id, etc starts null
          }));
          
          const { error: cargoError } = await supabase
              .from('dbEventoCargos')
              .insert(eventoCargos);

          if (cargoError) console.error('Error creating event roles:', cargoError);
      }

      setOpen(false);
      router.push(`/liturgia/evento/${eventData.id}`);
      router.refresh();
    } catch (error) {
      console.error('Error scheduling event:', error);
      alert('Erro ao agendar evento.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Agendar Culto
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Agendar Novo Culto</DialogTitle>
          <DialogDescription>
            Escolha a data e o modelo de liturgia para criar a escala.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label>Data do Evento</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant={"outline"}
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !date && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {date ? format(date, "PPP", { locale: ptBR }) : <span>Selecione uma data</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar
                  mode="single"
                  selected={date}
                  onSelect={setDate}
                  initialFocus
                  locale={ptBR}
                />
              </PopoverContent>
            </Popover>
          </div>
          <div className="grid gap-2">
            <Label>Modelo de Liturgia</Label>
            <Select onValueChange={setSelectedModelId} value={selectedModelId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione um modelo base" />
              </SelectTrigger>
              <SelectContent>
                {modelos.map((modelo) => (
                  <SelectItem key={modelo.id} value={modelo.id.toString()}>
                    {modelo.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Título Personalizado (Opcional)</Label>
            <Input 
              placeholder="Ex: Culto de Natal" 
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={handleSchedule} disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Criar Escala
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
