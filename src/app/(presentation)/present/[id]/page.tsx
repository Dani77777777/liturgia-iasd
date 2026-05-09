'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Evento, EscalaItem, Membro } from '@/types/database';
import { Loader2, Music, User } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function PresentationPage() {
  const params = useParams();
  const id = params?.id;

  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  const [escala, setEscala] = useState<EscalaItem[]>([]);
  const escalaRef = useRef<EscalaItem[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [membros, setMembros] = useState<Membro[]>([]);

  const [time, setTime] = useState('');
  const [tempoRestante, setTempoRestante] = useState<number | null>(null); // seconds, can be negative
  const [duracaoTotal, setDuracaoTotal] = useState<number | null>(null);   // total seconds of the activity

  const calcularTempo = (escalaAtual: EscalaItem[]) => {
    const activeItem = escalaAtual.find(i => i.status === 'atual');
    if (!activeItem) {
      setTempoRestante(null);
      setDuracaoTotal(null);
      return;
    }

    const now = new Date();

    if (activeItem.hora_fim_fixa) {
      const [h, m] = activeItem.hora_fim_fixa.split(':').map(Number);
      const fim = new Date(now);
      fim.setHours(h, m, 0, 0);
      const restante = Math.round((fim.getTime() - now.getTime()) / 1000);
      setTempoRestante(restante);

      // Total = from hora_inicio to hora_fim_fixa (if both exist), else from now to fim
      if (activeItem.hora_inicio) {
        const total = Math.round((fim.getTime() - new Date(activeItem.hora_inicio).getTime()) / 1000);
        setDuracaoTotal(total);
      } else {
        setDuracaoTotal(null);
      }
    } else if (activeItem.duracao && activeItem.hora_inicio) {
      const totalMs = activeItem.duracao * 60000;
      const fim = new Date(new Date(activeItem.hora_inicio).getTime() + totalMs);
      setTempoRestante(Math.round((fim.getTime() - now.getTime()) / 1000));
      setDuracaoTotal(activeItem.duracao * 60);
    } else {
      setTempoRestante(null);
      setDuracaoTotal(null);
    }
  };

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
      escalaRef.current = itemsData || [];

      const { data: membrosData } = await supabase.from('dbMembros').select('id, nome');
      setMembros(membrosData || []);

    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const tick = () => {
      setTime(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      calcularTempo(escalaRef.current);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!id) return;
    fetchData();

    const channel = supabase
      .channel(`realtime:evento:${id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'dbEscalas',
        filter: `evento_id=eq.${id}`,
      }, () => {
        fetchData();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [id]);

  if (loading) return <div className="flex h-screen w-screen items-center justify-center bg-black text-white"><Loader2 className="animate-spin h-10 w-10 text-primary" /></div>;
  if (!evento) return <div className="p-10 text-center text-white">Evento não encontrado</div>;

  const formatarContagem = (segundos: number) => {
    const abs = Math.abs(segundos);
    const m = Math.floor(abs / 60).toString().padStart(2, '0');
    const s = (abs % 60).toString().padStart(2, '0');
    return segundos < 0 ? `+${m}:${s}` : `${m}:${s}`;
  };

  const getContagemClasses = (restante: number, total: number | null): string => {
    if (restante < 0) return 'text-red-500 animate-pulse';
    if (!total || total <= 0) return 'text-blue-400';
    const pct = restante / total;
    if (pct <= 0.01) return 'text-red-500 animate-pulse';
    if (pct <= 0.10) return 'text-red-500';
    if (pct <= 0.25) return 'text-amber-400';
    return 'text-blue-400';
  };

  const activeIndex = escala.findIndex(i => i.status === 'atual');

  return (
    <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-8 animate-in fade-in duration-500 relative">

      {/* Welcome screen — nothing active */}
      {activeIndex === -1 && (
        <div className="space-y-6">
          <h1 className="text-6xl font-black tracking-tighter text-white/90">{evento.titulo}</h1>
          <div className="text-8xl font-black font-mono tracking-widest text-white mb-8">
            {time}
          </div>
          <p className="text-2xl text-white/60 uppercase tracking-widest">Aguardando início...</p>
          <div className="mt-12 text-left max-w-2xl mx-auto space-y-4 opacity-50">
            {escala.slice(0, 3).map((item, i) => (
              <div key={item.id} className="flex items-center gap-4 text-xl">
                <span className="font-bold text-primary">{i + 1}.</span> {item.titulo}
              </div>
            ))}
            <div className="text-sm italic">...</div>
          </div>
        </div>
      )}

      {/* Active Item View */}
      {activeIndex !== -1 && (
        <>
          <div className="flex-1 flex flex-col justify-center items-center w-full max-w-5xl">
            <div className="transform scale-110 transition-all duration-500 space-y-6 flex flex-col items-center">

              {/* Current clock — smaller when countdown is active */}
              <div className={cn(
                "font-black font-mono tracking-widest text-white/50",
                tempoRestante !== null ? "text-4xl" : "text-7xl"
              )}>
                {time}
              </div>

              {/* Countdown — bigger than clock */}
              {tempoRestante !== null && (
                <div className={cn(
                  "text-7xl font-black font-mono tracking-widest",
                  getContagemClasses(tempoRestante, duracaoTotal)
                )}>
                  {formatarContagem(tempoRestante)}
                </div>
              )}

              <div className="inline-flex items-center gap-3 px-4 py-1 rounded-full bg-primary/20 text-primary border border-primary/50 text-sm font-bold tracking-wider uppercase">
                {escala[activeIndex].tipo === 'seccao' ? 'Secção' : 'Agora'}
              </div>

              <h1 className={cn(
                "font-black tracking-tight text-white",
                escala[activeIndex].tipo === 'seccao' ? "text-7xl md:text-9xl text-yellow-500" : "text-6xl md:text-8xl"
              )}>
                {escala[activeIndex].titulo}
              </h1>

              {/* Details */}
              <div className="space-y-4 mt-8 w-full">
                {escala[activeIndex].tipo === 'musica' && (
                  <div className="flex flex-col items-center gap-2">
                    <Music className="w-12 h-12 text-blue-400" />
                    <span className="text-4xl md:text-5xl font-light text-blue-300">
                      {escala[activeIndex].musica || "---"}
                    </span>
                  </div>
                )}

                {escala[activeIndex].tipo === 'responsabilidade' && (
                  <div className="flex flex-col items-center gap-2">
                    <User className="w-12 h-12 text-green-400" />
                    <span className="text-4xl md:text-5xl font-light text-green-300">
                      {escala[activeIndex].substituto_id
                        ? escala[activeIndex].substituto?.nome
                        : (escala[activeIndex].membro?.nome || escala[activeIndex].pessoa_nome || "---")}
                    </span>
                  </div>
                )}

                {escala[activeIndex].observacoes && (
                  <div className="mt-8 p-6 bg-white/5 rounded-xl border border-white/10 max-w-3xl mx-auto">
                    <p className="text-2xl md:text-3xl italic text-white/80">
                      "{escala[activeIndex].observacoes}"
                    </p>
                  </div>
                )}

                {/* Start / End times — below details */}
                {(() => {
                  const item = escala[activeIndex];
                  const inicio = item.hora_inicio
                    ? new Date(item.hora_inicio).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })
                    : null;
                  let fim: string | null = null;
                  if (item.hora_fim_fixa) {
                    fim = item.hora_fim_fixa.slice(0, 5);
                  } else if (item.duracao && item.hora_inicio) {
                    const fimDate = new Date(new Date(item.hora_inicio).getTime() + item.duracao * 60000);
                    fim = fimDate.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
                  }
                  const duracao = item.duracao ? `${item.duracao} min` : null;
                  if (!inicio && !fim && !duracao) return null;
                  return (
                    <div className="flex items-center justify-center gap-6 text-white/50 text-xl font-mono mt-4">
                      {inicio && <span>▶ {inicio}</span>}
                      {fim && (
                        <span className={item.hora_fim_fixa ? "text-amber-400/80" : "text-white/40"}>
                          ■ {fim}{item.hora_fim_fixa ? "" : " ~"}
                        </span>
                      )}
                      {!fim && duracao && <span>⏱ {duracao}</span>}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>

          {/* Next Up Preview */}
          {escala[activeIndex + 1] && (
            <div className="absolute bottom-10 right-10 text-right opacity-60">
              <p className="text-sm uppercase tracking-widest text-white/50 mb-1">A Seguir</p>
              <div className="text-xl md:text-2xl font-bold flex items-center justify-end gap-2 text-white">
                {escala[activeIndex + 1].titulo}
              </div>
              {escala[activeIndex + 1].tipo === 'musica' && (
                <div className="text-blue-300 text-lg">{escala[activeIndex + 1].musica}</div>
              )}
              {escala[activeIndex + 1].tipo === 'responsabilidade' && (
                <div className="text-green-300 text-lg">
                  {escala[activeIndex + 1].substituto_id
                    ? escala[activeIndex + 1].substituto?.nome
                    : (escala[activeIndex + 1].membro?.nome || escala[activeIndex + 1].pessoa_nome)}
                </div>
              )}
            </div>
          )}
        </>
      )}

    </div>
  );
}
