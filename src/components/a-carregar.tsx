import { Loader2 } from 'lucide-react';

/** Puts every spinner on the same turn, so that one taking the place of another isn't noticed. */
const acertar = (e: HTMLElement | null) => {
  e?.querySelector('svg')?.getAnimations?.().forEach(a => { a.startTime = 0; });
};

/** The only "loading" of the pages: always in the middle of the window, whatever is being loaded. */
export function ACarregar() {
  return (
    <div role="status" aria-label="A carregar" ref={acertar} className="pointer-events-none fixed inset-0 !m-0 z-30 flex items-center justify-center print:hidden">
      <span className="rounded-full border bg-background p-3 text-primary shadow-sm"><Loader2 aria-hidden className="size-8 animate-spin" /></span>
    </div>
  );
}
