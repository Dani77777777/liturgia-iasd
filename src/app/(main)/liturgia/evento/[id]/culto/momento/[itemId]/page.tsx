'use client';

import { useParams } from 'next/navigation';
import { useCulto } from '@/components/culto/contexto';
import { EditarMomento } from '@/components/culto/editar-momento';
import { PAGINA, Voltar } from '@/components/simples/pecas';

export default function MomentoPage() {
  const { itemId } = useParams<{ itemId: string }>();
  const { evento, escala, permissoes } = useCulto();
  const item = escala.find(i => String(i.id) === itemId);

  if (!item || !permissoes.editar) {
    return (
      <div className={`${PAGINA} space-y-4`}>
        <Voltar href={`/liturgia/evento/${evento.id}/culto`}>Voltar ao culto</Voltar>
        <h1 className="text-3xl font-bold">{item ? 'Não tens permissão para mudar isto' : 'Este momento já não existe'}</h1>
      </div>
    );
  }
  // What is being typed stays, even if the service changes on another device.
  return <EditarMomento key={item.id} item={item} />;
}
