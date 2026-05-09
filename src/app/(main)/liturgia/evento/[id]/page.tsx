'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Evento, EscalaItem, Membro, EventoCargo } from '@/types/database';
import { PlayCircle, StopCircle, ExternalLink, RefreshCw, Loader2, Music, User, FileText, Edit3, ArrowLeft, Share2, Copy, Check, ChevronUp, ChevronDown, Clock } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import QRCode from "react-qr-code";

export default function EventoViewPage() {
  const params = useParams();
  const id = params?.id;
  
  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  const [escala, setEscala] = useState<EscalaItem[]>([]);
  const [cargos, setCargos] = useState<EventoCargo[]>([]);
  const [membros, setMembros] = useState<Membro[]>([]);
  
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // --- Schedule Item Assignment State ---
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<EscalaItem | null>(null);
  const [assignType, setAssignType] = useState<'member' | 'external'>('member');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('');
  const [externalName, setExternalName] = useState('');
  const [substituteReason, setSubstituteReason] = useState('');
  const [assignLoading, setAssignLoading] = useState(false);
  const [isSubstitutionMode, setIsSubstitutionMode] = useState(false);

  // --- Staff Role Assignment State ---
  const [cargoDialogOpen, setCargoDialogOpen] = useState(false);
  const [selectedCargo, setSelectedCargo] = useState<EventoCargo | null>(null);
  const [cargoAssignType, setCargoAssignType] = useState<'member' | 'external'>('member');

  const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/share/${id}` : '';


  // Realtime + polling fallback: sync with controller and other devices
  useEffect(() => {
    if (!id) return;

    // Full data load on mount (evento, membros, cargos, escala)
    fetchData();

    // Fetch only the escala items (fast, lightweight sync)
    const syncEscala = async () => {
      try {
        const { data, error } = await supabase
          .from('dbEscalas')
          .select(`*, membro:pessoa_id(id, nome), substituto:substituto_id(id, nome)`)
          .eq('evento_id', id)
          .order('ordem');
        if (error || !data) return;
        setEscala(data);
      } catch (e) {
        // Silently ignore sync errors
      }
    };

    // Realtime channel (same pattern as presentation page)
    const channel = supabase
      .channel(`evento-escala-${id}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'dbEscalas',
        filter: `evento_id=eq.${id}`,
      }, () => {
        syncEscala();
      })
      .subscribe();

    // Polling fallback every 3s (works even without Realtime configured in Supabase)
    const pollInterval = setInterval(syncEscala, 3000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(pollInterval);
    };
  }, [id]);

  useEffect(() => {
    // Auto-scroll to active item
    const activeItem = escala.find(i => i.status === 'atual');
    if (activeItem) {
        setTimeout(() => {
            const el = document.getElementById(`card-${activeItem.id}`);
            if (el) {
                el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }, 300);
    }
  }, [escala]);

  const fetchData = async () => {
    try {
      const { data: eventData, error: eventError } = await supabase
        .from('dbEventos')
        .select('*')
        .eq('id', id)
        .single();
      if (eventError) throw eventError;
      setEvento(eventData);

      // Fetch Schedule Items
      const { data: itemsData, error: itemsError } = await supabase
        .from('dbEscalas')
        .select(`*, membro:pessoa_id(id, nome), substituto:substituto_id(id, nome)`)
        .eq('evento_id', id)
        .order('ordem');
      if (itemsError) throw itemsError;
      setEscala(itemsData || []);

      // Fetch Staff/Roles
      const { data: cargosData, error: cargosError } = await supabase
        .from('dbEventoCargos')
        .select(`*, funcao:funcao_id(*), membro:pessoa_id(id, nome), substituto:substituto_id(id, nome)`)
        .eq('evento_id', id);
        
      if (cargosError) console.error(cargosError);
      setCargos(cargosData || []);

      const { data: membrosData } = await supabase.from('dbMembros').select('id, nome').order('nome');
      if (membrosData) {
        setMembros(membrosData.sort((a, b) => a.nome.localeCompare(b.nome)));
      } else {
        setMembros([]);
      }

    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  // --- Handlers: Schedule Item Assignment ---

  const handleOpenAssign = (item: EscalaItem, mode: 'assign' | 'substitute' = 'assign') => {
      setSelectedItem(item);
      setIsSubstitutionMode(mode === 'substitute');
      
      setAssignType('member');
      setSelectedMemberId('');
      setExternalName('');
      setSubstituteReason('');
      
      if (mode === 'substitute') {
          if (item.substituto_id) {
              setAssignType('member');
              setSelectedMemberId(item.substituto_id.toString());
              if (item.motivo_substitucao) setSubstituteReason(item.motivo_substitucao);
          }
      } else {
          if (item.pessoa_id) {
              setAssignType('member');
              setSelectedMemberId(item.pessoa_id.toString());
          } else if (item.pessoa_nome) {
               setAssignType('external');
               setExternalName(item.pessoa_nome);
          }
      }
      
      setAssignDialogOpen(true);
  };

  const handleSaveAssign = async () => {
      if (!selectedItem) return;
      setAssignLoading(true);

      try {
          const updates: any = {};

          if (isSubstitutionMode) {
              if (!selectedMemberId) {
                   alert('Selecione o membro substituto.');
                   setAssignLoading(false);
                   return;
              }
              updates.substituto_id = parseInt(selectedMemberId);
              updates.motivo_substitucao = substituteReason;
              // We do not change status or other fields for substitution
          } else {
              if (assignType === 'member') {
                  if (!selectedMemberId) {
                      alert('Selecione um membro.');
                      setAssignLoading(false);
                      return;
                  }
                  updates.pessoa_id = parseInt(selectedMemberId);
                  updates.pessoa_nome = null;
              } else {
                  if (!externalName.trim()) {
                      alert('Digite o nome da pessoa.');
                      setAssignLoading(false);
                      return;
                  }
                  updates.pessoa_id = null;
                  updates.pessoa_nome = externalName;
              }
              // Clear substitution if we change the main assignment? 
              // Usually yes, new assignment = no substitute yet.
              updates.substituto_id = null;
              updates.motivo_substitucao = null;
          }

          const { error } = await supabase
              .from('dbEscalas')
              .update(updates)
              .eq('id', selectedItem.id);

          if (error) throw error;

          await fetchData();
          setAssignDialogOpen(false);

      } catch (error) {
          console.error('Error saving assignment:', error);
          alert('Erro ao salvar.');
      } finally {
          setAssignLoading(false);
      }
  };

  // --- Handlers: Staff Role Assignment ---

  const handleOpenCargoAssign = (cargo: EventoCargo) => {
      setSelectedCargo(cargo);
      setCargoAssignType('member');
      setSelectedMemberId('');
      setExternalName('');
      setSubstituteReason('');
      
      if (!cargo.pessoa_id && cargo.pessoa_nome) {
          setCargoAssignType('external');
          setExternalName(cargo.pessoa_nome);
      }
      
      setCargoDialogOpen(true);
  };

  const handleSaveCargoAssign = async () => {
      if (!selectedCargo) return;
      setAssignLoading(true);

      try {
          const isSubstitution = !!selectedCargo.pessoa_id;
          const updates: any = {};

          if (isSubstitution) {
              if (!selectedMemberId) {
                  alert('Selecione o membro substituto.');
                  setAssignLoading(false);
                  return;
              }
              updates.substituto_id = parseInt(selectedMemberId);
              updates.motivo_substitucao = substituteReason;
              updates.confirmado = false; 
          } else {
              if (cargoAssignType === 'member') {
                  if (!selectedMemberId) {
                       alert('Selecione um membro.');
                       setAssignLoading(false);
                       return;
                  }
                  updates.pessoa_id = parseInt(selectedMemberId);
                  updates.pessoa_nome = null;
              } else {
                  if (!externalName.trim()) {
                      alert('Digite o nome da pessoa.');
                      setAssignLoading(false);
                      return;
                  }
                  updates.pessoa_id = null;
                  updates.pessoa_nome = externalName;
              }
              updates.confirmado = true; 
          }

          const { error } = await supabase
              .from('dbEventoCargos')
              .update(updates)
              .eq('id', selectedCargo.id);

          if (error) throw error;

          await fetchData();
          setCargoDialogOpen(false);

      } catch (error) {
          console.error('Error saving cargo assignment:', error);
          alert('Erro ao salvar cargo.');
      } finally {
          setAssignLoading(false);
      }
  };

  // --- Handlers: Timeline Control ---

  const handleSetCurrent = async (itemId: number | null) => {
    const now = new Date().toISOString();

    // Optimistic UI Update first for speed
    setEscala(prev => prev.map(item => ({
        ...item,
        status: item.id === itemId ? 'atual' : (item.status === 'atual' ? 'concluido' : item.status),
        hora_inicio: item.id === itemId ? now : item.hora_inicio,
    })));

    setLoading(true);
    try {
        await supabase
            .from('dbEscalas')
            .update({ status: 'concluido' })
            .eq('evento_id', id)
            .eq('status', 'atual');

        if (itemId) {
            await supabase
                .from('dbEscalas')
                .update({ status: 'atual', hora_inicio: now })
                .eq('id', itemId);
        }

    } catch (e) {
        console.error(e);
        fetchData(); // Revert/Refresh on error
    } finally {
        setLoading(false);
    }
  };

  const handleReset = async () => {
    if (!confirm('Tem a certeza que deseja reiniciar o culto? Isto irá repor o estado de todos os itens.')) return;

    setLoading(true);
    try {
        await supabase
            .from('dbEscalas')
            .update({ status: null, hora_inicio: null })
            .eq('evento_id', id);

        setEscala(prev => prev.map(item => ({ ...item, status: undefined, hora_inicio: null })));
    } catch (e) {
        console.error(e);
    } finally {
        setLoading(false);
    }
  };

  const handleNext = () => {
      const currentIndex = escala.findIndex(i => i.status === 'atual');
      let nextIndex = -1;

      if (currentIndex === -1) {
          nextIndex = escala.findIndex(i => i.tipo !== 'seccao');
      } else {
          for (let i = currentIndex + 1; i < escala.length; i++) {
              if (escala[i].tipo !== 'seccao') {
                  nextIndex = i;
                  break;
              }
          }
      }

      if (nextIndex !== -1) {
          handleSetCurrent(escala[nextIndex].id);
      }
  };

  const handlePrevious = () => {
      const currentIndex = escala.findIndex(i => i.status === 'atual');
      if (currentIndex === -1) return;

      let prevIndex = -1;
      for (let i = currentIndex - 1; i >= 0; i--) {
          if (escala[i].tipo !== 'seccao') {
              prevIndex = i;
              break;
          }
      }

      if (prevIndex !== -1) {
          handleSetCurrent(escala[prevIndex].id);
      } else {
          handleSetCurrent(null);
      }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };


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

  if (loading && escala.length === 0 && !evento) return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin h-8 w-8" /></div>;
  if (!evento && !loading) return <div className="p-10 text-center">Evento não encontrado</div>;

  return (
    <div className="min-h-screen bg-background p-4 md:p-8 pb-32">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4 border-b pb-6">
        <div className="flex items-center gap-4">
             <Button variant="ghost" size="icon" asChild>
                <Link href="/liturgia/agenda"><ArrowLeft className="h-5 w-5" /></Link>
            </Button>
            <div>
                <h1 className="text-4xl font-bold tracking-tight">
                    {evento?.titulo || "Culto"}
                </h1>
                <p className="text-muted-foreground text-xl mt-1">
                    {evento?.data && format(parseISO(evento.data), "EEEE, d 'de' MMMM", { locale: ptBR })}
                </p>
            </div>
        </div>

        <div className="flex gap-2 flex-wrap">
            <Button variant="outline" className="gap-2" onClick={handleReset} title="Reiniciar estado do culto">
                <RefreshCw className="w-4 h-4" />
                <span className="hidden sm:inline">Reiniciar</span>
            </Button>
            <Button variant="outline" className="gap-2" onClick={() => setIsShareOpen(true)}>
                <Share2 className="w-4 h-4" />
                <span className="hidden sm:inline">Partilhar</span>
            </Button>
            <Button variant="outline" asChild className="gap-2">
                <Link href={`/present/${id}`} target="_blank">
                    <ExternalLink className="w-4 h-4" />
                    <span className="hidden sm:inline">Projeção</span>
                </Link>
            </Button>
            <Button variant="default" asChild className="gap-2">
                <Link href={`/liturgia/evento/${id}/editar`}>
                    <Edit3 className="w-4 h-4" />
                    <span className="hidden sm:inline">Editar</span>
                </Link>
            </Button>
        </div>
      </div>

      <div className="space-y-6 max-w-5xl mx-auto">
        
        {/* STAFF / EQUIPA SECTION */}
        {cargos.length > 0 && (
            <div className="mb-8">
                <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                    <User className="h-6 w-6 text-primary" /> Equipa de Apoio / Staff
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {cargos.map(cargo => (
                        <Card key={cargo.id} className="overflow-hidden border shadow-sm hover:shadow-md transition-shadow">
                            <CardContent className="p-4 relative">
                                <div className="flex justify-between items-start mb-2">
                                     <Badge className="text-white" style={{ backgroundColor: cargo.funcao?.cor || 'gray' }}>
                                        {cargo.funcao?.nome}
                                    </Badge>
                                    <Button variant="ghost" size="icon" className="h-6 w-6 -mr-2 -mt-2" onClick={() => handleOpenCargoAssign(cargo)}>
                                        <Edit3 className="w-3 h-3" />
                                    </Button>
                                </div>
                                
                                <div className="text-lg font-medium truncate">

                                     {cargo.substituto_id ? (
                                         <div className="flex flex-col">
                                             <span className="line-through text-muted-foreground text-sm">
                                                 {cargo.membro?.nome || membros.find(m => m.id === cargo.pessoa_id)?.nome}
                                             </span>
                                             <span className="text-primary font-bold flex items-center gap-1">
                                                 {cargo.substituto?.nome || membros.find(m => m.id === cargo.substituto_id)?.nome}
                                             </span>
                                         </div>
                                     ) : (
                                         cargo.pessoa_id 
                                            ? (cargo.membro?.nome || membros.find(m => m.id === cargo.pessoa_id)?.nome) 
                                            : cargo.pessoa_nome || <span className="text-muted-foreground italic text-sm font-normal">Não definido</span>
                                     )}
                                </div>

                                {cargo.confirmado && (
                                    <div className="absolute bottom-2 right-2 text-green-500">
                                        <Check className="w-4 h-4" />
                                    </div>
                                )}

                                {cargo.substituto_id && cargo.motivo_substitucao && (
                                     <div className="mt-2 text-xs text-muted-foreground italic">
                                         Obs: {cargo.motivo_substitucao}
                                     </div>
                                )}
                            </CardContent>
                        </Card>
                    ))}
                </div>
                <div className="my-8 border-b border-border/50" />
            </div>
        )}

        {/* TIMELINE SECTION */}
        {escala.map((item, index) => {
            if (item.tipo === 'seccao') {
                return (
                    <div key={item.id} className="mt-12 mb-6 border-b-2 border-primary/20 pb-2">
                        <h2 className="text-3xl font-bold tracking-tight text-primary">{item.titulo}</h2>
                    </div>
                );
            }

            return (
                <Card id={`card-${item.id}`} key={item.id} className={cn(
                    "transition-all duration-300 border-l-8 shadow-sm scroll-mt-24",
                    item.status === 'atual' ? "border-l-red-500 bg-red-50/50 dark:bg-red-900/10 ring-2 ring-red-500" : 
                    (item.status === 'concluido' ? "border-l-gray-300 opacity-60" : "hover:bg-accent/5"),
                    
                    !item.status && item.tipo === 'musica' && "border-l-blue-500",
                    !item.status && item.tipo === 'responsabilidade' && "border-l-green-500",
                    !item.status && item.tipo === 'fixo' && "border-l-gray-300"
                )}>
                    <CardContent className="p-6 flex items-center gap-6 relative">
                        
                        {item.status === 'atual' && (
                            <div className="absolute top-0 right-0 bg-red-500 text-white text-xs font-bold px-3 py-1 rounded-bl-lg animate-pulse uppercase tracking-widest">
                                NO AR
                            </div>
                        )}

                        <div className="flex flex-col items-center justify-center min-w-[4rem]">
                            <div className={cn(
                                "w-12 h-12 rounded-full flex items-center justify-center font-bold text-xl",
                                item.status === 'atual' ? "bg-red-100 text-red-600" : "bg-muted text-foreground/80"
                            )}>
                                {index + 1}
                            </div>
                             <div className="mt-2 text-muted-foreground opacity-50 flex flex-col items-center gap-1">
                                {item.tipo === 'musica' && <Music className="w-5 h-5" />}
                                {item.tipo === 'responsabilidade' && <User className="w-5 h-5" />}
                                {item.tipo === 'fixo' && <FileText className="w-5 h-5" />}
                            </div>
                        </div>

                        <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                                <h3 className="text-xl md:text-2xl font-semibold">{item.titulo}</h3>
                            </div>
                            {(() => {
                                const { inicio, fim, duracao } = formatarTempoItem(item);
                                if (!inicio && !fim && !duracao) return null;
                                return (
                                    <div className="flex items-center gap-3 mb-3 text-xs text-muted-foreground flex-wrap">
                                        <Clock className="w-3 h-3 shrink-0" />
                                        {inicio && <span>Início: <strong>{inicio}</strong></span>}
                                        {fim && (
                                            <span className={item.hora_fim_fixa ? "text-amber-600 dark:text-amber-400 font-semibold" : ""}>
                                                Fim: <strong>{fim}</strong>{item.hora_fim_fixa ? " (fixo)" : " (aprox.)"}
                                            </span>
                                        )}
                                        {!fim && duracao && <span>Duração: <strong>{duracao}</strong></span>}
                                    </div>
                                );
                            })()}
                            
                            <div className="text-xl md:text-3xl text-foreground/90 font-light flex flex-col gap-1">
                                {item.tipo === 'musica' && (
                                    <span className={item.musica ? "text-blue-600 dark:text-blue-400 font-medium" : "text-muted-foreground italic text-lg"}>
                                        {item.musica || "(Música não definida)"}
                                    </span>
                                )}
                                {item.tipo === 'responsabilidade' && (
                                    <div className="flex flex-col items-start gap-1">
                                        <div className="flex items-center gap-2 group cursor-pointer" onClick={() => handleOpenAssign(item)}>
                                            <span className={(item.pessoa_id || item.pessoa_nome) ? "text-green-600 dark:text-green-400 font-medium hover:underline flex flex-col items-start" : "text-muted-foreground italic text-lg hover:underline decoration-dashed"}>
                                                {item.substituto_id ? (
                                                    <>
                                                        <span className="line-through text-muted-foreground text-sm font-normal">
                                                            {item.membro?.nome || item.pessoa_nome}
                                                        </span>
                                                        <span className="flex items-center gap-1 font-bold">
                                                            {item.substituto?.nome}
                                                            <Badge variant="outline" className="text-[10px] h-4 px-1 py-0 border-green-200 bg-green-50 text-green-700">Sub</Badge>
                                                        </span>
                                                    </>
                                                ) : (
                                                    item.pessoa_id 
                                                        ? (item.membro?.nome || membros.find(m => m.id === item.pessoa_id)?.nome) 
                                                        : item.pessoa_nome || "(Clique para definir pessoa)"
                                                )}
                                            </span>
                                            {!item.pessoa_id && !item.pessoa_nome && <Edit3 className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />}
                                        </div>

                                    </div>
                                )}
                                {item.tipo === 'fixo' && item.observacoes && (
                                    <span className="text-muted-foreground italic text-lg">
                                        {item.observacoes}
                                    </span>
                                )}
                            </div>
                            {item.tipo !== 'fixo' && item.observacoes && (
                                <div className="mt-3 text-sm text-muted-foreground bg-muted/30 p-2 rounded inline-block">
                                    <span className="font-semibold mr-1">Obs:</span> {item.observacoes}
                                </div>
                            )}
                        </div>

                        <div className="flex flex-col gap-2">
                             {item.tipo === 'responsabilidade' && item.pessoa_id && (
                                 <Button 
                                    size="sm" 
                                    variant="ghost" 
                                    className="text-xs text-muted-foreground hover:bg-yellow-50 hover:text-yellow-600"
                                    onClick={() => handleOpenAssign(item, 'substitute')}
                                >
                                    <RefreshCw className="w-3 h-3 mr-1" /> Substituir
                                 </Button>
                             )}


                             {item.status === 'atual' ? (
                                <Button size="sm" variant="destructive" onClick={() => handleSetCurrent(null)}>
                                    <StopCircle className="w-4 h-4 mr-2" /> Parar
                                </Button>
                            ) : (
                                <Button 
                                    size="sm" 
                                    variant={item.status === 'concluido' ? "ghost" : "secondary"}
                                    onClick={() => handleSetCurrent(item.id)}
                                >
                                    <PlayCircle className="w-4 h-4 mr-2" /> 
                                    {item.status === 'concluido' ? "Repetir" : "Iniciar"}
                                </Button>
                            )}
                        </div>

                    </CardContent>
                </Card>
            );
        })}
      </div>
      
      {/* Footer Navigation */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-background/95 backdrop-blur border-t shadow-lg flex justify-center items-center gap-4 z-50">
           <Button size="lg" variant="secondary" onClick={handlePrevious} className="w-40 shadow-sm border">
               <ChevronUp className="w-5 h-5 mr-2" /> Anterior
           </Button>
           
           <div className="h-8 w-[1px] bg-border mx-2" />

           <Button size="lg" variant="default" onClick={handleNext} className="w-40 shadow-md bg-blue-600 hover:bg-blue-700 text-white">
               Próximo <ChevronDown className="w-5 h-5 ml-2" />
           </Button>
      </div>

      {/* Share Dialog */}
      <Dialog open={isShareOpen} onOpenChange={setIsShareOpen}>
        <DialogContent className="sm:max-w-md">
            <DialogHeader>
                <DialogTitle>Partilhar Escala</DialogTitle>
                <DialogDescription>
                    Partilhe este código QR ou link com os diáconos e participantes.
                </DialogDescription>
            </DialogHeader>
            <div className="flex items-center justify-center py-6">
                <div className="p-4 bg-white rounded-lg shadow-sm w-48 h-48 flex items-center justify-center border">
                     <QRCode value={shareUrl} size={160} />
                </div>
            </div>
            <div className="flex items-center space-x-2">
                <div className="grid flex-1 gap-2">
                    <Label htmlFor="link" className="sr-only">Link</Label>
                    <Input id="link" defaultValue={shareUrl} readOnly />
                </div>
                <Button size="sm" className="px-3" onClick={handleCopy}>
                    <span className="sr-only">Copiar</span>
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
            </div>
            <DialogFooter className="sm:justify-between sm:space-x-2">
                 <Button type="button" variant="secondary" onClick={() => window.open(shareUrl, '_blank')}>
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Abrir Página
                </Button>
                <Button type="button" variant="ghost" onClick={() => setIsShareOpen(false)}>
                    Fechar
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    {/* Assignment (Schedule Item) Dialog */}
    <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>
                    {isSubstitutionMode ? `Substituir em: ${selectedItem?.titulo}` : selectedItem?.titulo}
                </DialogTitle>
            </DialogHeader>
            
            <div className="grid gap-4 py-4">
                <div className="flex items-center space-x-2 pb-4 border-b">
                        {!isSubstitutionMode && (
                            <>
                                <Button 
                                variant={assignType === 'member' ? 'default' : 'outline'} 
                                size="sm"
                                onClick={() => setAssignType('member')}
                                >
                                Membro da Igreja
                                </Button>
                                <Button 
                                variant={assignType === 'external' ? 'default' : 'outline'} 
                                size="sm"
                                onClick={() => setAssignType('external')}
                                >
                                Pessoa Externa / Outro
                                </Button>
                            </>
                        )}
                        {isSubstitutionMode && (
                             <Badge variant="secondary">Substituição por Membro</Badge>
                        )}
                </div>
                
                {assignType === 'member' && (
                    <div className="grid gap-2">
                        <Label>Selecione o Membro</Label>
                        <Select onValueChange={setSelectedMemberId} value={selectedMemberId}>
                            <SelectTrigger>
                                <SelectValue placeholder="Selecione..." />
                            </SelectTrigger>
                            <SelectContent>
                                {membros.map(m => (
                                    <SelectItem key={m.id} value={m.id.toString()}>{m.nome}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                )}

                {assignType === 'external' && (
                    <div className="grid gap-2">
                        <Label>Nome da Pessoa</Label>
                        <Input 
                            value={externalName} 
                            onChange={(e) => setExternalName(e.target.value)} 
                            placeholder="Digite o nome..." 
                        />
                    </div>
                )}

                {isSubstitutionMode && (
                    <div className="grid gap-2">
                        <Label>Motivo da Substituição</Label>
                        <Textarea 
                            value={substituteReason} 
                            onChange={(e) => setSubstituteReason(e.target.value)} 
                            placeholder="Ex: Doença, Imprevisto..." 
                        />
                    </div>
                )}
            </div>

            <DialogFooter>
                <Button variant="outline" onClick={() => setAssignDialogOpen(false)}>Cancelar</Button>
                <Button onClick={handleSaveAssign} disabled={assignLoading}>
                     {assignLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                     Salvar
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    {/* Staff Role Assignment Dialog */}
    <Dialog open={cargoDialogOpen} onOpenChange={setCargoDialogOpen}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>
                    {selectedCargo?.pessoa_id ? 'Substituir Cargos' : 'Definir Cargo'}
                </DialogTitle>
                <DialogDescription>
                    {selectedCargo?.funcao?.nome}
                </DialogDescription>
            </DialogHeader>
            
            <div className="grid gap-4 py-4">
                {!selectedCargo?.pessoa_id && selectedCargo?.funcao?.permite_externo && (
                    <div className="flex items-center space-x-2 pb-4 border-b">
                         <Button 
                            variant={cargoAssignType === 'member' ? 'default' : 'outline'} 
                            size="sm"
                            onClick={() => setCargoAssignType('member')}
                         >
                            Membro da Igreja
                         </Button>
                         <Button 
                            variant={cargoAssignType === 'external' ? 'default' : 'outline'} 
                            size="sm"
                            onClick={() => setCargoAssignType('external')}
                         >
                            Pessoa Externa / Outro
                         </Button>
                    </div>
                )}

                {(cargoAssignType === 'member' || !!selectedCargo?.pessoa_id) && (
                    <div className="grid gap-2">
                        <Label>Selecione o Membro {!!selectedCargo?.pessoa_id && '(Substituto)'}</Label>
                        <Select onValueChange={setSelectedMemberId} value={selectedMemberId}>
                            <SelectTrigger>
                                <SelectValue placeholder="Selecione..." />
                            </SelectTrigger>
                            <SelectContent>
                                {membros.map(m => (
                                    <SelectItem key={m.id} value={m.id.toString()}>{m.nome}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                )}

                {cargoAssignType === 'external' && !selectedCargo?.pessoa_id && (
                    <div className="grid gap-2">
                        <Label>Nome da Pessoa</Label>
                        <Input 
                            value={externalName} 
                            onChange={(e) => setExternalName(e.target.value)} 
                            placeholder="Digite o nome..." 
                        />
                    </div>
                )}

                {!!selectedCargo?.pessoa_id && (
                    <div className="grid gap-2">
                        <Label>Motivo da Substituição</Label>
                        <Textarea 
                            value={substituteReason} 
                            onChange={(e) => setSubstituteReason(e.target.value)} 
                            placeholder="Ex: Doença, Viagem..." 
                        />
                    </div>
                )}
            </div>

            <DialogFooter>
                <Button variant="outline" onClick={() => setCargoDialogOpen(false)}>Cancelar</Button>
                <Button onClick={handleSaveCargoAssign} disabled={assignLoading}>
                     {assignLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                     Salvar
                </Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>

    </div>
  );
}
