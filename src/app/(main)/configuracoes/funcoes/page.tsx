'use client';

import { FormEvent, Suspense, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Funcao } from '@/types/database';
import { faltaMigracao } from '@/lib/acoes';
import { combinam, ordenarFuncoes } from '@/lib/escala-geral';
import { cn } from '@/lib/utils';
import { ACarregar } from '@/components/a-carregar';
import { useChurch } from '@/components/church-provider';
import { useConfirmar } from '@/components/confirm-provider';
import { ColorPicker } from '@/components/color-picker';
import { avisoErro, avisoFeito, BOTAO, CAMPO, mensagemErro } from '@/components/escala/estilo';
import { Caixa, Fechar, LinhaMudar, MaisOpcoes, PAGINA, Pergunta, PRINCIPAL, Voltar } from '@/components/simples/pecas';
import { useVista } from '@/components/simples/vista';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

/** Name, whether it is in the schedule and how many people. The rest is under "Mais opções". */
function FormFuncao({ funcao, outras, igrejaId, ordemNova, onGuardado, onApagada }: {
  funcao: Funcao | null;
  /** The other roles that can go with this one; empty before the 2026-12-29 migration. */
  outras: Funcao[];
  igrejaId: number;
  ordemNova: number;
  onGuardado: () => void;
  onApagada: () => void;
}) {
  const confirmar = useConfirmar();
  const [nome, setNome] = useState(funcao?.nome ?? '');
  const [descricao, setDescricao] = useState(funcao?.descricao ?? '');
  const [cor, setCor] = useState(funcao?.cor || '#6b7280');
  const [permiteExterno, setPermiteExterno] = useState(funcao?.permite_externo ?? false);
  const [naEscala, setNaEscala] = useState(funcao?.na_escala ?? true);
  const [ordem, setOrdem] = useState(String(funcao?.ordem ?? ordemNova));
  const [minimo, setMinimo] = useState(String(funcao?.minimo ?? 1));
  const [nomeMensagem, setNomeMensagem] = useState(funcao?.nome_mensagem ?? '');
  const juntasAntes = funcao ? outras.filter(o => combinam(o, funcao)).map(o => o.id) : [];
  const [juntas, setJuntas] = useState(juntasAntes);
  const [aGuardar, setAGuardar] = useState(false);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return avisoErro('Falta o nome. Escreve como se chama a função.');
    setAGuardar(true);
    const base = { nome: nome.trim(), descricao, cor, permite_externo: permiteExterno, igreja_id: igrejaId };
    const escala = {
      na_escala: naEscala,
      ordem: parseInt(ordem) || 0,
      minimo: Math.min(20, Math.max(1, parseInt(minimo) || 1)),
      nome_mensagem: nomeMensagem.trim() || null,
      ...(outras.length > 0 && { combina_com: juntas }),
    };
    const gravar = (dados: Partial<Funcao>) => funcao
      ? supabase.from('dbFuncoes').update(dados).eq('id', funcao.id)
      : supabase.from('dbFuncoes').insert([dados]);

    let { error } = await gravar({ ...base, ...escala });
    // Before the general schedule migration those columns don't exist
    if (faltaMigracao(error)) ({ error } = await gravar(base));
    // It may be written on the other role instead: take it out there too.
    for (const o of outras) {
      if (error || !funcao || juntas.includes(o.id) || !o.combina_com?.includes(funcao.id)) continue;
      ({ error } = await supabase.from('dbFuncoes').update({ combina_com: o.combina_com.filter(id => id !== funcao.id) }).eq('id', o.id));
    }
    setAGuardar(false);
    if (error) {
      console.error('Erro ao guardar a função:', error);
      return avisoErro(mensagemErro(error));
    }
    avisoFeito(`${nome.trim()}: guardado.`);
    onGuardado();
  };

  const apagar = async () => {
    if (!funcao || !await confirmar({
      titulo: `Apagar a função “${funcao.nome}”?`,
      descricao: 'Só se pode apagar uma função que não esteja em nenhum culto nem modelo.',
      confirmar: 'Apagar',
      destrutivo: true,
    })) return;
    const { error } = await supabase.from('dbFuncoes').delete().eq('id', funcao.id);
    if (error) {
      console.error('Erro ao apagar a função:', error);
      return avisoErro(error.code === '23503' ? 'Não se pode apagar: esta função está num culto ou num modelo.' : mensagemErro(error));
    }
    avisoFeito(`${funcao.nome} foi apagada.`);
    onApagada();
  };

  return (
    <>
      <form onSubmit={guardar} className="space-y-5">
        <Pergunta id="nome" titulo="Como se chama?">
          <Input id="nome" value={nome} autoComplete="off" onChange={e => setNome(e.target.value)} placeholder="Por exemplo: Pregador" className={CAMPO} />
        </Pergunta>
        <Caixa ligada={naEscala} onMudar={setNaEscala} titulo="Aparece na Escala" texto="Na página Escala e nas mensagens por WhatsApp." />
        {naEscala && (
          <Pergunta id="minimo" titulo="Quantas pessoas em cada culto?">
            <Input id="minimo" type="number" inputMode="numeric" min={1} max={20} value={minimo} onChange={e => setMinimo(e.target.value)} className={CAMPO} />
          </Pergunta>
        )}
        {naEscala && outras.length > 0 && (
          <MaisOpcoes titulo="A mesma pessoa também pode fazer" texto={juntas.length ? outras.filter(o => juntas.includes(o.id)).map(o => o.nome).join(', ') : 'Nenhuma outra função'}>
            <p className="text-muted-foreground">Escolhe as funções que quem faz esta também pode fazer no mesmo dia. A Escala dá a sugestão e não avisa. Ninguém é marcado sozinho.</p>
            <div>
              {outras.map(o => (
                <Caixa key={o.id} titulo={o.nome} ligada={juntas.includes(o.id)} onMudar={l => setJuntas(l ? [...juntas, o.id] : juntas.filter(id => id !== o.id))} />
              ))}
            </div>
          </MaisOpcoes>
        )}
        <MaisOpcoes texto="Descrição, cor, convidados e nome nas mensagens">
          <Caixa ligada={permiteExterno} onMudar={setPermiteExterno} titulo="Pode ser alguém de fora" texto="Deixa escrever o nome de quem não está na lista de membros." />
          {naEscala && (
            <>
              <Pergunta id="nome-mensagem" titulo="Nome nas mensagens" ajuda="Se ficar vazio, usa o nome da função.">
                <Input id="nome-mensagem" aria-describedby="nome-mensagem-ajuda" maxLength={60} value={nomeMensagem} onChange={e => setNomeMensagem(e.target.value)} placeholder={nome || 'Por exemplo: Diaconato'} className={CAMPO} />
              </Pergunta>
              <Pergunta id="ordem" titulo="Lugar na Escala" ajuda="O número mais baixo aparece primeiro.">
                <Input id="ordem" aria-describedby="ordem-ajuda" type="number" inputMode="numeric" value={ordem} onChange={e => setOrdem(e.target.value)} className={CAMPO} />
              </Pergunta>
            </>
          )}
          <Pergunta id="descricao" titulo="Descrição">
            <Input id="descricao" value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="Por exemplo: Responsável pela mensagem" className={CAMPO} />
          </Pergunta>
          <ColorPicker titulo="Cor" value={cor} onChange={setCor} />
        </MaisOpcoes>
        <Button type="submit" className={PRINCIPAL} disabled={aGuardar}>{aGuardar ? 'A guardar…' : 'Guardar'}</Button>
      </form>
      {funcao && (
        <div className="mt-12 border-t pt-6">
          <Button variant="outline" className={cn(BOTAO, 'border-destructive text-destructive hover:text-destructive')} onClick={apagar}>Apagar esta função</Button>
        </div>
      )}
    </>
  );
}

