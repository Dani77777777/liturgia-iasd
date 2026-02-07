'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Evento, EscalaItem, Membro } from '@/types/database';
import { PlayCircle, StopCircle, ExternalLink, RefreshCw, Loader2, Music, User, FileText, Edit3, ArrowLeft, Share2, Copy, Check, ChevronUp, ChevronDown } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import QRCode from "react-qr-code";

export default function EventoViewPage() {
  const params = useParams();
  const id = params?.id;
  
  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  const [escala, setEscala] = useState<EscalaItem[]>([]);
  const [membros, setMembros] = useState<Membro[]>([]);
  
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/share/${id}` : '';

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  useEffect(() => {
    if (id) fetchData();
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
  }, [escala]); // Re-run when scale updates (e.g. status changes)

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
        .select(`*, membro:pessoa_id(id, nome)`)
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

  const handleSetCurrent = async (itemId: number | null) => {
    // Optimistic UI Update first for speed
    setEscala(prev => prev.map(item => ({
        ...item,
        status: item.id === itemId ? 'atual' : (item.status === 'atual' ? 'concluido' : item.status)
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
                .update({ status: 'atual' })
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
            .update({ status: null }) // Or 'pendente' if strict enum
            .eq('evento_id', id);
            
        setEscala(prev => prev.map(item => ({ ...item, status: undefined })));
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
          // If nothing active, find first non-section item
          nextIndex = escala.findIndex(i => i.tipo !== 'seccao');
      } else {
          // Find next non-section item after current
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
      // Find previous non-section item before current
      for (let i = currentIndex - 1; i >= 0; i--) {
          if (escala[i].tipo !== 'seccao') {
              prevIndex = i;
              break;
          }
      }

      if (prevIndex !== -1) {
          handleSetCurrent(escala[prevIndex].id);
      } else {
          // If no previous item, just stop current? Or do nothing?
          // Let's just stop/deselect current if we are at the start
          handleSetCurrent(null);
      }
  };


  if (loading && escala.length === 0) return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin h-8 w-8" /></div>;
  if (!evento) return <div className="p-10 text-center">Evento não encontrado</div>;

  return (
    <div className="min-h-screen bg-background p-4 md:p-8 pb-32">
      
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4 border-b pb-6">
        <div className="flex items-center gap-4">
             <Button variant="ghost" size="icon" asChild>
                <Link href="/liturgia/agenda"><ArrowLeft className="h-5 w-5" /></Link>
            </Button>
            <div>
                <h1 className="text-4xl font-bold tracking-tight">
                    {evento.titulo || "Culto"}
                </h1>
                <p className="text-muted-foreground text-xl mt-1">
                    {format(new Date(evento.data), "EEEE, d 'de' MMMM", { locale: ptBR })}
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
                             <div className="mt-2 text-muted-foreground opacity-50">
                                {item.tipo === 'musica' && <Music className="w-5 h-5" />}
                                {item.tipo === 'responsabilidade' && <User className="w-5 h-5" />}
                                {item.tipo === 'fixo' && <FileText className="w-5 h-5" />}
                            </div>
                        </div>

                        <div className="flex-1">
                            <h3 className="text-xl md:text-2xl font-semibold mb-2">{item.titulo}</h3>
                            <div className="text-xl md:text-3xl text-foreground/90 font-light">
                                {item.tipo === 'musica' && (
                                    <span className={item.musica ? "text-blue-600 dark:text-blue-400 font-medium" : "text-muted-foreground italic text-lg"}>
                                        {item.musica || "(Música não definida)"}
                                    </span>
                                )}
                                {item.tipo === 'responsabilidade' && (
                                    <span className={(item.pessoa_id || item.pessoa_nome) ? "text-green-600 dark:text-green-400 font-medium" : "text-muted-foreground italic text-lg"}>
                                        {item.pessoa_id 
                                            ? (item.membro?.nome || membros.find(m => m.id === item.pessoa_id)?.nome) 
                                            : item.pessoa_nome || "(Pessoa não definida)"
                                        }
                                    </span>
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
      
      {/* Sticky Navigation Footer */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-background/95 backdrop-blur border-t shadow-lg flex justify-center items-center gap-4 z-50">
           <Button size="lg" variant="secondary" onClick={handlePrevious} className="w-40 shadow-sm border">
               <ChevronUp className="w-5 h-5 mr-2" /> Anterior
           </Button>
           
           <div className="h-8 w-[1px] bg-border mx-2" />

           <Button size="lg" variant="default" onClick={handleNext} className="w-40 shadow-md bg-blue-600 hover:bg-blue-700 text-white">
               Próximo <ChevronDown className="w-5 h-5 ml-2" />
           </Button>
      </div>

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

    </div>
  );
}
