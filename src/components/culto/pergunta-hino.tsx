'use client';

import { CAMPO } from '@/components/escala/estilo';
import { SO_TEXTO } from '@/components/simples/pecas';
import { Input } from '@/components/ui/input';
import { formatarHino, lerHino, procurarHinos } from '@/lib/hinario';
import { cn } from '@/lib/utils';

export const OPCAO = 'flex min-h-16 w-full cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border-2 bg-card px-4 py-2 text-left text-xl outline-none hover:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/60';
export const OPCAO_LIGADA = 'border-primary bg-accent shadow-[inset_0_0_0_1px_var(--primary)]';

/** "Que hino vão cantar?": number or name, or anything else as free text. */
export function PerguntaHino({ valor, onMudar }: { valor: string; onMudar: (valor: string) => void }) {
  const escolhido = lerHino(valor);
  const completo = !!escolhido && formatarHino(...escolhido) === valor.trim();
  const sugestoes = completo ? [escolhido] : procurarHinos(valor, 6);

  return (
    <div className="space-y-3">
      <label htmlFor="hino" className="block text-2xl font-bold">Que hino vão cantar?</label>
      <div className="flex flex-wrap items-center gap-2">
        <Input id="hino" type="text" autoComplete="off" value={valor} placeholder="Número ou nome" aria-describedby="hino-ajuda"
          onChange={e => onMudar(e.target.value)} onFocus={e => e.target.select()}
          className={cn(CAMPO, 'min-h-16 w-auto min-w-0 flex-1 basis-48 rounded-xl border-2 border-primary text-xl md:text-xl')} />
        {valor && <button type="button" className={SO_TEXTO} onClick={() => { onMudar(''); document.getElementById('hino')?.focus(); }}>Limpar</button>}
      </div>
      <ul className="space-y-2.5" aria-label="Hinos encontrados">
        {sugestoes.map(([n, titulo]) => {
          const ligado = escolhido?.[0] === n;
          return (
            <li key={n}>
              <button type="button" aria-pressed={ligado} onClick={() => onMudar(formatarHino(n, titulo))} className={cn(OPCAO, ligado && OPCAO_LIGADA)}>
                <b className="min-w-12">{n}</b>
                <span className="min-w-0 flex-1 basis-32">{titulo}</span>
                {ligado && <b className="text-lg text-primary">Escolhido</b>}
              </button>
            </li>
          );
        })}
      </ul>
      <p id="hino-ajuda" role="status" className="text-muted-foreground">
        {!valor.trim() ? 'Escreve o número do hino ou uma palavra do nome.'
          : sugestoes.length === 0 ? 'Não encontrei. Podes guardar assim, com o que escreveste.' : ''}
      </p>
    </div>
  );
}