function Funcoes() {
  const { selectedChurchId } = useChurch();
  const { ver, abrir, fechar, titulo } = useVista();
  const [dados, setDados] = useState<{ igrejaId: number; funcoes: Funcao[]; erro: boolean } | null>(null);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    if (!selectedChurchId) return;
    let ativo = true;
    supabase.from('dbFuncoes').select('*').eq('igreja_id', selectedChurchId).order('nome').then(({ data, error }) => {
      if (!ativo) return;
      if (error) console.error('Erro ao carregar as funções:', error);
      setDados({ igrejaId: selectedChurchId, funcoes: ordenarFuncoes(data ?? []), erro: !!error });
    });
    return () => { ativo = false; };
  }, [selectedChurchId, versao]);

  const atuais = dados?.igrejaId === selectedChurchId ? dados : null;
  const aberta = atuais?.funcoes.find(f => String(f.id) === ver) ?? null;
  const acabar = () => {
    fechar();
    setVersao(v => v + 1);
  };

  if (atuais && selectedChurchId && (aberta || ver === 'nova')) {
    return (
      <div className={`${PAGINA} space-y-5`}>
        <div className="space-y-1">
          <Fechar onClick={fechar}>Voltar às funções</Fechar>
          <h1 ref={titulo} tabIndex={-1} className="text-3xl font-bold break-words outline-none">{aberta?.nome ?? 'Função nova'}</h1>
        </div>
        <FormFuncao key={ver} funcao={aberta} outras={atuais.funcoes.filter(f => f.id !== aberta?.id && f.na_escala && f.combina_com)} igrejaId={selectedChurchId} onGuardado={acabar} onApagada={acabar}
          ordemNova={Math.max(0, ...atuais.funcoes.map(f => f.ordem ?? 0)) + 1} />
      </div>
    );
  }

  return (
    <div className={`${PAGINA} space-y-6`}>
      <div className="space-y-1">
        <Voltar href="/definicoes">Voltar às definições</Voltar>
        <h1 ref={titulo} tabIndex={-1} className="text-3xl font-bold outline-none">Funções</h1>
        <p className="text-muted-foreground">O que as pessoas fazem no culto: pregador, diáconos, som e outras.</p>
      </div>
      <Button className={PRINCIPAL} onClick={() => abrir('nova')}>Criar uma função</Button>
      {!atuais ? (
        <ACarregar />
      ) : atuais.erro ? (
        <div className="space-y-4 text-center">
          <p>Não foi possível carregar as funções. Verifica a ligação à internet.</p>
          <Button className={BOTAO} onClick={() => setVersao(v => v + 1)}>Tentar outra vez</Button>
        </div>
      ) : atuais.funcoes.length === 0 ? (
        <p>Ainda não há funções. Começa por criar uma.</p>
      ) : (
        <ul className="divide-y border-y">
          {atuais.funcoes.map(f => (
            <li key={f.id}>
              <LinhaMudar titulo={f.nome} onClick={() => abrir(f.id)}>
                {[f.na_escala === false ? 'Não aparece na Escala' : f.na_escala ? `${f.minimo} por culto` : '', f.permite_externo ? 'pode ser alguém de fora' : '',
                  f.na_escala ? atuais.funcoes.filter(o => o.na_escala && combinam(o, f)).map(o => o.nome).join(', ').replace(/^(?=.)/, 'a mesma pessoa pode fazer ') : ''].filter(Boolean).join(', ')}
              </LinhaMudar>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function FuncoesPage() {
  return <Suspense><Funcoes /></Suspense>;
}
