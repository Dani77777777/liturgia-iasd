'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { MembroResumo } from '@/types/database';

export interface ValoresAtribuicao {
    pessoaId: number | null;
    pessoaNome: string | null;
    motivo: string;
}

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    titulo: string;
    descricao?: string;
    /** 'substituir' only allows members and asks for a reason. */
    modo: 'atribuir' | 'substituir';
    permiteExterno: boolean;
    membros: MembroResumo[];
    inicial: ValoresAtribuicao;
    onGuardar: (valores: ValoresAtribuicao) => Promise<void>;
    /** Shown in 'substituir' mode when a substitute already exists. */
    onRemoverSubstituicao?: () => Promise<void>;
}

export function AtribuirPessoaDialog({ open, onOpenChange, titulo, descricao, modo, permiteExterno, membros, inicial, onGuardar, onRemoverSubstituicao }: Props) {
    const [tipo, setTipo] = useState<'membro' | 'externo'>('membro');
    const [membroId, setMembroId] = useState('');
    const [nomeExterno, setNomeExterno] = useState('');
    const [motivo, setMotivo] = useState('');
    const [aGuardar, setAGuardar] = useState(false);
    const [erro, setErro] = useState('');

    useEffect(() => {
        if (!open) return;
        const externo = !inicial.pessoaId && !!inicial.pessoaNome && modo === 'atribuir';
        setTipo(externo ? 'externo' : 'membro');
        setMembroId(inicial.pessoaId?.toString() ?? '');
        setNomeExterno(externo ? inicial.pessoaNome ?? '' : '');
        setMotivo(inicial.motivo);
        setErro('');
        // Only reset when the dialog opens — `inicial` is a fresh object on every parent render.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const guardar = async () => {
        if (tipo === 'membro' && !membroId) return setErro('Selecione um membro.');
        if (tipo === 'externo' && !nomeExterno.trim()) return setErro('Escreva o nome da pessoa.');
        setAGuardar(true);
        try {
            await onGuardar({
                pessoaId: tipo === 'membro' ? parseInt(membroId) : null,
                pessoaNome: tipo === 'externo' ? nomeExterno.trim() : null,
                motivo,
            });
            onOpenChange(false);
        } finally {
            setAGuardar(false);
        }
    };

    const remover = async () => {
        if (!onRemoverSubstituicao) return;
        setAGuardar(true);
        try {
            await onRemoverSubstituicao();
            onOpenChange(false);
        } finally {
            setAGuardar(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{titulo}</DialogTitle>
                    {descricao && <DialogDescription>{descricao}</DialogDescription>}
                </DialogHeader>

                <div className="grid gap-4 py-2">
                    {modo === 'atribuir' && permiteExterno ? (
                        <div className="flex items-center gap-2 pb-4 border-b">
                            <Button variant={tipo === 'membro' ? 'default' : 'outline'} size="sm" onClick={() => setTipo('membro')}>
                                Membro da igreja
                            </Button>
                            <Button variant={tipo === 'externo' ? 'default' : 'outline'} size="sm" onClick={() => setTipo('externo')}>
                                Pessoa externa / outro
                            </Button>
                        </div>
                    ) : modo === 'substituir' && (
                        <Badge variant="secondary" className="w-fit">Substituição por membro</Badge>
                    )}

                    {tipo === 'membro' ? (
                        <div className="grid gap-2">
                            <Label>Membro</Label>
                            <Select onValueChange={setMembroId} value={membroId}>
                                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                                <SelectContent>
                                    {membros.map(m => (
                                        <SelectItem key={m.id} value={m.id.toString()}>{m.nome}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    ) : (
                        <div className="grid gap-2">
                            <Label>Nome da pessoa</Label>
                            <Input value={nomeExterno} onChange={(e) => setNomeExterno(e.target.value)} placeholder="Escreva o nome..." autoFocus />
                        </div>
                    )}

                    {modo === 'substituir' && (
                        <div className="grid gap-2">
                            <Label>Motivo da substituição</Label>
                            <Textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex: doença, imprevisto..." />
                        </div>
                    )}

                    {erro && <p className="text-sm text-destructive">{erro}</p>}
                </div>

                <DialogFooter className="gap-2">
                    {modo === 'substituir' && onRemoverSubstituicao && (
                        <Button variant="ghost" className="sm:mr-auto text-destructive" onClick={remover} disabled={aGuardar}>
                            Remover substituição
                        </Button>
                    )}
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
                    <Button onClick={guardar} disabled={aGuardar}>
                        {aGuardar && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Guardar
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
