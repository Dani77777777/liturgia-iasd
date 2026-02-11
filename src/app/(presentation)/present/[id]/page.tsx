'use client';

import { useEffect, useState } from 'react';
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
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [membros, setMembros] = useState<Membro[]>([]);
  
  const [time, setTime] = useState('');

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

      const { data: membrosData } = await supabase.from('dbMembros').select('id, nome');
      setMembros(membrosData || []);

    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Clock timer with seconds
    const updateTime = () => {
        setTime(new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }
    updateTime();
    const timer = setInterval(updateTime, 1000);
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

  if (loading) return <div className="flex h-screen w-screen items-center justify-center bg-black text-white"><Loader2 className="animate-spin h-10 w-10 text-primary" /></div>;
  if (!evento) return <div className="p-10 text-center text-white">Evento não encontrado</div>;

  // Find active item index
  const activeIndex = escala.findIndex(i => i.status === 'atual');
  
  return (
    <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-8 animate-in fade-in duration-500 relative">
      
      {/* If nothing active, show Welcome Screen or List */}
      {activeIndex === -1 && (
          <div className="space-y-6">
              <h1 className="text-6xl font-black tracking-tighter text-white/90">{evento.titulo}</h1>
              
              {/* Clock centered on welcome screen too */}
              <div className="text-8xl font-black font-mono tracking-widest text-white mb-8">
                  {time}
              </div>

              <p className="text-2xl text-white/60 uppercase tracking-widest">Aguardando início...</p>
              
               <div className="mt-12 text-left max-w-2xl mx-auto space-y-4 opacity-50">
                   {escala.slice(0, 3).map((item, i) => (
                       <div key={item.id} className="flex items-center gap-4 text-xl">
                           <span className="font-bold text-primary">{i+1}.</span> {item.titulo}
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
                
                {/* Current */}
                <div className="transform scale-110 transition-all duration-500 space-y-6 flex flex-col items-center">
                    
                    {/* Big Clock Centered */}
                    <div className="text-7xl font-black font-mono tracking-widest text-white/50 mb-2">
                        {time}
                    </div>

                    <div className="inline-flex items-center gap-3 px-4 py-1 rounded-full bg-primary/20 text-primary border border-primary/50 text-sm font-bold tracking-wider uppercase mb-4">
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
