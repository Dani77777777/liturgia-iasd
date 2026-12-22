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

export function Voltar({ href, onClick, children }: { href: string; onClick?: (e: React.MouseEvent) => void; children: ReactNode }) {
    return (
        <Link href={href} onClick={onClick} className={cn(SO_TEXTO, '-ml-2 justify-start gap-2 text-left')}>
            <ChevronLeft aria-hidden className="size-6 shrink-0" strokeWidth={2.5} /> {children}
        </Link>
    );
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
