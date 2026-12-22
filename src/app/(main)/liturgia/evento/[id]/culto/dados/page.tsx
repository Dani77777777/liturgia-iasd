'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCulto } from '@/components/culto/contexto';
import { useConfirmar } from '@/components/confirm-provider';
import { avisoErro, avisoFeito, BOTAO, CAMPO, mensagemErro } from '@/components/escala/estilo';
import { Aviso } from '@/components/protecao';
import { PAGINA, PRINCIPAL, Voltar } from '@/components/simples/pecas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatarDataEvento } from '@/lib/datas';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

const SEM_PERMISSAO = { code: '42501' };

/** Day, time and name of the service, and deleting it. */
export default function DadosPage() {
  const { evento, permissoes, recarregar } = useCulto();
  const router = useRouter();
  const confirmar = useConfirmar();
  const [antes] = useState({ titulo: evento.titulo ?? '', data: evento.data.slice(0, 10), hora: evento.hora?.slice(0, 5) ?? '' });
  const [dados, setDados] = useState(antes);
  const [ocupado, setOcupado] = useState(false);
  const base = `/liturgia/evento/${evento.id}/culto`;

  if (!permissoes.editar) return <Aviso titulo="Não tens permissão para mudar este culto" />;

  const gravar = async (d: typeof antes) => {
    const { data, error } = await supabase.from('dbEventos').update({ titulo: d.titulo.trim(), data: d.data, hora: d.hora || null }).eq('id', evento.id).select('id');
    if (error || !data.length) throw error ?? SEM_PERMISSAO;
  };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!dados.titulo.trim()) return avisoErro('Falta o nome do culto.');
    if (!dados.data) return avisoErro('Falta escolher o dia.');
    setOcupado(true);
    try {
      await gravar(dados);
      avisoFeito('O culto foi mudado.', async () => {
        try {
          await gravar(antes);
          avisoFeito('Desfeito. Está como antes.');
        } catch (erro) {
          avisoErro(mensagemErro(erro));
        }
        await recarregar();
      });
      await recarregar();
      router.push(base);
    } catch (erro) {
      console.error(erro);
      avisoErro(mensagemErro(erro));
      setOcupado(false);
    }
  };

  const apagar = async () => {
    if (!await confirmar({
      titulo: 'Apagar este culto?',
      descricao: `${evento.titulo ?? 'O culto'}, ${formatarDataEvento(evento.data)}: apaga também o programa e quem estava escolhido. Não dá para voltar atrás.`,
      confirmar: 'Apagar o culto',
      destrutivo: true,
    })) return;
    const { data, error } = await supabase.from('dbEventos').delete().eq('id', evento.id).select('id');
    if (error || !data.length) {
      console.error(error);
      return avisoErro(mensagemErro(error ?? SEM_PERMISSAO));
    }
    avisoFeito('O culto foi apagado.');
    router.replace('/liturgia/agenda');
  };

  return (
    <div className={`${PAGINA} space-y-6 pb-10`}>
      <div className="space-y-1">
        <Voltar href={base}>Voltar ao culto</Voltar>
        <h1 className="text-3xl font-bold">Dia, hora e nome</h1>
      </div>
      <form onSubmit={guardar} className="space-y-5">
        <div className="space-y-2">
          <label htmlFor="data" className="block font-bold">Que dia é?</label>
          <Input id="data" type="date" value={dados.data} onChange={e => setDados({ ...dados, data: e.target.value })} className={CAMPO} />
        </div>
        <div className="space-y-2">
          <label htmlFor="hora" className="block font-bold">A que horas começa?</label>
          <Input id="hora" type="time" value={dados.hora} onChange={e => setDados({ ...dados, hora: e.target.value })} className={CAMPO} />
        </div>
        <div className="space-y-2">
          <label htmlFor="titulo" className="block font-bold">Como se chama?</label>
          <Input id="titulo" value={dados.titulo} autoComplete="off" onChange={e => setDados({ ...dados, titulo: e.target.value })} className={CAMPO} />
        </div>
        <Button type="submit" className={PRINCIPAL} disabled={ocupado}>{ocupado ? 'A guardar…' : 'Guardar'}</Button>
      </form>
      <div className="mt-12 border-t pt-6">
        <Button variant="outline" className={cn(BOTAO, 'border-destructive text-destructive hover:text-destructive')} onClick={apagar}>Apagar este culto</Button>
      </div>
    </div>
  );
}
