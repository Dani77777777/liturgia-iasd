'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { format, isToday } from 'date-fns';
import { toast } from 'sonner';
import { CalendarIcon, ChevronRight, Trash2, CalendarDays, Zap, History, Pencil, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Evento } from '@/types/database';
import { dataParaBD, formatarDataEvento, LOCALE, parseDataEvento } from '@/lib/datas';
import { useChurch } from '@/components/church-provider';
import { usePermissoes } from '@/components/auth-provider';
import { useConfirmar } from '@/components/confirm-provider';
import { ScheduleEventDialog } from '@/components/liturgia/schedule-event-dialog';
import { CalendarioMensal } from '@/components/liturgia/calendario-mensal';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

type Vista = 'hoje' | 'escalas' | 'anteriores' | 'calendario';

const POR_PAGINA = 30;

const VISTAS: Record<Vista, { titulo: string; descricao: string; vazio: string }> = {
  hoje: { titulo: 'Ao vivo — hoje', descricao: 'Cultos de hoje.', vazio: 'Não há cultos agendados para hoje.' },
  escalas: { titulo: 'Próximos cultos', descricao: 'Cultos de hoje em diante.', vazio: 'Não há cultos agendados.' },
  anteriores: { titulo: 'Cultos anteriores', descricao: 'Histórico de cultos, do mais recente para o mais antigo.', vazio: 'Ainda não há cultos anteriores.' },
  calendario: { titulo: 'Calendário', descricao: 'Vista do mês. Use "Exportar mês" para imprimir, guardar em PDF ou enviar por WhatsApp.', vazio: '' },
};

function lerVista(v: string | null): Vista {
  return v === 'hoje' || v === 'anteriores' || v === 'calendario' ? v : 'escalas'; // 'todas' (old links) → próximos
}

/** Groups consecutive events by "month year" for section headers. */
function agruparPorMes(eventos: Evento[]) {
  const grupos: { mes: string; eventos: Evento[] }[] = [];
  for (const e of eventos) {
    const mes = format(parseDataEvento(e.data), "MMMM 'de' yyyy", { locale: LOCALE });
    const ultimo = grupos[grupos.length - 1];
    if (ultimo?.mes === mes) ultimo.eventos.push(e);
    else grupos.push({ mes, eventos: [e] });
  }
  return grupos;
}

