'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCulto } from '@/components/culto/contexto';
import { TIPOS } from '@/components/culto/editar-momento';
import { avisoErro, avisoFeito, BOTAO, CAMPO, mensagemErro } from '@/components/escala/estilo';
import { PAGINA, PRINCIPAL, Voltar } from '@/components/simples/pecas';
import { Aviso } from '@/components/protecao';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatarDataEvento } from '@/lib/datas';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { EscalaItem, TipoItem } from '@/types/database';

/** Saves the new order, writing only what moved. */
async function gravarOrdem(antes: EscalaItem[], depois: EscalaItem[]) {
  const mudaram = depois.map((item, i) => ({ id: item.id, ordem: i + 1 })).filter(n => antes.find(a => a.id === n.id)?.ordem !== n.ordem);
  const respostas = await Promise.all(mudaram.map(n => supabase.from('dbEscalas').update({ ordem: n.ordem }).eq('id', n.id)));
  const falhou = respostas.find(r => r.error);
  if (falhou) throw falhou.error;
}

export default function OrdemPage() {
  const { evento, escala, permissoes, setEscala, recarregar } = useCulto();
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [aJuntar, setAJuntar] = useState(false);
  const [dito, setDito] = useState('');
  const [titulo, setTitulo] = useState('');
  const [tipo, setTipo] = useState<TipoItem>('responsabilidade');
  const [depoisDe, setDepoisDe] = useState('fim');
  const base = `/liturgia/evento/${evento.id}/culto`;

  if (!permissoes.editar) return <Aviso titulo="Não tens permissão para mudar a ordem" />;

  const mover = async (i: number, passo: -1 | 1) => {
    const nova = [...escala];
    [nova[i], nova[i + passo]] = [nova[i + passo], nova[i]];
    setOcupado(true);
    setEscala(nova.map((item, j) => ({ ...item, ordem: j + 1 })));
    try {
      await gravarOrdem(escala, nova);
      setDito(`${escala[i].titulo} passou para o lugar ${i + passo + 1} de ${escala.length}.`);
    } catch (e) {
      console.error(e);
      avisoErro(mensagemErro(e));
      await recarregar();
    }
    setOcupado(false);
  };

  const juntar = async (e: FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return avisoErro('Falta o nome. Escreve como se chama o momento.');
    setOcupado(true);
    try {
      const { data, error } = await supabase.from('dbEscalas')
        .insert({ evento_id: evento.id, titulo: titulo.trim(), tipo, ordem: Math.max(0, ...escala.map(i => i.ordem)) + 1 })
        .select('*').single();
      if (error) throw error;
      if (depoisDe !== 'fim') {
        const i = escala.findIndex(x => String(x.id) === depoisDe) + 1;
        await gravarOrdem([...escala, data], [...escala.slice(0, i), data, ...escala.slice(i)]);
      }
      await recarregar();
      avisoFeito(`${titulo.trim()} foi junto ao culto.`);
      if (tipo === 'seccao' || tipo === 'fixo') {
        setTitulo('');
        setAJuntar(false);
      } else router.push(`${base}/momento/${data.id}`);
    } catch (erro) {
      console.error(erro);
      avisoErro(mensagemErro(erro));
      await recarregar();
    }
    setOcupado(false);
  };

  return (
    <div className={`${PAGINA} space-y-6 pb-10`}>
      <div className="space-y-1">
        <Voltar href={base}>Voltar ao culto</Voltar>
        <h1 className="text-3xl font-bold">Juntar ou mudar a ordem</h1>
        <p className="text-muted-foreground first-letter:uppercase">{formatarDataEvento(evento.data)}</p>
      </div>

      {aJuntar ? (
        <form onSubmit={juntar} className="space-y-4 rounded-2xl border-2 border-primary p-4">
          <h2 className="text-2xl font-bold">Juntar um momento</h2>
          <div className="space-y-2">
            <label htmlFor="titulo" className="block font-bold">Como se chama?</label>
            <Input id="titulo" value={titulo} autoComplete="off" autoFocus placeholder="Por exemplo: Momento especial" onChange={e => setTitulo(e.target.value)} className={CAMPO} />
          </div>
          <div className="space-y-2">
            <label htmlFor="tipo" className="block font-bold">O que é?</label>
            <select id="tipo" value={tipo} onChange={e => setTipo(e.target.value as TipoItem)} className={CAMPO}>
              {TIPOS.map(t => <option key={t.valor} value={t.valor}>{t.nome}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <label htmlFor="depois" className="block font-bold">Em que lugar?</label>
            <select id="depois" value={depoisDe} onChange={e => setDepoisDe(e.target.value)} className={CAMPO}>
              <option value="fim">No fim</option>
              {escala.slice(0, -1).map(i => <option key={i.id} value={i.id}>Depois de: {i.titulo}</option>)}
            </select>
          </div>
          <Button type="submit" className={PRINCIPAL} disabled={ocupado}>Juntar</Button>
          <Button type="button" variant="outline" className={cn(BOTAO, 'w-full')} onClick={() => setAJuntar(false)}>Cancelar</Button>
        </form>
      ) : (
        <Button className={PRINCIPAL} onClick={() => setAJuntar(true)}>Juntar um momento</Button>
      )}

      <p role="status" className="sr-only">{dito}</p>
      <ol className="divide-y border-y">
        {escala.map((item, i) => (
          <li key={item.id} className={cn('flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3', item.tipo === 'seccao' && 'bg-secondary px-3')}>
            <Link href={`${base}/momento/${item.id}`} className="flex min-h-12 min-w-0 flex-1 basis-40 items-center rounded-md text-xl font-bold text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/60">
              {item.titulo}
            </Link>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className={BOTAO} disabled={ocupado || i === 0} aria-label={`Subir ${item.titulo}`} onClick={() => mover(i, -1)}>Subir</Button>
              <Button variant="outline" className={BOTAO} disabled={ocupado || i === escala.length - 1} aria-label={`Descer ${item.titulo}`} onClick={() => mover(i, 1)}>Descer</Button>
            </div>
          </li>
        ))}
      </ol>
      {escala.length === 0 && <p>Este culto ainda não tem programa. Começa por juntar um momento.</p>}
    </div>
  );
}
