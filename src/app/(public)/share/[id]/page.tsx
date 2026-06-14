'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Evento, EscalaItem, Membro, EventoCargo } from '@/types/database';
import { Loader2, Calendar, User, Music, Printer, Users, Clock } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge'; // Now using absolute path alias

export default function SharePage() {
  const params = useParams();
  const id = params?.id;
  
  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  const [escala, setEscala] = useState<EscalaItem[]>([]);
  const [cargos, setCargos] = useState<EventoCargo[]>([]);
  const [membros, setMembros] = useState<Membro[]>([]);

  const fetchData = async () => {
    try {
      const { data: eventData, error: eventError } = await supabase
        .from('dbEventos')
        .select('*')
        .eq('id', id)
        .single();
      if (eventError) throw eventError;
      setEvento(eventData);

      const { data: itemsData, error: itemsError } = await supabase
        .from('dbEscalas')
        .select(`*, membro:pessoa_id(id, nome), substituto:substituto_id(id, nome)`)
        .eq('evento_id', id)
        .order('ordem');
      if (itemsError) throw itemsError;
      setEscala(itemsData || []);

      const { data: cargosData } = await supabase
        .from('dbEventoCargos')
        .select(`*, funcao:funcao_id(*), membro:pessoa_id(id, nome), substituto:substituto_id(id, nome)`)
        .eq('evento_id', id);
        
      setCargos(cargosData || []);

      const { data: membrosData } = await supabase.from('dbMembros').select('id, nome');
      setMembros(membrosData || []);

    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!id) return;

    fetchData();

    // Subscribe to realtime changes
    const channel = supabase
        .channel(`realtime:evento:share:${id}`)
        .on('postgres_changes', { 
            event: '*', 
            schema: 'public', 
            table: 'dbEscalas', 
            filter: `evento_id=eq.${id}` 
        }, (payload) => {
            console.log('Realtime update:', payload);
            fetchData();
        })
        .subscribe();

    return () => {
        supabase.removeChannel(channel);
    };
  }, [id]);

  const formatarTempoItem = (item: EscalaItem): { inicio: string | null; fim: string | null; duracao: string | null } => {
    const inicio = item.hora_inicio
        ? new Date(item.hora_inicio).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })
        : null;

    let fim: string | null = null;
    if (item.hora_fim_fixa) {
        fim = item.hora_fim_fixa.slice(0, 5); // HH:MM from HH:MM:SS
    } else if (item.duracao && item.hora_inicio) {
        const fimDate = new Date(new Date(item.hora_inicio).getTime() + item.duracao * 60000);
        fim = fimDate.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
    }

    const duracao = item.duracao ? `${item.duracao} min` : null;

    return { inicio, fim, duracao };
  };

  if (loading) return <div className="flex h-screen items-center justify-center bg-white"><Loader2 className="animate-spin h-8 w-8 text-zinc-500" /></div>;
  if (!evento) return <div className="p-10 text-center">Evento não encontrado</div>;

  return (
    <div className="min-h-screen bg-white text-zinc-900 p-4 max-w-3xl mx-auto font-sans transition-colors duration-500">
      
      {/* Print Header - Simplified */}
      <div className="print:hidden mb-6 flex justify-end items-center sticky top-0 bg-white/95 backdrop-blur z-10 py-2 border-b">
         <div className="flex gap-2">
            <Button onClick={() => window.print()} variant="outline" size="sm">
                <Printer className="h-4 w-4 mr-2" /> Imprimir
            </Button>
         </div>
      </div>

      <div className="border-b-2 border-zinc-900 pb-4 mb-6">
        <h1 className="text-3xl font-bold uppercase tracking-tight">{evento.titulo}</h1>
        <div className="flex items-center gap-2 text-zinc-600 mt-2 font-medium">
            <Calendar className="h-4 w-4" />
            {format(parseISO(evento.data), "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR })}
        </div>
      </div>

      {cargos.length > 0 && (
          <div className="mb-8 p-4 bg-zinc-50 rounded-lg border border-zinc-200">
              <h2 className="text-lg font-bold uppercase text-zinc-900 mb-4 flex items-center gap-2">
                  <Users className="w-5 h-5" /> Equipa de Apoio
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {cargos.map(cargo => (
                      <div key={cargo.id} className="flex flex-col">
                          <span className="text-xs font-bold uppercase text-zinc-500 tracking-wider">
                              {cargo.funcao?.nome}
                          </span>
                          <span className="font-medium text-zinc-900">
                              {/* Logic: Show Substitute > Original > External Name > Not Defined */}
                              {cargo.substituto_id 
                                  ? (cargo.substituto?.nome || membros.find(m => m.id === cargo.substituto_id)?.nome)
                                  : (cargo.pessoa_id 
                                      ? (cargo.membro?.nome || membros.find(m => m.id === cargo.pessoa_id)?.nome)
                                      : cargo.pessoa_nome || "---")
                              }
                          </span>
                      </div>
                  ))}
              </div>
          </div>
      )}

      <div className="space-y-1">
        {escala.map((item, index) => {
             if (item.tipo === 'seccao') {
                return (
                    <div key={item.id} className="mt-8 mb-4 pt-4 border-t-2 border-zinc-900">
                        <h2 className="text-xl font-bold uppercase text-zinc-900">{item.titulo}</h2>
                    </div>
                );
            }

            const isActive = item.status === 'atual';
            const isDone = item.status === 'concluido';

            // Auto-scroll effect for active item
            if (isActive) {
                // Use a timeout to ensure render is complete, or just strict ID lookup
                setTimeout(() => {
                    const el = document.getElementById(`item-${item.id}`);
                    if (el) {
                        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                }, 500);
            }

            return (
                <div 
                    key={item.id} 
                    id={`item-${item.id}`}
                    className={cn(
                        "flex items-start py-4 px-3 rounded-lg border-b border-zinc-100 last:border-0 transition-all duration-500",
                        isActive ? "bg-blue-50 border-l-4 border-l-blue-600 shadow-sm scale-[1.02]" : "hover:bg-zinc-50",
                        isDone ? "opacity-60 grayscale" : ""
                    )}
                >
                    <div className="w-8 pt-1 text-zinc-400 font-bold text-xs">
                        {index + 1}
                    </div>
                    
                    <div className="flex-1 grid grid-cols-12 gap-4">
                        <div className="col-span-12 sm:col-span-5 relative">
                             {isActive && (
                                <Badge className="mb-2 bg-blue-600 animate-pulse print:hidden">
                                    EM CURSO
                                </Badge>
                             )}
                             <div className={cn("font-semibold text-lg", isActive ? "text-blue-900" : "text-zinc-800")}>
                                {item.titulo}
                            </div>
                            {(() => {
                                const { inicio, fim, duracao } = formatarTempoItem(item);
                                if (!inicio && !fim && !duracao) return null;
                                return (
                                    <div className="flex items-center gap-2 mt-1 text-xs text-zinc-500 flex-wrap">
                                        <Clock className="w-3 h-3 shrink-0" />
                                        {inicio && <span>Início: <strong>{inicio}</strong></span>}
                                        {fim && (
                                            <span className={item.hora_fim_fixa ? "text-amber-600 font-semibold" : ""}>
                                                Fim: <strong>{fim}</strong>{item.hora_fim_fixa ? " (fixo)" : " (aprox.)"}
                                            </span>
                                        )}
                                        {!fim && duracao && <span>Duração: <strong>{duracao}</strong></span>}
                                    </div>
                                );
                            })()}
                            {item.tipo === 'fixo' && item.observacoes && (
                                <span className="block text-sm font-normal italic text-zinc-500 mt-1">{item.observacoes}</span>
                            )}
                        </div>
                        
                        <div className="col-span-12 sm:col-span-7 flex flex-col justify-center">
                             {item.tipo === 'musica' && (
                                <div className="flex items-center gap-2 font-medium text-lg">
                                    <Music className={cn("h-4 w-4", isActive ? "text-blue-600" : "text-blue-500")} />
                                    <span className={isActive ? "text-blue-900" : "text-zinc-700"}>{item.musica || "---"}</span>
                                </div>
                             )}
                             
                             {item.tipo === 'responsabilidade' && (
                                 <div className="flex items-center gap-2 font-medium text-lg">
                                    <User className={cn("h-4 w-4", isActive ? "text-green-600" : "text-green-600")} />
                                    <span className={isActive ? "text-green-900" : "text-zinc-700"}>
                                        {item.substituto_id 
                                            ? (item.substituto?.nome) 
                                            : (item.membro?.nome || item.pessoa_nome || "---")}
                                    </span>
                                 </div>
                             )}

                             {/* Obs for others */}
                             {item.tipo !== 'fixo' && item.observacoes && (
                                 <p className="text-zinc-500 text-sm italic mt-2 bg-zinc-100/50 p-2 rounded block">
                                     {item.observacoes}
                                 </p>
                             )}
                        </div>
                    </div>
                </div>
            );
        })}
      </div>

      <div className="mt-12 text-center text-xs text-zinc-400 border-t pt-4 pb-8">
        Acompanhe em tempo real
      </div>
    </div>
  );
}
