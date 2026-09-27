'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2, Plus } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { LiturgiaModelo } from '@/types/database';
import { dataParaBD } from '@/lib/datas';
import { faltaMigracao } from '@/lib/acoes';
import { participantesDeSlots, slotsDoModelo } from '@/lib/participantes';
import { useChurch } from '@/components/church-provider';
import { DatePicker } from '@/components/date-picker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export function ScheduleEventDialog() {
  const router = useRouter();
  const { selectedChurchId } = useChurch();

  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [modelos, setModelos] = useState<LiturgiaModelo[]>([]);

  const [date, setDate] = useState<Date | undefined>(new Date());
  const [hora, setHora] = useState('');
  const [selectedModelId, setSelectedModelId] = useState<string>('');
  const [customTitle, setCustomTitle] = useState('');

  useEffect(() => {
    if (!open || !selectedChurchId) return;
    supabase
      .from('dbLiturgiaModelos')
      .select('*, cargos:dbModeloCargos(*)')
      .eq('igreja_id', selectedChurchId)
      .order('nome')
      .then(({ data }) => setModelos(data || []));
  }, [open, selectedChurchId]);

  const handleSchedule = async () => {
    if (!date || !selectedModelId) {
      toast.error('Selecione uma data e um modelo.');
      return;
    }
    if (!selectedChurchId) {
      toast.error('Selecione uma igreja primeiro.');
      return;
    }
    const selectedModel = modelos.find(m => m.id.toString() === selectedModelId);
    if (!selectedModel) return;

    setLoading(true);
    try {
      // 1. Create the event (retry without "hora" if the migration hasn't run yet)
      const base = {
        igreja_id: selectedChurchId,
        data: dataParaBD(date),
        titulo: customTitle.trim() || selectedModel.nome,
        modelo_id: selectedModel.id,
      };
      let res = await supabase.from('dbEventos').insert([{ ...base, ...(hora ? { hora } : {}) }]).select().single();
      if (res.error && hora && faltaMigracao(res.error)) {
        res = await supabase.from('dbEventos').insert([base]).select().single();
      }
      if (res.error) throw res.error;
      const eventData = res.data;

      // 2. Copy the model items into the schedule
      if (selectedModel.itens?.length) {
        const linhas = selectedModel.itens.map((item, index) => ({
          evento_id: eventData.id,
          ordem: index + 1,
          titulo: item.titulo,
          tipo: item.tipo,
          observacoes: item.instrucoes || null,
          musica: item.musica_fixa || null,
          duracao: item.duracao || null,
          hora_fim_fixa: item.hora_fim_fixa || null,
          pessoa_id: null,
          participantes: item.tipo === 'seccao' ? [] : participantesDeSlots(slotsDoModelo(item)),
        }));
        let { error } = await supabase.from('dbEscalas').insert(linhas);
        if (error && faltaMigracao(error)) {
          // Before the participants migration: old single-person columns only
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          ({ error } = await supabase.from('dbEscalas').insert(linhas.map(({ participantes: _p, ...resto }) => resto)));
        }
        if (error) throw error;
      }

      // 3. Copy the model's staff roles
      if (selectedModel.cargos?.length) {
        const { error } = await supabase.from('dbEventoCargos').insert(
          selectedModel.cargos.map(cargo => ({ evento_id: eventData.id, funcao_id: cargo.funcao_id }))
        );
        if (error) {
          console.error('Error creating event roles:', error);
          toast.warning('O culto foi criado, mas a equipa de apoio não foi copiada.');
        }
      }

      setOpen(false);
      router.push(`/liturgia/evento/${eventData.id}`);
    } catch (error) {
      console.error('Error scheduling event:', error);
      toast.error('Erro ao agendar o culto.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" />
          Agendar culto
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Agendar novo culto</DialogTitle>
          <DialogDescription>
            Escolha a data e o modelo de liturgia para criar a escala.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <div className="grid gap-2">
              <Label>Data</Label>
              <DatePicker value={date} onChange={setDate} />
            </div>
            <div className="grid gap-2">
              <Label>Hora (opcional)</Label>
              <Input type="time" value={hora} onChange={(e) => setHora(e.target.value)} className="w-28" />
            </div>
          </div>
          <div className="grid gap-2">
            <Label>Modelo de liturgia</Label>
            <Select onValueChange={setSelectedModelId} value={selectedModelId}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione um modelo" />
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
            <Label>Título personalizado (opcional)</Label>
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
            Criar escala
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
