'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Loader2, Plus } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { LiturgiaModelo } from '@/types/database';
import { dataParaBD } from '@/lib/datas';
import { criarCultos } from '@/lib/cultos';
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
      const { eventos, semEquipa } = await criarCultos({
        igrejaId: selectedChurchId,
        modelo: selectedModel,
        datas: [dataParaBD(date)],
        hora,
        titulo: customTitle,
      });
      if (semEquipa) toast.warning('O culto foi criado, mas a equipa de apoio não foi copiada.');

      setOpen(false);
      router.push(`/liturgia/evento/${eventos[0].id}/culto`);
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
