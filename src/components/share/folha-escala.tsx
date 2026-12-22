'use client';

import { ReactNode } from 'react';
import { toast } from 'sonner';
import { Copy, Printer } from 'lucide-react';
import { formatarDataEvento } from '@/lib/datas';
import { Evento, Funcao } from '@/types/database';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Props<T> {
    titulo: string;
    funcoes: Pick<Funcao, 'id' | 'nome'>[];
    cultos: T[];
    /** What goes in the cell; null leaves it blank. */
    celula: (culto: T, funcaoId: number) => ReactNode;
    vazio: string;
    textoWhatsApp: () => string;
    /** Switches on the left of the buttons. */
    opcoes?: ReactNode;
    /** On phones, one card per service instead of a wide table. */
    cartoes?: boolean;
    /** After the table. */
    children?: ReactNode;
}

/** Printable A4 landscape schedule: services in rows, roles in columns. Shared by the month and the quarter. */
export function FolhaEscala<T extends { evento: Evento }>({ titulo, funcoes, cultos, celula, vazio, textoWhatsApp, opcoes, cartoes, children }: Props<T>) {
    const copiar = async () => {
        try {
            await navigator.clipboard.writeText(textoWhatsApp());
            toast.success('Copiado. Cole no WhatsApp.');
        } catch {
            toast.error('Não deu para copiar. Tenta outra vez ou usa Imprimir / PDF.');
        }
    };

    return (
        <div className={cn('min-h-screen bg-white text-zinc-900 p-6 mx-auto print:max-w-none print:p-0', cartoes ? 'max-w-7xl' : 'max-w-6xl')}>
            <style>{`@page { size: A4 landscape; margin: 12mm; }`}</style>

            <div className="print:hidden mb-6 flex flex-wrap justify-end items-center gap-3 border-b pb-3">
                <div className="flex items-center gap-2 mr-auto">{opcoes}</div>
                <Button variant="outline" size={cartoes ? 'lg' : 'sm'} className={cn(cartoes && 'h-auto min-h-14 text-lg')} onClick={copiar}><Copy className="h-4 w-4 mr-2" /> Copiar para WhatsApp</Button>
                <Button size={cartoes ? 'lg' : 'sm'} className={cn(cartoes && 'h-auto min-h-14 text-lg')} onClick={() => window.print()}><Printer className="h-4 w-4 mr-2" /> Imprimir / PDF</Button>
            </div>

            <h1 className="text-2xl font-bold mb-4 first-letter:uppercase">{titulo}</h1>

            {cultos.length === 0 ? (
                <p className={cartoes ? 'text-lg' : 'text-zinc-500'}>{vazio}</p>
            ) : (
                <>
                    {cartoes && (
                        <ul className="space-y-4 text-lg md:hidden print:hidden">
                            {cultos.map(c => (
                                <li key={c.evento.id} className="rounded-xl border border-zinc-400 p-4">
                                    <h2 className="text-xl font-bold first-letter:uppercase">{formatarDataEvento(c.evento.data)}</h2>
                                    <p className="mb-2 text-zinc-700">{c.evento.titulo}{c.evento.hora && ` · ${c.evento.hora.slice(0, 5)}`}</p>
                                    <dl className="space-y-1">
                                        {funcoes.map(f => {
                                            const conteudo = celula(c, f.id);
                                            return conteudo !== null && (
                                                <div key={f.id}>
                                                    <dt className="inline font-bold">{f.nome}: </dt>
                                                    <dd className="inline">{conteudo}</dd>
                                                </div>
                                            );
                                        })}
                                    </dl>
                                </li>
                            ))}
                        </ul>
                    )}
                    <table className={cn('w-full border-collapse text-sm', cartoes && 'hidden md:table print:table lg:text-base print:text-[10pt]')}>
                        <thead>
                            <tr className="bg-zinc-100">
                                <th className="border border-zinc-300 px-2 py-1.5 text-left">Data</th>
                                <th className="border border-zinc-300 px-2 py-1.5 text-left">Culto</th>
                                {funcoes.map(f => <th key={f.id} className="border border-zinc-300 px-2 py-1.5 text-left">{f.nome}</th>)}
                            </tr>
                        </thead>
                        <tbody>
                            {cultos.map(c => (
                                <tr key={c.evento.id} className="break-inside-avoid">
                                    <td className="border border-zinc-300 px-2 py-1.5 whitespace-nowrap">
                                        {formatarDataEvento(c.evento.data, "EEE d/MM")}{c.evento.hora && ` ${c.evento.hora.slice(0, 5)}`}
                                    </td>
                                    <td className="border border-zinc-300 px-2 py-1.5">{c.evento.titulo}</td>
                                    {funcoes.map(f => <td key={f.id} className="border border-zinc-300 px-2 py-1.5">{celula(c, f.id)}</td>)}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </>
            )}

            {children}

            <p className={cn('mt-8 text-xs print:mt-4', cartoes ? 'text-zinc-600' : 'text-zinc-400')}>Gerado em {new Date().toLocaleDateString('pt-PT')}</p>
        </div>
    );
}
