'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { v4 as uuidv4 } from 'uuid';
import { useChurch } from '@/components/church-provider';
import { useConfirmar } from '@/components/confirm-provider';
import { TIPOS } from '@/components/culto/editar-momento';
import { avisoErro, avisoFeito, BOTAO, CAMPO, mensagemErro } from '@/components/escala/estilo';
import { EquipaDoModelo } from '@/components/liturgia/modelo-equipa';
import { MomentoDoModelo } from '@/components/liturgia/modelo-momento';
import { Fechar, LinhaMudar, PAGINA, Pergunta, PRINCIPAL, Voltar } from '@/components/simples/pecas';
import { useVista } from '@/components/simples/vista';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatarHino, lerHino } from '@/lib/hinario';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { Funcao, LiturgiaModelo, LiturgiaModeloItem } from '@/types/database';

const LISTA = '/liturgia/modelos';

/** People needed in each role (funcao_id → how many). */
export type Equipa = Map<number, number>;

/** A model: name, who helps and the order. Nothing is saved until "Guardar o modelo". */
export function ModelForm({ initialData }: { initialData?: LiturgiaModelo | null }) {
  const router = useRouter();
  const confirmar = useConfirmar();
  const { selectedChurchId } = useChurch();
  const { ver, abrir, fechar, titulo } = useVista();

  const [funcoes, setFuncoes] = useState<Funcao[]>([]);
  const [nome, setNome] = useState(initialData?.nome ?? '');
  const [itens, setItens] = useState<LiturgiaModeloItem[]>(() => initialData?.itens ?? (initialData ? [] : [
    { id: uuidv4(), titulo: 'Hino inicial', tipo: 'musica', fixo: false },
    { id: uuidv4(), titulo: 'Oração', tipo: 'responsabilidade', fixo: false },
  ]));
  const [equipa, setEquipa] = useState<Equipa>(() => new Map((initialData?.cargos ?? []).map(c => [c.funcao_id, c.quantidade || 1])));
  const [mudou, setMudou] = useState(false);
  const [aGuardar, setAGuardar] = useState(false);
  const [dito, setDito] = useState('');

  useEffect(() => {
    if (!selectedChurchId) return;
    let ativo = true;
    supabase.from('dbFuncoes').select('*').eq('igreja_id', selectedChurchId).order('nome').then(({ data }) => {
      if (ativo) setFuncoes(data ?? []);
    });
    return () => { ativo = false; };
  }, [selectedChurchId]);

  const mudarItens = (novos: LiturgiaModeloItem[]) => { setItens(novos); setMudou(true); };

  const mover = (i: number, passo: -1 | 1) => {
    const novos = [...itens];
    [novos[i], novos[i + passo]] = [novos[i + passo], novos[i]];
    mudarItens(novos);
    setDito(`${itens[i].titulo} passou para o lugar ${i + passo + 1} de ${itens.length}.`);
  };

  const juntar = () => {
    const novo: LiturgiaModeloItem = { id: uuidv4(), titulo: '', tipo: 'musica', fixo: false, instrucoes: '', participantes: [] };
    mudarItens([...itens, novo]);
    abrir(novo.id);
  };

  const guardarEquipa = async (modeloId: number) => {
    // Roles used by moments ("quem tiver a função") must exist in the service's team too
    const lugares = new Map(equipa);
    for (const item of itens) {
      for (const s of item.participantes ?? []) if (s.funcao_id && !lugares.has(s.funcao_id)) lugares.set(s.funcao_id, 1);
    }
    const { error } = await supabase.from('dbModeloCargos').delete().eq('modelo_id', modeloId);
    if (error) throw error;
    if (lugares.size === 0) return;
    const { error: erro } = await supabase.from('dbModeloCargos')
      .insert([...lugares].map(([funcao_id, quantidade]) => ({ modelo_id: modeloId, funcao_id, quantidade })));
    if (erro) throw erro;
  };

  const guardar = async () => {
    if (!nome.trim()) {
      avisoErro('Falta o nome. Escreve como se chama o modelo.');
      document.getElementById('nome')?.focus();
      return;
    }
    if (!selectedChurchId) return avisoErro('Falta escolher a igreja, em cima.');
    const semNome = itens.find(i => !i.titulo.trim());
    if (semNome) {
      avisoErro('Há um momento sem nome. Escreve como se chama, ou tira-o.');
      return abrir(semNome.id);
    }
    setAGuardar(true);
    try {
      const limpos = itens.map(i => {
        const hino = i.musica_fixa ? lerHino(i.musica_fixa) : null;
        return { ...i, titulo: i.titulo.trim(), ...(hino && { musica_fixa: formatarHino(...hino) }) };
      });
      const dados = { nome: nome.trim(), itens: limpos, igreja_id: selectedChurchId };
      const { data, error } = initialData?.id
        ? await supabase.from('dbLiturgiaModelos').update(dados).eq('id', initialData.id).select('id').single()
        : await supabase.from('dbLiturgiaModelos').insert([dados]).select('id').single();
      if (error) throw error;
      await guardarEquipa(data.id);
      avisoFeito(`${nome.trim()}: guardado.`);
      router.push(LISTA);
    } catch (erro) {
      console.error('Erro ao guardar o modelo:', erro);
      avisoErro(mensagemErro(erro));
      setAGuardar(false);
    }
  };

  const aoVoltar = async (e: React.MouseEvent) => {
    if (!mudou) return;
    e.preventDefault();
    if (await confirmar({
      titulo: 'Sair sem guardar?',
      descricao: 'O que mudaste neste modelo ainda não foi guardado.',
      confirmar: 'Sair sem guardar',
      cancelar: 'Ficar aqui',
    })) router.push(LISTA);
  };

  const apagar = async () => {
    if (!initialData || !await confirmar({
      titulo: `Apagar o modelo “${initialData.nome}”?`,
      descricao: 'Os cultos já criados com este modelo ficam como estão.',
      confirmar: 'Apagar',
      destrutivo: true,
    })) return;
    try {
      // Services remember the model they came from: let go of it first, or the foreign key stops the delete.
      for (const pedido of [
        supabase.from('dbEventos').update({ modelo_id: null }).eq('modelo_id', initialData.id),
        supabase.from('dbModeloCargos').delete().eq('modelo_id', initialData.id),
        supabase.from('dbLiturgiaModelos').delete().eq('id', initialData.id),
      ]) {
        const { error } = await pedido;
        if (error) throw error;
      }
      avisoFeito(`${initialData.nome} foi apagado.`);
      router.push(LISTA);
    } catch (erro) {
      console.error('Erro ao apagar o modelo:', erro);
      avisoErro(mensagemErro(erro));
    }
  };

  const aberto = itens.find(i => i.id === ver);
  if (aberto || ver === 'equipa') {
    return (
      <div className={`${PAGINA} space-y-5`}>
        <div className="space-y-1">
          <Fechar onClick={fechar}>Voltar ao modelo</Fechar>
          <h1 ref={titulo} tabIndex={-1} className="text-3xl font-bold break-words outline-none">{aberto ? aberto.titulo || 'Momento novo' : 'Quem ajuda'}</h1>
          <p className="text-muted-foreground">{nome || 'Modelo novo'}</p>
        </div>
        {aberto ? (
          <MomentoDoModelo key={aberto.id} item={aberto} funcoes={funcoes} onMudar={campos => mudarItens(itens.map(i => (i.id === aberto.id ? { ...i, ...campos } : i)))} />
        ) : (
          <EquipaDoModelo equipa={equipa} funcoes={funcoes} igrejaId={selectedChurchId}
            onMudar={e => { setEquipa(e); setMudou(true); }} onCriada={f => setFuncoes(l => [...l, f].sort((a, b) => a.nome.localeCompare(b.nome, 'pt')))} />
        )}
        <Button className={PRINCIPAL} onClick={fechar}>Pronto</Button>
        <p className="text-muted-foreground">Fica guardado quando carregares em “Guardar o modelo”, no ecrã anterior.</p>
        {aberto && (
          <div className="mt-12 border-t pt-6">
            <Button variant="outline" className={cn(BOTAO, 'border-destructive text-destructive hover:text-destructive')}
              onClick={() => {
                const antes = itens;
                mudarItens(itens.filter(i => i.id !== aberto.id));
                fechar();
                avisoFeito(`${aberto.titulo || 'O momento'} saiu do modelo.`, () => setItens(antes));
              }}>
              Tirar do modelo
            </Button>
          </div>
        )}
      </div>
    );
  }

  const ajudam = [...equipa].map(([id, n]) => {
    const f = funcoes.find(x => x.id === id)?.nome;
    return f && (n > 1 ? `${f} (${n} pessoas)` : f);
  }).filter(Boolean).join(', ');

  return (
    <div className={`${PAGINA} space-y-6`}>
      <div className="space-y-1">
        <Voltar href={LISTA} onClick={aoVoltar}>Voltar aos modelos</Voltar>
        <h1 ref={titulo} tabIndex={-1} className="text-3xl font-bold break-words outline-none">{initialData ? 'Mudar o modelo' : 'Modelo novo'}</h1>
      </div>

      <Pergunta id="nome" titulo="Como se chama?">
        <Input id="nome" value={nome} autoComplete="off" onChange={e => { setNome(e.target.value); setMudou(true); }} placeholder="Por exemplo: Culto de sábado" className={CAMPO} />
      </Pergunta>

      <div className="border-y">
        <LinhaMudar titulo="Quem ajuda" onClick={() => abrir('equipa')}>{ajudam || 'Ainda ninguém'}</LinhaMudar>
      </div>

      <section className="space-y-3" aria-labelledby="ordem">
        <h2 id="ordem" className="text-2xl font-bold">Ordem do culto</h2>
        <p role="status" className="sr-only">{dito}</p>
        {itens.length === 0 ? <p>Ainda não há momentos. Começa por juntar o primeiro.</p> : (
          <ol className="divide-y border-y">
            {itens.map((item, i) => {
              const como = item.titulo || 'Sem nome';
              return (
                <li key={item.id} className={cn('flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3', item.tipo === 'seccao' && 'bg-secondary px-3')}>
                  <button type="button" onClick={() => abrir(item.id)}
                    className="min-h-12 min-w-0 flex-1 basis-40 cursor-pointer rounded-md text-left break-words outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60">
                    <b className="block text-xl text-primary">{como}</b>
                    <span className="block text-muted-foreground">{item.musica_fixa || TIPOS.find(t => t.valor === item.tipo)?.nome}</span>
                  </button>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" className={BOTAO} disabled={i === 0} aria-label={`Subir ${como}`} onClick={() => mover(i, -1)}>Subir</Button>
                    <Button variant="outline" className={BOTAO} disabled={i === itens.length - 1} aria-label={`Descer ${como}`} onClick={() => mover(i, 1)}>Descer</Button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        <Button variant="outline" className={cn(BOTAO, 'w-full')} onClick={juntar}>Juntar um momento</Button>
      </section>

      <Button className={PRINCIPAL} disabled={aGuardar} onClick={guardar}>{aGuardar ? 'A guardar…' : 'Guardar o modelo'}</Button>

      {initialData && (
        <div className="mt-12 border-t pt-6">
          <Button variant="outline" className={cn(BOTAO, 'border-destructive text-destructive hover:text-destructive')} onClick={apagar}>Apagar este modelo</Button>
        </div>
      )}
    </div>
  );
}
