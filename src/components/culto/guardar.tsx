'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCulto } from '@/components/culto/contexto';
import { avisoErro, avisoFeito, mensagemErro } from '@/components/escala/estilo';
import { PRINCIPAL, SO_TEXTO } from '@/components/simples/pecas';
import { useConfirmar } from '@/components/confirm-provider';
import { Button } from '@/components/ui/button';
import { proximaFalta } from '@/lib/linhas';
import { Desfazer } from '@/lib/marcar';
import { cn } from '@/lib/utils';

/** Everything the "one question" screens share: go back, save, and go on to the next thing missing. */
export function useGuardar({ chave, mudou, guardar }: {
  chave: string;
  /** There is something that would be lost. */
  mudou: boolean;
  /** Saves and says how to undo it. `null` = nothing to save; `false` = can't yet, and the person was told why. */
  guardar: () => Promise<{ feito: string; desfazer: Desfazer } | null | false>;
}) {
  const { evento, grupos, permissoes, recarregar } = useCulto();
  const router = useRouter();
  const confirmar = useConfirmar();
  const soFalta = useSearchParams().get('ver') === 'falta';
  const [ocupado, setOcupado] = useState(false);

  const base = `/liturgia/evento/${evento.id}/culto`;
  const voltar = `${base}${soFalta ? '?ver=falta' : ''}`;
  const seguinte = proximaFalta(grupos, permissoes, chave);

  const gravarEIr = async (destino: string) => {
    setOcupado(true);
    try {
      const r = await guardar();
      if (r === false) return;
      if (r) {
        avisoFeito(r.feito, async () => {
          try {
            await r.desfazer();
            avisoFeito('Desfeito. Está como antes.');
          } catch (e) {
            console.error(e);
            avisoErro(mensagemErro(e));
          }
          await recarregar();
        });
        await recarregar();
      }
      router.push(destino);
    } catch (e) {
      console.error(e);
      avisoErro(mensagemErro(e));
    } finally {
      setOcupado(false);
    }
  };

  const aoVoltar = async (e: React.MouseEvent) => {
    if (!mudou) return;
    e.preventDefault();
    if (await confirmar({
      titulo: 'Sair sem guardar?',
      descricao: 'O que mudaste aqui ainda não foi guardado.',
      confirmar: 'Sair sem guardar',
      cancelar: 'Ficar aqui',
    })) router.push(voltar);
  };

  const botoes = (
    <div className="space-y-2">
      <Button className={cn(PRINCIPAL)} disabled={ocupado} onClick={() => gravarEIr(voltar)}>{ocupado ? 'A guardar…' : 'Guardar'}</Button>
      {seguinte && (
        <button type="button" className={cn(SO_TEXTO, 'w-full')} disabled={ocupado}
          onClick={() => gravarEIr(`${base}/${seguinte.tipo}/${seguinte.id}?ver=falta`)}>
          Guardar e ir para o que falta a seguir
        </button>
      )}
    </div>
  );

  return { voltar, aoVoltar, botoes };
}
