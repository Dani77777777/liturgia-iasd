'use client';

import { Link2, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Funcao, SlotModelo } from '@/types/database';

type FuncaoResumo = Pick<Funcao, 'id' | 'nome' | 'cor'>;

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
