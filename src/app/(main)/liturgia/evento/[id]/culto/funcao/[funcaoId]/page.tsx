'use client';

import { useParams } from 'next/navigation';
import { useCulto } from '@/components/culto/contexto';
import { EditarFuncao } from '@/components/culto/editar-funcao';
import { PAGINA, Voltar } from '@/components/simples/pecas';

export default function FuncaoPage() {
  const { funcaoId } = useParams<{ funcaoId: string }>();
  const { evento, funcoes, permissoes } = useCulto();
  const funcao = funcoes.find(f => String(f.id) === funcaoId);

  if (!funcao || !permissoes.marcar(funcao.id)) {
    return (
      <div className={`${PAGINA} space-y-4`}>
        <Voltar href={`/liturgia/evento/${evento.id}/culto`}>Voltar ao culto</Voltar>
        <h1 className="text-3xl font-bold">{funcao ? 'Não tens permissão para mudar isto' : 'Este culto não tem esta função'}</h1>
      </div>
    );
  }
  return <EditarFuncao key={funcao.id} funcao={funcao} />;
}
