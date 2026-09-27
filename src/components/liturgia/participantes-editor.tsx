'use client';

import { useState } from 'react';
import { Link2, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Funcao, MembroResumo, Participante, SlotModelo } from '@/types/database';

type FuncaoResumo = Pick<Funcao, 'id' | 'nome' | 'cor'>;

/** Select value: "m:<id>" member · "f:<id>" role · "ext" external · "none" to fill later. */
function valorDe(p: Participante): string {
    if (p.funcao_id) return `f:${p.funcao_id}`;
    if (p.pessoa_id) return `m:${p.pessoa_id}`;
    if (p.nome) return 'ext';
    return 'none';
}

interface Props {
    participantes: Participante[];
    /** Called with the full new list whenever something is committed. */
    onChange: (lista: Participante[]) => void;
    membros: MembroResumo[];
    /** Roles of this service that people can be linked to. */
    funcoes: FuncaoResumo[];
}

/**
 * Edits who takes part in a schedule item: any number of members, external
 * names or links to a role ("whoever is Pregador"), each with an optional label.
 * Text fields commit on blur — the parent should remount it (key) when the saved list changes.
 */
export function ParticipantesEditor({ participantes, onChange, membros, funcoes }: Props) {
    const [lista, setLista] = useState<Participante[]>(participantes);
    const [externo, setExterno] = useState<Record<number, boolean>>({});

    const commit = (nova: Participante[]) => {
        setLista(nova);
        onChange(nova);
    };

    const escolher = (i: number, valor: string) => {
        const atual = lista[i];
        let p: Participante = { papel: atual.papel ?? null };
        if (valor.startsWith('m:')) {
            const id = Number(valor.slice(2));
            p = { ...p, pessoa_id: id, nome: membros.find(m => m.id === id)?.nome ?? null };
        } else if (valor.startsWith('f:')) {
            p = { ...p, funcao_id: Number(valor.slice(2)) };
        }
        setExterno(e => ({ ...e, [i]: valor === 'ext' }));
        if (valor === 'ext') {
            // wait for the name to be typed before saving
            setLista(l => l.map((x, j) => (j === i ? { ...p, nome: '' } : x)));
            return;
        }
        commit(lista.map((x, j) => (j === i ? p : x)));
    };

    const alterarTexto = (i: number, campo: 'nome' | 'papel', valor: string) => {
        setLista(l => l.map((x, j) => (j === i ? { ...x, [campo]: valor } : x)));
    };

    const confirmarTexto = () => commit(lista.map(p => ({ ...p, nome: p.nome?.trim() || (p.pessoa_id ? p.nome : null), papel: p.papel?.trim() || null })));

    return (
        <div className="space-y-2">
            {lista.map((p, i) => {
                const valor = externo[i] ? 'ext' : valorDe(p);
                return (
                    <div key={i} className="flex flex-wrap gap-2 items-center">
                        <Select value={valor} onValueChange={(v) => escolher(i, v)}>
                            <SelectTrigger className="flex-1 min-w-44 h-9">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="none">-- Por definir --</SelectItem>
                                {funcoes.length > 0 && (
                                    <SelectGroup>
                                        <SelectLabel className="flex items-center gap-1"><Link2 className="h-3 w-3" /> Quem tiver a função</SelectLabel>
                                        {funcoes.map(f => (
                                            <SelectItem key={`f${f.id}`} value={`f:${f.id}`}>
                                                <span className="inline-block h-2 w-2 rounded-full mr-1" style={{ background: f.cor }} />{f.nome}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                )}
                                <Separator className="my-1" />
                                <SelectGroup>
                                    <SelectLabel>Membros</SelectLabel>
                                    {membros.map(m => <SelectItem key={`m${m.id}`} value={`m:${m.id}`}>{m.nome}</SelectItem>)}
                                </SelectGroup>
                                <Separator className="my-1" />
                                <SelectItem value="ext">+ Outro / convidado</SelectItem>
                            </SelectContent>
                        </Select>

                        {valor === 'ext' && (
                            <Input
                                value={p.nome ?? ''}
                                onChange={(e) => alterarTexto(i, 'nome', e.target.value)}
                                onBlur={confirmarTexto}
                                placeholder="Nome..."
                                className="flex-1 min-w-32 h-9 border-dashed"
                                autoFocus={!p.nome}
                            />
                        )}

                        <Input
                            value={p.papel ?? ''}
                            onChange={(e) => alterarTexto(i, 'papel', e.target.value)}
                            onBlur={confirmarTexto}
                            placeholder="papel (ex: canta)"
                            className="w-36 h-9 text-sm"
                        />

                        <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-destructive" title="Remover pessoa"
                            onClick={() => commit(lista.filter((_, j) => j !== i))}>
                            <X className="h-4 w-4" />
                        </Button>
                    </div>
                );
            })}
            <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => commit([...lista, {}])}>
                <Plus className="h-3 w-3 mr-1" /> {lista.length ? 'Mais uma pessoa' : 'Adicionar pessoa'}
            </Button>
        </div>
    );
}

/** Model version: which roles/people each item expects (names are chosen per service). */
export function SlotsEditor({ slots, onChange, funcoes }: { slots: SlotModelo[]; onChange: (s: SlotModelo[]) => void; funcoes: FuncaoResumo[] }) {
    return (
        <div className="space-y-2">
            {slots.map((s, i) => (
                <div key={i} className="flex flex-wrap gap-2 items-center">
                    <Select
                        value={s.funcao_id ? String(s.funcao_id) : 'livre'}
                        onValueChange={(v) => onChange(slots.map((x, j) => (j === i ? { ...x, funcao_id: v === 'livre' ? null : Number(v) } : x)))}
                    >
                        <SelectTrigger className="flex-1 min-w-44 h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="livre">Pessoa a escolher em cada culto</SelectItem>
                            {funcoes.length > 0 && (
                                <SelectGroup>
                                    <SelectLabel className="flex items-center gap-1"><Link2 className="h-3 w-3" /> Quem tiver a função</SelectLabel>
                                    {funcoes.map(f => <SelectItem key={f.id} value={String(f.id)}>{f.nome}</SelectItem>)}
                                </SelectGroup>
                            )}
                        </SelectContent>
                    </Select>
                    <Input
                        value={s.papel ?? ''}
                        onChange={(e) => onChange(slots.map((x, j) => (j === i ? { ...x, papel: e.target.value || null } : x)))}
                        placeholder="papel (ex: canta)"
                        className="w-36 h-9 text-sm"
                    />
                    <Button variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-destructive" title="Remover"
                        onClick={() => onChange(slots.filter((_, j) => j !== i))}>
                        <X className="h-4 w-4" />
                    </Button>
                </div>
            ))}
            <Button variant="outline" size="sm" className="h-8 text-xs" onClick={() => onChange([...slots, {}])}>
                <Plus className="h-3 w-3 mr-1" /> {slots.length ? 'Mais uma pessoa' : 'Adicionar pessoa'}
            </Button>
        </div>
    );
}
