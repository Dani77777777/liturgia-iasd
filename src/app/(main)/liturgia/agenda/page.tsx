'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Evento } from '@/types/database';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ScheduleEventDialog } from '@/components/liturgia/schedule-event-dialog';
import { CalendarIcon, ChevronRight, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useChurch } from '@/components/church-provider';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

export default function AgendaPage() {
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [loading, setLoading] = useState(true);
  const { selectedChurchId } = useChurch();

  useEffect(() => {
    if (selectedChurchId) {
        fetchEventos();
    }
  }, [selectedChurchId]);

  const fetchEventos = async () => {
    if (!selectedChurchId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('dbEventos')
        .select('*')
        .eq('igreja_id', selectedChurchId)
        .order('data', { ascending: true })
        .gte('data', new Date().toISOString().split('T')[0]); // Only future or today
      
      if (error) throw error;
      setEventos(data || []);
    } catch (error) {
      console.error('Error fetching events:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteEvent = async (id: number) => {
    try {
        const { error } = await supabase.from('dbEventos').delete().eq('id', id);
        if (error) throw error;
        setEventos(prev => prev.filter(e => e.id !== id));
    } catch (error) {
        console.error('Error deleting event:', error);
        alert('Erro ao apagar evento');
    }
  };

  return (
    <div className="container mx-auto py-10 px-4">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Agenda de Cultos</h1>
          <p className="text-muted-foreground mt-2">
            Próximos eventos e escalas da igreja.
          </p>
        </div>
        <ScheduleEventDialog />
      </div>

      {loading ? (
        <div className="text-center py-10">Carregando agenda...</div>
      ) : eventos.length === 0 ? (
        <div className="text-center py-20 border rounded-lg bg-muted/20">
          <CalendarIcon className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-medium">Agenda vazia</h3>
          <p className="text-muted-foreground mb-6">Nenhum culto agendado para os próximos dias.</p>
          <ScheduleEventDialog />
        </div>
      ) : (
        <div className="grid gap-4">
          {eventos.map((evento) => (
            <Card key={evento.id} className="group hover:border-primary/50 transition-colors">
              <div className="flex items-center p-6 justify-between">
                <div className="flex-1 space-y-1">
                  <div className="flex items-center space-x-2">
                     <p className="text-sm font-medium leading-none text-muted-foreground">
                        {format(new Date(evento.data), "EEEE, d 'de' MMMM", { locale: ptBR })}
                     </p>
                  </div>
                  <h3 className="font-semibold text-lg tracking-tight">{evento.titulo}</h3>
                </div>
                
                <div className="flex items-center gap-2">
                    <Button asChild variant="ghost" className="group-hover:bg-primary/5 group-hover:text-primary">
                      <Link href={`/liturgia/evento/${evento.id}`}>
                        Ver Escala <ChevronRight className="ml-2 h-4 w-4" />
                      </Link>
                    </Button>
                    
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive hover:bg-destructive/10">
                            <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Tem a certeza?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Esta ação não pode ser desfeita. Isto irá apagar permanentemente o evento "{evento.titulo}" e toda a sua escala.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction onClick={() => deleteEvent(evento.id)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                            Apagar
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                </div>

              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
