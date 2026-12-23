import { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronLeft, LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Width and margins of the everyday screens. */
export const PAGINA = 'mx-auto w-full max-w-2xl px-5 py-4 sm:py-8';

/** The main button of a screen. There is only one. */
export const PRINCIPAL = 'h-auto min-h-16 w-full max-w-full shrink rounded-xl px-5 py-3 text-xl font-bold whitespace-normal';

/** Words that work as a button, without a box. */
export const SO_TEXTO = 'inline-flex min-h-14 cursor-pointer items-center justify-center rounded-md px-2 text-center font-bold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/60 disabled:opacity-50';

const VOLTAR = cn(SO_TEXTO, '-ml-2 justify-start gap-2 text-left');

export function Voltar({ href, onClick, children }: { href: string; onClick?: (e: React.MouseEvent) => void; children: ReactNode }) {
    return (
        <Link href={href} onClick={onClick} className={VOLTAR}>
            <ChevronLeft aria-hidden className="size-6 shrink-0" strokeWidth={2.5} /> {children}
        </Link>
    );
}

/** The same, for what is open inside a page. */
export function Fechar({ onClick, children }: { onClick: () => void; children: ReactNode }) {
    return (
        <button type="button" onClick={onClick} className={VOLTAR}>
            <ChevronLeft aria-hidden className="size-6 shrink-0" strokeWidth={2.5} /> {children}
        </button>
    );
}

/** A question with its field and, if needed, a line of help. */
export function Pergunta({ id, titulo, ajuda, children }: { id: string; titulo: string; ajuda?: string; children: ReactNode }) {
    return (
        <div className="space-y-2">
            <label htmlFor={id} className="block font-bold">{titulo}</label>
            {children}
            {ajuda && <p id={`${id}-ajuda`} className="text-muted-foreground">{ajuda}</p>}
        </div>
    );
}

/** Yes or no: the whole line can be pressed. */
export function Caixa({ ligada, onMudar, titulo, texto }: { ligada: boolean; onMudar: (ligada: boolean) => void; titulo: string; texto?: string }) {
    return (
        <label className="flex min-h-14 cursor-pointer items-center gap-4 py-1">
            <input type="checkbox" checked={ligada} onChange={e => onMudar(e.target.checked)} className="size-7 shrink-0 accent-primary" />
            <span className="min-w-0 break-words">
                <span className="block font-bold">{titulo}</span>
                {texto && <span className="block text-muted-foreground">{texto}</span>}
            </span>
        </label>
    );
}

/** Rarely needed fields, closed until asked for. */
export function MaisOpcoes({ titulo = 'Mais opções', texto, aberto, children }: { titulo?: string; texto?: string; aberto?: boolean; children: ReactNode }) {
    return (
        <details open={aberto} className="border-y">
            <summary className="min-h-15 cursor-pointer rounded-md py-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60">
                <b className="text-primary">{titulo}</b>
                {texto && <span className="block text-muted-foreground">{texto}</span>}
            </summary>
            <div className="space-y-5 pt-2 pb-5">{children}</div>
        </details>
    );
}

/** Line of a list that opens something to change. */
export function LinhaMudar({ titulo, onClick, href, children }: { titulo: string; onClick?: () => void; href?: string; children?: ReactNode }) {
    const classe = 'flex min-h-16 w-full cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60';
    const dentro = (
        <>
            <span className="min-w-0 flex-1 basis-40 break-words">
                <b className="block">{titulo}</b>
                {children && <span className="block text-muted-foreground">{children}</span>}
            </span>
            <b className="text-primary">Mudar</b>
        </>
    );
    return href ? <Link href={href} className={classe}>{dentro}</Link> : <button type="button" onClick={onClick} className={classe}>{dentro}</button>;
}

/** What is still missing. Always in words: the colour is only a help. */
export function Falta({ children, className }: { children: ReactNode; className?: string }) {
    return <span className={cn('inline-block rounded-lg bg-falta px-2.5 py-1 font-bold text-falta-foreground', className)}>{children}</span>;
}

/** Big box that leads somewhere: icon, what it does and for whom. */
export function Atalho({ href, icone: Icone, titulo, texto, coluna }: { href: string; icone?: LucideIcon; titulo: string; texto: string; coluna?: boolean }) {
    return (
        <Link href={href} className={cn('flex min-h-20 min-w-0 items-center gap-4 rounded-2xl border-2 bg-card px-4 py-3 outline-none hover:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/60', coluna && 'md:flex-col md:items-start md:p-5')}>
            {Icone && <Icone aria-hidden className="size-8 shrink-0 text-primary" />}
            <span className="min-w-0 break-words">
                <span className="block text-xl font-bold">{titulo}</span>
                <span className="block text-muted-foreground">{texto}</span>
            </span>
        </Link>
    );
}
