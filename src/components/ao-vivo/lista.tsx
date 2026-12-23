'use client';

import { jaFeito } from '@/lib/ao-vivo';
import { horaCurta } from '@/lib/datas';
import { mostrarHino } from '@/lib/linhas';
import { nomesDoItem } from '@/lib/participantes';
import { cn } from '@/lib/utils';
import { EscalaItem, EventoCargo } from '@/types/database';

/** The hymn and who does it, e.g. "35, Ele É Exaltado, Ana (piano)". */
export const detalhe = (item: EscalaItem, cargos: EventoCargo[]) =>
  [item.musica && mostrarHino(item.musica), ...nomesDoItem(item, cargos)].filter(Boolean).join(', ');

/** The whole programme, with what is done and what is on. `onIr` makes each line a button. */
export function ListaMomentos({ escala, cargos, onIr }: { escala: EscalaItem[]; cargos: EventoCargo[]; onIr?: (item: EscalaItem) => void }) {
  return (
    <ol className="space-y-2">
      {escala.map(item => {
        if (item.tipo === 'seccao') return <li key={item.id} className="pt-3 font-bold">{item.titulo}</li>;
        const agora = item.status === 'atual';
        const feito = jaFeito(escala, item);
        const quem = detalhe(item, cargos);
        const conteudo = (
          <>
            <span className="min-w-0 flex-1 basis-40 wrap-anywhere">
              <span className={cn('block', !feito && 'font-bold')}>{item.titulo}</span>
              {quem && <span className={cn('block text-base', agora ? '' : 'text-muted-foreground')}>{quem}</span>}
              {item.observacoes && <span className={cn('block text-base whitespace-pre-line', agora ? '' : 'text-muted-foreground')}>Nota: {item.observacoes}</span>}
            </span>
            {agora ? <b>Agora</b> : feito && <b className="text-muted-foreground">Feito{item.hora_inicio && <span className="font-normal">, às {horaCurta(item.hora_inicio)}</span>}</b>}
          </>
        );
        const caixa = cn('flex min-h-14 w-full flex-wrap items-center justify-between gap-x-3 rounded-lg px-4 py-2 text-left', agora ? 'bg-primary text-primary-foreground' : 'bg-card');
        return (
          <li key={item.id} aria-current={agora ? 'step' : undefined}>
            {onIr && !agora
              ? <button type="button" onClick={() => onIr(item)} className={cn(caixa, 'cursor-pointer outline-none hover:ring-2 hover:ring-primary focus-visible:ring-[3px] focus-visible:ring-ring/60')}>{conteudo}</button>
              : <div className={caixa}>{conteudo}</div>}
          </li>
        );
      })}
    </ol>
  );
}
