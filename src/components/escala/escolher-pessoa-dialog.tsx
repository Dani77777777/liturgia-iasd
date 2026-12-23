'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { JuntarMembro } from '@/components/juntar-membro';
import { BOTAO, CAMPO, LEGIVEL } from '@/components/escala/estilo';
import { Pessoa } from '@/lib/marcar';
import { cn } from '@/lib/utils';
import { MembroResumo } from '@/types/database';

interface Props {
    titulo: string;
    descricao: string;
    membros: MembroResumo[];
    /** What each member already does that day, e.g. "Louvor". */
    ocupados: Map<number, string[]>;
    /** Keys (chaveDe) of who can do this too: they come first, without a warning. */
    sugeridos: string[];
    permiteExterno: boolean;
    onEscolher: (pessoa: Pessoa, nome: string) => void;
    onFechar: () => void;
}

const semAcentos = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Search and pick one person. Mount it only while open, so the search starts empty. */
export function EscolherPessoaDialog({ titulo, descricao, membros, ocupados, sugeridos, permiteExterno, onEscolher, onFechar }: Props) {
    const [pesquisa, setPesquisa] = useState('');
    const palavras = semAcentos(pesquisa).split(/\s+/).filter(Boolean);
    const sugerido = (m: MembroResumo) => sugeridos.includes(`m:${m.id}`);
    const encontrados = membros.filter(m => palavras.every(p => semAcentos(m.nome).includes(p)))
        .sort((a, b) => Number(sugerido(b)) - Number(sugerido(a)));
    const externo = pesquisa.trim();

    return (
        <Dialog open onOpenChange={aberto => { if (!aberto) onFechar(); }}>
            <DialogContent showCloseButton={false} className={cn(LEGIVEL, 'flex max-h-[90dvh] flex-col gap-4 p-4 sm:p-6')}>
                <DialogHeader>
                    <DialogTitle className="text-2xl">{titulo}</DialogTitle>
                    <DialogDescription className="text-lg text-zinc-700 first-letter:uppercase">{descricao}</DialogDescription>
                </DialogHeader>
                <Input
                    type="search"
                    value={pesquisa}
                    onChange={e => setPesquisa(e.target.value)}
                    placeholder="Procurar um nome"
                    aria-label="Procurar um nome"
                    autoComplete="off"
                    className={cn(CAMPO, 'shrink-0')}
                />
                <ul className="-mx-1 min-h-0 flex-1 space-y-2 overflow-y-auto px-1 pb-1">
                    {encontrados.map(m => (
                        <li key={m.id}>
                            <Button variant="outline" className={cn(BOTAO, 'w-full flex-col items-start gap-0 text-left')} onClick={() => onEscolher({ id: m.id }, m.nome)}>
                                {m.nome}
                                {ocupados.has(m.id) && (sugerido(m)
                                    ? <span className="text-base font-normal text-zinc-700">Sugestão: já está em {ocupados.get(m.id)!.join(', ')}</span>
                                    : <span className="text-base font-normal text-amber-900">Nesse dia já está em: {ocupados.get(m.id)!.join(', ')}</span>)}
                            </Button>
                        </li>
                    ))}
                    {encontrados.length === 0 && !permiteExterno && <li className="py-4">Não há ninguém com esse nome por escolher.</li>}
                    {encontrados.length === 0 && <li><JuntarMembro /></li>}
                    {permiteExterno && (externo.length > 1 ? (
                        <li>
                            <Button variant="secondary" className={cn(BOTAO, 'w-full justify-start text-left')} onClick={() => onEscolher({ nome: externo }, externo)}>
                                Juntar “{externo}”, que não é membro
                            </Button>
                        </li>
                    ) : (
                        <li className="py-2 text-zinc-700">Não está na lista? Escreve o nome em cima.</li>
                    ))}
                </ul>
                <Button variant="outline" className={cn(BOTAO, 'shrink-0')} onClick={onFechar}>Cancelar</Button>
            </DialogContent>
        </Dialog>
    );
}
