'use client';

import { useState } from 'react';
import { Loader2, Megaphone, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/lib/supabase';
import { faltaMigracao, MSG_MIGRACAO } from '@/lib/acoes';
import { MENSAGENS_RAPIDAS } from '@/lib/mensagens-tribuna';
import { Evento } from '@/types/database';

/**
 * Message from the sound desk to the people on the platform
 * (e.g. "Faltam 2 minutos"). Shown as a flashing banner on the projection.
 */
export function MensagemProjecaoDialog({ evento, onAtualizado }: { evento: Evento; onAtualizado: (msg: string | null) => void }) {
    const [open, setOpen] = useState(false);
    const [texto, setTexto] = useState('');
    const [aGuardar, setAGuardar] = useState(false);
    const ativa = evento.mensagem_projecao;

    const abrir = () => {
        setTexto('');
        setOpen(true);
    };

    const enviar = async (valor: string | null) => {
        setAGuardar(true);
        const { error } = await supabase.from('dbEventos').update({ mensagem_projecao: valor }).eq('id', evento.id);
        setAGuardar(false);
        if (error) {
            toast.error(faltaMigracao(error) ? MSG_MIGRACAO : 'Não foi possível enviar a mensagem.');
            return;
        }
        onAtualizado(valor);
        setOpen(false);
    };

    return (
        <>
            {ativa ? (
                <div className="flex items-center rounded-md border-2 border-amber-500 bg-amber-100 text-amber-900">
                    <button type="button" onClick={abrir} className="flex items-center gap-2 px-3 py-1.5 text-sm font-semibold max-w-56" title="Mudar mensagem">
                        <Megaphone className="w-4 h-4 shrink-0" />
                        <span className="truncate">{ativa}</span>
                    </button>
                    <button type="button" onClick={() => enviar(null)} disabled={aGuardar} className="px-2 py-1.5 border-l border-amber-400 hover:bg-amber-200" title="Retirar do ecrã">
                        <X className="w-4 h-4" />
                    </button>
                </div>
            ) : (
                <Button variant="outline" className="gap-2" onClick={abrir}>
                    <Megaphone className="w-4 h-4" />
                    <span className="hidden sm:inline">Mensagem à tribuna</span>
                </Button>
            )}
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Mensagem à tribuna</DialogTitle>
                        <DialogDescription>Aparece a piscar no ecrã de projeção, para quem está à frente, até ser retirada.</DialogDescription>
                    </DialogHeader>
                    <div className="grid grid-cols-2 gap-2">
                        {MENSAGENS_RAPIDAS.map(m => (
                            <Button key={m} variant="secondary" className="justify-start h-auto py-2 whitespace-normal text-left" disabled={aGuardar} onClick={() => enviar(m)}>
                                {m}
                            </Button>
                        ))}
                    </div>
                    <Textarea
                        value={texto}
                        onChange={(e) => setTexto(e.target.value)}
                        placeholder="Ou escreva outra mensagem..."
                        className="min-h-20 text-lg"
                    />
                    <DialogFooter className="gap-2">
                        {ativa && (
                            <Button variant="ghost" className="sm:mr-auto text-destructive" disabled={aGuardar} onClick={() => enviar(null)}>
                                Retirar do ecrã
                            </Button>
                        )}
                        <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
                        <Button disabled={aGuardar || !texto.trim()} onClick={() => enviar(texto.trim())}>
                            {aGuardar && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Enviar
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
