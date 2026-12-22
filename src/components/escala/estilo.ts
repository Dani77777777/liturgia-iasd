import { Atkinson_Hyperlegible } from 'next/font/google';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const letra = Atkinson_Hyperlegible({ subsets: ['latin'], weight: ['400', '700'] });

/** Easy-to-read typeface at 18px. Dialogs open outside the page, so they need it too. */
export const LEGIVEL = cn(letra.className, 'text-lg');

/** Big button, 56px or more. Sizes in rem, so they grow with the phone's text size. */
export const BOTAO = 'h-auto min-h-14 max-w-full shrink px-5 py-2 text-lg whitespace-normal';

export const CAMPO = 'h-auto min-h-14 w-full rounded-md border border-zinc-500 bg-background px-4 py-2 text-lg md:text-lg';

const TOAST = {
    // At the top it would cover "Voltar"
    position: 'bottom-center' as const,
    duration: 10000,
    className: `${letra.className} !text-base`,
    classNames: { actionButton: '!h-12 !px-4 !text-base !font-bold' },
};

export function mensagemErro(e: unknown): string {
    return (e as { code?: string })?.code === '42501'
        ? 'Isto já foi mudado por outra pessoa, ou não tens permissão. Vê como está agora.'
        : 'Não foi possível guardar. Verifica a ligação à internet e tenta outra vez.';
}

export const avisoErro = (texto: string) => { toast.error(texto, TOAST); };

/** Success message, with "Desfazer" when there is a way back. `emCima` for pages with their main button at the bottom. */
export function avisoFeito(texto: string, desfazer?: () => void, emCima = false) {
    toast.success(texto, { ...TOAST, ...(emCima && { position: 'top-center' as const }), action: desfazer && { label: 'Desfazer', onClick: desfazer } });
}