function AgendaContent() {
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [loading, setLoading] = useState(true);
  const [temMais, setTemMais] = useState(false);
  const [aCarregarMais, setACarregarMais] = useState(false);
  const { selectedChurchId } = useChurch();
  const permissoes = usePermissoes(selectedChurchId);
  const confirmar = useConfirmar();
  const searchParams = useSearchParams();
  const router = useRouter();

  const vista = lerVista(searchParams.get('view'));

  const carregar = async (desde = 0) => {
    if (!selectedChurchId) return;
    const hoje = dataParaBD(new Date());
    let query = supabase.from('dbEventos').select('*').eq('igreja_id', selectedChurchId);

    if (vista === 'hoje') query = query.eq('data', hoje).order('data');
    else if (vista === 'escalas') query = query.gte('data', hoje).order('data', { ascending: true });
    else query = query.lt('data', hoje).order('data', { ascending: false }).range(desde, desde + POR_PAGINA - 1);

    const { data, error } = await query;
    if (error) {
      toast.error('Erro ao carregar a agenda.');
      return;
    }
    const lista = data || [];
    setEventos(prev => (desde === 0 ? lista : [...prev, ...lista]));
    setTemMais(vista === 'anteriores' && lista.length === POR_PAGINA);
  };

  useEffect(() => {
    if (!selectedChurchId || vista === 'calendario') return; // the calendar loads its own month
    setLoading(true);
    carregar(0).finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChurchId, vista]);

  const carregarMais = async () => {
    setACarregarMais(true);
    await carregar(eventos.length);
    setACarregarMais(false);
  };

  const deleteEvent = async (evento: Evento) => {
    const ok = await confirmar({
      titulo: 'Apagar este culto?',
      descricao: `"${evento.titulo}" e toda a sua escala serão apagados permanentemente.`,
      confirmar: 'Apagar',
      destrutivo: true,
    });
    if (!ok) return;

    const { error } = await supabase.from('dbEventos').delete().eq('id', evento.id);
    if (error) {
      console.error('Error deleting event:', error);
      toast.error('Erro ao apagar o culto.');
      return;
    }
    setEventos(prev => prev.filter(e => e.id !== evento.id));
    toast.success('Culto apagado.');
  };

  const setView = (view: Vista) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('view', view);
    router.push(`/liturgia/agenda?${params.toString()}`);
  };

  const { titulo, descricao, vazio } = VISTAS[vista];
  // "Ao vivo" (where the desktop app starts) goes straight to the controls.
  const destino = (evento: Evento) => `/liturgia/${vista === 'hoje' ? 'evento' : 'culto'}/${evento.id}`;

  return (
    <div className="container mx-auto py-10 px-4">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{titulo}</h1>
          <p className="text-muted-foreground mt-2">{descricao}</p>
        </div>
        {permissoes.editar && <ScheduleEventDialog />}
      </div>

      <div className="flex flex-wrap items-center gap-1 mb-6 bg-muted/50 p-1 rounded-lg w-fit">
        <Button variant={vista === 'hoje' ? 'secondary' : 'ghost'} size="sm" onClick={() => setView('hoje')} className="gap-2">
          <Zap className="h-4 w-4" /> Ao vivo
        </Button>
        <Button variant={vista === 'escalas' ? 'secondary' : 'ghost'} size="sm" onClick={() => setView('escalas')} className="gap-2">
          <CalendarDays className="h-4 w-4" /> Próximos
        </Button>
        <Button variant={vista === 'anteriores' ? 'secondary' : 'ghost'} size="sm" onClick={() => setView('anteriores')} className="gap-2">
          <History className="h-4 w-4" /> Anteriores
        </Button>
        <Button variant={vista === 'calendario' ? 'secondary' : 'ghost'} size="sm" onClick={() => setView('calendario')} className="gap-2">
          <CalendarIcon className="h-4 w-4" /> Calendário
        </Button>
      </div>

      {vista === 'calendario' ? (
        selectedChurchId && <CalendarioMensal igrejaId={selectedChurchId} />
      ) : loading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : eventos.length === 0 ? (
        <div className="text-center py-20 border rounded-lg bg-muted/20">
          <CalendarIcon className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-medium">Nenhum culto encontrado</h3>
          <p className="text-muted-foreground mb-6">{vazio}</p>
          {vista !== 'anteriores' && permissoes.editar && <ScheduleEventDialog />}
        </div>
      ) : (
        <div className="space-y-8">
          {agruparPorMes(eventos).map(grupo => (
            <section key={grupo.mes}>
              {vista !== 'hoje' && (
                <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-3">{grupo.mes}</h2>
              )}
              <div className="grid gap-3">
                {grupo.eventos.map((evento) => (
                  <Card key={evento.id} className="group hover:border-primary/50 transition-colors">
                    <div className="flex items-center p-4 md:p-6 justify-between gap-2">
                      <Link href={destino(evento)} className="flex-1 space-y-1 min-w-0">
                        <p className="text-sm font-medium leading-none text-muted-foreground">
                          {formatarDataEvento(evento.data)}
                          {evento.hora && <> · {evento.hora.slice(0, 5)}</>}
                          {isToday(parseDataEvento(evento.data)) && (
                            <span className="ml-2 inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                              Hoje
                            </span>
                          )}
                        </p>
                        <h3 className="font-semibold text-lg tracking-tight truncate">{evento.titulo}</h3>
                      </Link>

                      <div className="flex items-center gap-1">
                        <Button asChild variant="ghost" className="hidden sm:inline-flex group-hover:bg-primary/5 group-hover:text-primary">
                          <Link href={destino(evento)}>
                            Ver culto <ChevronRight className="ml-2 h-4 w-4" />
                          </Link>
                        </Button>
                        {permissoes.abrirEditar && (
                          <Button asChild variant="ghost" size="icon" title="Editar">
                            <Link href={`/liturgia/evento/${evento.id}/culto`}><Pencil className="h-4 w-4" /></Link>
                          </Button>
                        )}
                        {permissoes.editar && (
                          <Button variant="ghost" size="icon" title="Apagar" onClick={() => deleteEvent(evento)} className="text-muted-foreground hover:text-destructive hover:bg-destructive/10">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          ))}

          {temMais && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={carregarMais} disabled={aCarregarMais}>
                {aCarregarMais && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Carregar mais
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function AgendaPage() {
  return (
    <Suspense fallback={<div className="container mx-auto py-10 px-4 text-center">A carregar...</div>}>
      <AgendaContent />
    </Suspense>
  );
}
