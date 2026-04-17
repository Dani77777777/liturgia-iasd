'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { Evento } from '@/types/database';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ScheduleEventDialog } from '@/components/liturgia/schedule-event-dialog';
import { CalendarIcon, ChevronRight, Trash2, CalendarDays, Zap } from 'lucide-react';
import { format, isToday, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useChurch } from '@/components/church-provider';
import { useSearchParams, useRouter } from 'next/navigation';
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

import { Suspense } from 'react';

function AgendaContent() {
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [loading, setLoading] = useState(true);
  const { selectedChurchId } = useChurch();
  const searchParams = useSearchParams();
  const router = useRouter();
  
  const currentView = searchParams.get('view') || 'todas';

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
        .order('data', { ascending: true });
      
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

  const filteredEventos = useMemo(() => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    
    if (currentView === 'hoje') {
      return eventos.filter(e => format(parseISO(e.data), 'yyyy-MM-dd') === todayStr);
    } else if (currentView === 'escalas') {
      return eventos.filter(e => format(parseISO(e.data), 'yyyy-MM-dd') > todayStr);
    }
    return eventos;
  }, [eventos, currentView]);

  const setView = (view: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('view', view);
    router.push(`/liturgia/agenda?${params.toString()}`);
  };

  const title = currentView === 'hoje' ? 'Ao Vivo - Hoje' : (currentView === 'escalas' ? 'Escalas Agendadas' : 'Todas as Escalas');
  const description = currentView === 'hoje' ? 'Escalas ocorrendo no dia de hoje.' : (currentView === 'escalas' ? 'Próximas escalas agendadas.' : 'Todos os eventos e escalas da igreja.');

  return (
    <div className="container mx-auto py-10 px-4">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
          <p className="text-muted-foreground mt-2">
            {description}
          </p>
        </div>
        <div className="flex gap-2">
            <ScheduleEventDialog />
        </div>
      </div>

      <div className="flex items-center gap-2 mb-6 bg-muted/50 p-1 rounded-lg w-fit">
        <Button 
            variant={currentView === 'todas' ? 'secondary' : 'ghost'} 
            size="sm" 
            onClick={() => setView('todas')}
            className="flex items-center gap-2"
        >
            <CalendarIcon className="h-4 w-4" /> Todas
        </Button>
        <Button 
            variant={currentView === 'hoje' ? 'secondary' : 'ghost'} 
            size="sm" 
            onClick={() => setView('hoje')}
            className="flex items-center gap-2"
        >
            <Zap className="h-4 w-4" /> Ao Vivo
        </Button>
        <Button 
            variant={currentView === 'escalas' ? 'secondary' : 'ghost'} 
            size="sm" 
            onClick={() => setView('escalas')}
            className="flex items-center gap-2"
        >
            <CalendarDays className="h-4 w-4" /> Escalas
        </Button>
      </div>

      {loading ? (
        <div className="text-center py-10">Carregando agenda...</div>
      ) : filteredEventos.length === 0 ? (
        <div className="text-center py-20 border rounded-lg bg-muted/20">
          <CalendarIcon className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-medium">Nenhum evento encontrado</h3>
          <p className="text-muted-foreground mb-6">
            {currentView === 'hoje' ? 'Não existem escalas agendadas para hoje.' : 
             currentView === 'escalas' ? 'Não existem escalas futuras agendadas.' : 
             'Nenhum culto agendado para os próximos dias.'}
          </p>
          <ScheduleEventDialog />
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredEventos.map((evento) => (
            <Card key={evento.id} className="group hover:border-primary/50 transition-colors">
              <div className="flex items-center p-6 justify-between">
                <div className="flex-1 space-y-1">
                  <div className="flex items-center space-x-2">
                     <p className="text-sm font-medium leading-none text-muted-foreground">
                        {format(parseISO(evento.data), "EEEE, d 'de' MMMM", { locale: ptBR })}
                        {isToday(parseISO(evento.data)) && (
                            <span className="ml-2 inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                                Hoje
                            </span>
                        )}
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

export default function AgendaPage() {
  return (
    <Suspense fallback={<div className="container mx-auto py-10 px-4 text-center">Carregando...</div>}>
      <AgendaContent />
    </Suspense>
  );
}

