'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Evento, EscalaItem, Membro, EventoCargo } from '@/types/database'; 
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, ArrowLeft, Eye, Save, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { Separator } from '@/components/ui/separator';

export default function EditarEventoPage() {
  const params = useParams();
  const id = params?.id;
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [evento, setEvento] = useState<Evento | null>(null);
  const [escala, setEscala] = useState<EscalaItem[]>([]);
  const [cargos, setCargos] = useState<EventoCargo[]>([]);
  const [membros, setMembros] = useState<Membro[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (id) fetchData();
  }, [id]);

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
      
      const { data: cargosData, error: cargosError } = await supabase
        .from('dbEventoCargos')
        .select(`*, funcao:funcao_id(*), membro:pessoa_id(id, nome)`)
        .eq('evento_id', id);
        
      if (cargosError) throw cargosError;
      setCargos(cargosData || []);

      const { data: membrosData } = await supabase
        .from('dbMembros')
        .select('id, nome')
        .order('nome');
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

  // 1. Update ONLY local state (for fast typing UI)
  const updateLocal = (itemId: number, field: keyof EscalaItem, value: any) => {
    setEscala(prev => prev.map(item => 
      item.id === itemId ? { ...item, [field]: value } : item
    ));
    
    // Logic to clear mutual exclusive fields locally
    if (field === 'pessoa_id' && value !== null) {
         setEscala(prev => prev.map(item => item.id === itemId ? { ...item, pessoa_nome: null } : item));
    }
  };

  // 2. Push to Database (Triggered on Blur or Select Change)
  const pushToDatabase = async (itemId: number, field: keyof EscalaItem, value: any) => {
    setSaving(true);
    try {
      const payload: any = { [field]: value };
      
      // If setting a member ID, explicitly clear the external name in DB
      if (field === 'pessoa_id' && value !== null) {
          payload['pessoa_nome'] = null; 
      }
      
      const { error } = await supabase
        .from('dbEscalas')
        .update(payload)
        .eq('id', itemId);
        
      if (error) throw error;
      
    } catch (error) {
      console.error('Error updating item:', error);
      // Optional: Revert local state on error? 
      // For now, simpler to just log/alert.
    } finally {
      setSaving(false);
    }
  };

  const updateCargoLocal = (cargoId: number, field: keyof EventoCargo, value: any) => {
      setCargos(prev => prev.map(c => c.id === cargoId ? { ...c, [field]: value } : c));
      if (field === 'pessoa_id' && value !== null) {
          setCargos(prev => prev.map(c => c.id === cargoId ? { ...c, pessoa_nome: null } : c));
      }
  };

  const pushCargoToDatabase = async (cargoId: number, field: keyof EventoCargo, value: any) => {
      setSaving(true);
      try {
          const payload: any = { [field]: value };
          if (field === 'pessoa_id' && value !== null) payload['pessoa_nome'] = null;
          
          // Force direct assignment, clear substitute if present (optional, but cleaner)
          if (field === 'pessoa_id') {
               payload['substituto_id'] = null;
               payload['motivo_substitucao'] = null;
               payload['confirmado'] = true; // Assume confirmed if manually set
          }

          const { error } = await supabase.from('dbEventoCargos').update(payload).eq('id', cargoId);
          if (error) throw error;
      } catch (error) {
          console.error('Error updating cargo:', error);
      } finally {
          setSaving(false);
      }
  };

  if (loading) return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin h-8 w-8" /></div>;
  if (!evento) return <div className="p-10 text-center">Evento não encontrado</div>;

  return (
    <div className="container mx-auto py-10 px-4">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
        <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" asChild>
                <Link href="/liturgia/agenda"><ArrowLeft className="h-5 w-5" /></Link>
            </Button>
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Editar Culto</h1>
                <p className="text-muted-foreground text-lg">
                    {evento.titulo} — {format(new Date(evento.data), "d 'de' MMMM", { locale: ptBR })}
                </p>
            </div>
        </div>

        <div className="flex items-center gap-2">
             <Button variant="outline" asChild>
                <Link href={`/liturgia/evento/${id}`}>
                    <Eye className="mr-2 h-4 w-4" />
                    Ver Modo Ao Vivo
                </Link>
             </Button>
        </div>
      </div>

      {saving && (
          <div className="fixed bottom-4 right-4 z-50 bg-primary text-primary-foreground px-4 py-2 rounded-full shadow-lg text-sm flex items-center animate-in fade-in slide-in-from-bottom-5">
              <Save className="w-3 h-3 mr-2" /> A guardar...
          </div>
      )}

      {/* Editor List */}
      <div className="space-y-4 max-w-5xl mx-auto pb-20">
        
        {/* STAFF SECTION */}
        {cargos.length > 0 && (
             <div className="space-y-4 mb-8">
                 <h2 className="text-xl font-bold flex items-center gap-2">
                     Equipa de Apoio / Staff
                 </h2>
                 <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                     {cargos.map(cargo => (
                         <Card key={cargo.id} className="hover:border-primary/50 transition-colors">
                             <CardContent className="p-4 space-y-3">
                                 <div className="flex items-center gap-2 mb-1">
                                     <div className="w-3 h-3 rounded-full" style={{ backgroundColor: cargo.funcao?.cor || 'gray' }}></div>
                                     <span className="font-semibold text-sm uppercase text-muted-foreground">{cargo.funcao?.nome}</span>
                                 </div>
                                 
                                 <div className="space-y-1">
                                     <Label className="text-xs">Pessoa Responsável</Label>
                                     <Select 
                                        value={cargo.pessoa_id?.toString() || (cargo.pessoa_nome ? 'external' : "null")} 
                                        onValueChange={(val) => {
                                            if (val === 'external') {
                                                updateCargoLocal(cargo.id, 'pessoa_id', null);
                                                pushCargoToDatabase(cargo.id, 'pessoa_id', null);
                                            } else {
                                                const num = Number(val);
                                                const newVal = val === "null" ? null : (isNaN(num) ? val : num);
                                                updateCargoLocal(cargo.id, 'pessoa_id', newVal);
                                                pushCargoToDatabase(cargo.id, 'pessoa_id', newVal);
                                            }
                                        }}
                                    >
                                        <SelectTrigger className="h-9">
                                            <SelectValue placeholder="Selecione..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="null">-- Ninguém --</SelectItem>
                                            {membros.map(m => (
                                                <SelectItem key={m.id} value={m.id.toString()}>{m.nome}</SelectItem>
                                            ))}
                                            <Separator className="my-2"/>
                                            <SelectItem value="external">+ Outro / Convidado</SelectItem>
                                        </SelectContent>
                                    </Select>

                                    {(!cargo.pessoa_id && (cargo.pessoa_nome || !cargo.pessoa_id)) && (
                                         <Input 
                                            value={cargo.pessoa_nome || ''}
                                            onChange={(e) => updateCargoLocal(cargo.id, 'pessoa_nome', e.target.value)}
                                            onBlur={(e) => pushCargoToDatabase(cargo.id, 'pessoa_nome', e.target.value)}
                                            placeholder="Nome externo..."
                                            className="h-8 text-sm mt-2 bg-muted/30 border-dashed"
                                         />
                                    )}
                                 </div>
                             </CardContent>
                         </Card>
                     ))}
                 </div>
                 <Separator className="my-6" />
             </div>
        )}

        {escala.map((item, index) => {
             if (item.tipo === 'seccao') {
                return (
                    <div key={item.id} className="mt-8 mb-4 border-b pb-2">
                        <h2 className="text-2xl font-bold tracking-tight text-primary">{item.titulo}</h2>
                    </div>
                );
            }

            return (
            <Card key={item.id} className="hover:border-primary/50 transition-colors">
                <CardContent className="p-6 grid gap-6 md:grid-cols-12 items-start">
                    
                    {/* Order */}
                    <div className="md:col-span-1 flex justify-center pt-2">
                         <div className="w-8 h-8 rounded-full bg-muted text-muted-foreground flex items-center justify-center font-bold text-sm">
                            {index + 1}
                         </div>
                    </div>

                    {/* Content */}
                    <div className="md:col-span-11 grid md:grid-cols-2 gap-6">
                        
                        <div className="md:col-span-2">
                            <h3 className="font-semibold text-lg">{item.titulo}</h3>
                        </div>

                        {item.tipo === 'musica' && (
                            <div className="space-y-2">
                                <Label className="text-xs text-blue-500 font-bold uppercase">Música / Hino</Label>
                                <Input 
                                    value={item.musica || ''} 
                                    onChange={(e) => updateLocal(item.id, 'musica', e.target.value)}
                                    onBlur={(e) => pushToDatabase(item.id, 'musica', e.target.value)}
                                    placeholder="Digite o nome ou número do hino..."
                                    className="font-medium"
                                />
                            </div>
                        )}
                        
                        {item.tipo === 'responsabilidade' && (
                            <div className="space-y-2">
                                <Label className="text-xs text-green-500 font-bold uppercase">Responsável</Label>
                                <Select 
                                    value={item.pessoa_id?.toString() || (item.pessoa_nome ? 'external' : "null")} 
                                    onValueChange={(val) => {
                                        if (val === 'external') {
                                            updateLocal(item.id, 'pessoa_id', null);
                                            pushToDatabase(item.id, 'pessoa_id', null);
                                        } else {
                                            // Handle both numeric and UUID IDs
                                            const num = Number(val);
                                            const newVal = val === "null" ? null : (isNaN(num) ? val : num);
                                            
                                            updateLocal(item.id, 'pessoa_id', newVal);
                                            pushToDatabase(item.id, 'pessoa_id', newVal);
                                        }
                                    }}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Selecione um membro" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="null">-- Ninguém selecionado --</SelectItem>
                                        {membros.map(m => (
                                            <SelectItem key={m.id} value={m.id.toString()}>{m.nome}</SelectItem>
                                        ))}
                                        <Separator className="my-2"/>
                                        <SelectItem value="external">+ Outro / Convidado</SelectItem>
                                    </SelectContent>
                                </Select>

                                {/* External Name Input - Only if no member ID selected and explicitly dealing with external */}
                                {(!item.pessoa_id && (item.pessoa_nome || !item.pessoa_id)) && (
                                     <Input 
                                        value={item.pessoa_nome || ''}
                                        onChange={(e) => updateLocal(item.id, 'pessoa_nome', e.target.value)}
                                        onBlur={(e) => pushToDatabase(item.id, 'pessoa_nome', e.target.value)}
                                        placeholder="Nome do convidado ou externo..."
                                        className="mt-2 bg-muted/30 border-dashed"
                                     />
                                )}
                            </div>
                        )}

                        <div className={cn("space-y-2", (item.tipo === 'fixo') ? "md:col-span-2" : "")}>
                            <Label className="text-xs text-muted-foreground">Observações / Detalhes</Label>
                            <Textarea
                                value={item.observacoes || ''}
                                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => updateLocal(item.id, 'observacoes', e.target.value)}
                                onBlur={(e: React.FocusEvent<HTMLTextAreaElement>) => pushToDatabase(item.id, 'observacoes', e.target.value)}
                                placeholder="Instruções para a equipe..."
                                className="h-9 min-h-[2.25rem] resize-none focus:h-20 transition-all text-sm"
                            />
                        </div>

                        <div className="md:col-span-2 border-t pt-4 grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label className="text-xs text-muted-foreground flex items-center gap-1">
                                    <Clock className="w-3 h-3" /> Duração (minutos)
                                    {item.hora_fim_fixa && <span className="text-destructive">(desativado)</span>}
                                </Label>
                                <Input
                                    type="number"
                                    min="0"
                                    disabled={!!item.hora_fim_fixa}
                                    value={item.duracao ?? ''}
                                    onChange={(e) => updateLocal(item.id, 'duracao', e.target.value ? parseInt(e.target.value) : null)}
                                    onBlur={(e) => {
                                        const val = e.target.value ? parseInt(e.target.value) : null;
                                        pushToDatabase(item.id, 'duracao', val);
                                    }}
                                    placeholder="Ex: 10"
                                    className={cn("h-9", item.hora_fim_fixa ? "opacity-40 cursor-not-allowed" : "")}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-xs text-muted-foreground flex items-center gap-1">
                                    <Clock className="w-3 h-3" /> Hora de Fim Fixa
                                    {item.duracao && <span className="text-destructive">(desativado)</span>}
                                </Label>
                                <Input
                                    type="time"
                                    disabled={!!item.duracao}
                                    value={item.hora_fim_fixa ? item.hora_fim_fixa.slice(0, 5) : ''}
                                    onChange={(e) => updateLocal(item.id, 'hora_fim_fixa', e.target.value || null)}
                                    onBlur={(e) => pushToDatabase(item.id, 'hora_fim_fixa', e.target.value || null)}
                                    className={cn("h-9", item.duracao ? "opacity-40 cursor-not-allowed" : "")}
                                />
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>
            );
        })}
      </div>
    </div>
  );
}
