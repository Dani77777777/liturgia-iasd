'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { numeroWhatsApp } from '@/lib/avisos';
import { avisoErro, avisoFeito, BOTAO, CAMPO, LEGIVEL, mensagemErro } from '@/components/escala/estilo';
import { useConfirmar } from '@/components/confirm-provider';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface Props {
    membroId: number;
    nome: string;
    telefone: string | undefined;
    onFechar: () => void;
    onMudou: () => Promise<void>;
}

/** Save, change or delete someone's WhatsApp number. Mount it only while open. */
export function TelefoneDialog({ membroId, nome, telefone, onFechar, onMudou }: Props) {
    const [valor, setValor] = useState(telefone ? `+${telefone}` : '');
    const [erro, setErro] = useState('');
    const [aGuardar, setAGuardar] = useState(false);
    const confirmar = useConfirmar();

    const gravar = async (acao: PromiseLike<{ error: unknown }>, feito: string) => {
        setAGuardar(true);
        const { error } = await acao;
        setAGuardar(false);
        if (error) {
            console.error(error);
            return avisoErro(mensagemErro(error));
        }
        avisoFeito(feito);
        onFechar();
        await onMudou();
    };

    const guardar = () => {
        const numero = numeroWhatsApp(valor);
        if (!numero) return setErro('Este número não parece completo. Se for de fora de Portugal, começa com + e o indicativo do país.');
        gravar(
            supabase.from('dbLiturgiaTelefones').upsert({ membro_id: membroId, telefone: numero, updated_at: new Date().toISOString() }, { onConflict: 'membro_id' }),
            `Número de ${nome} guardado.`,
        );
    };

    const apagar = async () => {
        const ok = await confirmar({ titulo: `Apagar o número de ${nome}?`, descricao: 'Continuas a poder avisar esta pessoa: escolhes o contacto no WhatsApp.', confirmar: 'Apagar', destrutivo: true });
        if (ok) await gravar(supabase.from('dbLiturgiaTelefones').delete().eq('membro_id', membroId), `Número de ${nome} apagado.`);
    };

    return (
        <Dialog open onOpenChange={aberto => { if (!aberto) onFechar(); }}>
            <DialogContent showCloseButton={false} className={cn(LEGIVEL, 'max-h-[90dvh] overflow-y-auto')}>
                <DialogHeader>
                    <DialogTitle className="text-2xl">Número de {nome}</DialogTitle>
                    <DialogDescription className="text-lg text-zinc-700">Guarda só números de quem aceitou receber avisos.</DialogDescription>
                </DialogHeader>
                <form id="form-telefone" onSubmit={e => { e.preventDefault(); guardar(); }}>
                    <label className="block font-bold">
                        Número de WhatsApp
                        <input type="tel" inputMode="tel" autoComplete="off" className={cn(CAMPO, 'mt-1 font-normal')} value={valor}
                            onChange={e => { setValor(e.target.value); setErro(''); }} aria-invalid={!!erro} aria-describedby="erro-telefone" />
                    </label>
                    <p id="erro-telefone" role="alert" className="mt-2 text-red-800">{erro}</p>
                </form>
                <DialogFooter className="gap-3 sm:justify-start">
                    <Button type="submit" form="form-telefone" className={BOTAO} disabled={aGuardar}>Guardar</Button>
                    <Button variant="outline" className={BOTAO} onClick={onFechar}>Cancelar</Button>
                    {telefone && <Button variant="ghost" className={cn(BOTAO, 'mt-4 text-red-800 underline underline-offset-4 sm:mt-0 sm:ml-auto')} disabled={aGuardar} onClick={apagar}>Apagar número</Button>}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
