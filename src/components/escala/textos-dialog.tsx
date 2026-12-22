'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { TEXTOS_INICIAIS, TextosAviso } from '@/lib/avisos';
import { avisoErro, avisoFeito, BOTAO, CAMPO, LEGIVEL, mensagemErro } from '@/components/escala/estilo';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface Props {
    igrejaId: number;
    textos: TextosAviso;
    onFechar: () => void;
    onMudou: () => Promise<void>;
}

/** Texts of the messages of a church. Mount it only while open. */
export function TextosDialog({ igrejaId, textos, onFechar, onMudou }: Props) {
    const [valores, setValores] = useState(textos);
    const [aGuardar, setAGuardar] = useState(false);
    const mudar = (campo: keyof TextosAviso, valor: string) => setValores(v => ({ ...v, [campo]: valor }));

    const guardar = async () => {
        // The original texts are not stored, so future improvements reach everyone.
        const seMudou = (campo: keyof TextosAviso) => {
            const v = valores[campo].trim();
            return v && v !== TEXTOS_INICIAIS[campo] ? v : null;
        };
        setAGuardar(true);
        const { error } = await supabase.from('dbLiturgiaMensagens').upsert({
            igreja_id: igrejaId,
            texto_trimestre: seMudou('trimestre'),
            texto_lembrete: seMudou('lembrete'),
            assinatura: seMudou('assinatura'),
            updated_at: new Date().toISOString(),
        }, { onConflict: 'igreja_id' });
        setAGuardar(false);
        if (error) {
            console.error(error);
            return avisoErro(mensagemErro(error));
        }
        avisoFeito('Textos guardados.');
        onFechar();
        await onMudou();
    };

    const caixa = (campo: 'trimestre' | 'lembrete', titulo: string, chaves: string) => (
        <label className="block font-bold">
            {titulo}
            <textarea className={cn(CAMPO, 'mt-1 h-72 font-normal')} maxLength={2000} value={valores[campo]} onChange={e => mudar(campo, e.target.value)} />
            <span className="block text-base font-normal text-zinc-700">Podes usar {chaves}.</span>
        </label>
    );

    return (
        <Dialog open onOpenChange={aberto => { if (!aberto) onFechar(); }}>
            <DialogContent showCloseButton={false} className={cn(LEGIVEL, 'max-h-[90dvh] overflow-y-auto sm:max-w-2xl')}>
                <DialogHeader>
                    <DialogTitle className="text-2xl">O que as mensagens dizem</DialogTitle>
                    <DialogDescription className="text-lg text-zinc-700">As palavras entre chavetas são trocadas pelos dados de cada pessoa.</DialogDescription>
                </DialogHeader>
                {caixa('trimestre', 'Aviso do trimestre', '{nome}, {trimestre}, {datas} e {assinatura}')}
                {caixa('lembrete', 'Lembrete de um dia', '{nome}, {data}, {funcoes} e {assinatura}')}
                <label className="block font-bold">
                    Assinatura
                    <input className={cn(CAMPO, 'mt-1 font-normal')} maxLength={120} value={valores.assinatura} onChange={e => mudar('assinatura', e.target.value)} />
                </label>
                <DialogFooter className="gap-3 sm:justify-start">
                    <Button className={BOTAO} disabled={aGuardar} onClick={guardar}>Guardar</Button>
                    <Button variant="outline" className={BOTAO} onClick={onFechar}>Cancelar</Button>
                    <Button variant="ghost" className={cn(BOTAO, 'underline underline-offset-4 sm:ml-auto')} onClick={() => setValores(TEXTOS_INICIAIS)}>Repor os textos originais</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
