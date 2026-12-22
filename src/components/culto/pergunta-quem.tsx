'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useCulto } from '@/components/culto/contexto';
import { ListaPessoas } from '@/components/culto/lista-pessoas';
import { OPCAO, OPCAO_LIGADA } from '@/components/culto/pergunta-hino';
import { ocupacoes } from '@/components/culto/ocupacoes';
import { CAMPO } from '@/components/escala/estilo';
import { Falta, SO_TEXTO } from '@/components/simples/pecas';
import { Input } from '@/components/ui/input';
import { nomesDaFuncao } from '@/lib/escala';
import { Pessoa } from '@/lib/marcar';
import { Rascunho } from '@/lib/momento';
import { slotVazio } from '@/lib/participantes';
import { cn } from '@/lib/utils';

interface Props {
  pergunta: string;
  lista: Rascunho[];
  onMudar: (lista: Rascunho[]) => void;
  /** Place being filled in. */
  ativo: number;
  onAtivo: (i: number) => void;
  pesquisa: string;
  onPesquisa: (texto: string) => void;
}

const nomeDe = (p: Rascunho) => (p.substituto_id ? p.substituto_nome : p.nome) ?? null;

/** "Quem faz?": one person, or several, each with what they do ("canta", "piano"). */
export function PerguntaQuem({ pergunta, lista, onMudar, ativo, onAtivo, pesquisa, onPesquisa }: Props) {
  const { evento, membros, cargos, funcoes } = useCulto();
  const [verEquipa, setVerEquipa] = useState(false);

  const lugares: Rascunho[] = lista.length ? lista : [{ novo: true }];
  const i = Math.min(ativo, lugares.length - 1);
  const atual = lugares[i];
  const varias = lugares.length > 1;

  const mudarAtual = (p: Rascunho) => onMudar(lugares.map((x, j) => (j === i ? p : x)));
  const escolher = (pessoa: Pessoa, nome: string) => {
    const novos = lugares.map((x, j) => (j === i ? { papel: atual.papel ?? null, pessoa_id: 'id' in pessoa ? pessoa.id : null, nome } : x));
    onMudar(novos);
    onPesquisa('');
    const seguinte = novos.findIndex(slotVazio);
    if (seguinte !== -1) onAtivo(seguinte);
  };
  const juntar = () => {
    onMudar([...lugares, { novo: true }]);
    onAtivo(lugares.length);
    onPesquisa('');
  };
  const tirar = () => {
    // The only place of a moment that needs someone stays, empty.
    onMudar(varias || atual.novo ? lugares.filter((_, j) => j !== i) : [{ papel: atual.papel ?? null }]);
    onAtivo(0);
    onPesquisa('');
  };

  const funcao = (id?: number | null) => {
    const nomes = id ? nomesDaFuncao(cargos, id) : [];
    return { nome: funcoes.find(f => f.id === id)?.nome ?? 'uma função', quem: nomes.join(', ') };
  };
  const texto = (p: Rascunho) => {
    if (!p.funcao_id) return nomeDe(p);
    const { nome, quem } = funcao(p.funcao_id);
    return quem ? `${quem}, de ${nome}` : `Quem ficar em ${nome}`;
  };

  const chaveAtual = atual.substituto_id ? `m:${atual.substituto_id}` : atual.pessoa_id ? `m:${atual.pessoa_id}` : atual.nome ? `e:${atual.nome.trim()}` : null;
  const doMomento = atual.funcao_id ? funcao(atual.funcao_id) : null;

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold">{pergunta}</h2>

      {varias && (
        <ul className="space-y-2.5" aria-label="Quem participa">
          {lugares.map((p, j) => (
            <li key={j}>
              <button type="button" aria-pressed={j === i} onClick={() => { onAtivo(j); onPesquisa(''); }} className={cn(OPCAO, j === i && OPCAO_LIGADA)}>
                <span className="min-w-0 flex-1 basis-40">
                  <span className="block text-lg text-muted-foreground first-letter:uppercase">{p.papel || `Pessoa ${j + 1}`}</span>
                  {slotVazio(p) ? <Falta>Falta escolher</Falta> : <b>{texto(p)}</b>}
                </span>
                {j === i && <b className="text-lg text-primary">A escolher</b>}
              </button>
            </li>
          ))}
        </ul>
      )}

      {doMomento ? (
        <div className="space-y-2 rounded-xl bg-secondary px-4 py-4 text-foreground">
          <p className="text-xl">
            {doMomento.quem ? <><b>{doMomento.quem}</b>, que está em {doMomento.nome}.</> : <>Quem ficar em <b>{doMomento.nome}</b>. Ainda não está escolhido.</>}
          </p>
          <div className="-ml-2 flex flex-wrap gap-x-6">
            <Link className={SO_TEXTO} href={`/liturgia/evento/${evento.id}/culto/funcao/${atual.funcao_id}`}>{doMomento.quem ? 'Mudar' : 'Escolher'} quem está em {doMomento.nome}</Link>
            <button type="button" className={SO_TEXTO} onClick={() => mudarAtual({ papel: atual.papel ?? null })}>Escolher outra pessoa só para este momento</button>
          </div>
        </div>
      ) : (
        <>
          {!varias && chaveAtual && (
            <p className="text-xl">Está escolhido: <b>{nomeDe(atual)}</b>{atual.substituto_id && atual.nome ? `, em vez de ${atual.nome}` : ''}</p>
          )}
          <ListaPessoas key={i} membros={membros} escolhidas={chaveAtual ? [chaveAtual] : []} ocupados={ocupacoes(cargos)} permiteExterno
            pesquisa={pesquisa} onPesquisa={onPesquisa} onEscolher={escolher} />
          {funcoes.length > 0 && (
            <div className="space-y-2.5">
              <button type="button" aria-expanded={verEquipa} className={cn(SO_TEXTO, '-ml-2 text-left')} onClick={() => setVerEquipa(v => !v)}>Usar sempre quem está numa função</button>
              {verEquipa && funcoes.map(f => (
                <button key={f.id} type="button" className={OPCAO} onClick={() => { setVerEquipa(false); mudarAtual({ papel: atual.papel ?? null, funcao_id: f.id }); }}>
                  <span className="min-w-0 flex-1 basis-40">Quem estiver em {f.nome}
                    {funcao(f.id).quem && <span className="block text-base text-muted-foreground">Agora: {funcao(f.id).quem}</span>}
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {(varias || atual.papel) && (
        <div className="space-y-2">
          <label htmlFor="papel" className="block font-bold">O que faz? <span className="font-normal text-muted-foreground">Por exemplo: canta, piano</span></label>
          <Input id="papel" value={atual.papel ?? ''} autoComplete="off" onChange={e => mudarAtual({ ...atual, papel: e.target.value })} className={CAMPO} />
        </div>
      )}
      <div className="-ml-2 flex flex-wrap gap-x-6">
        {!slotVazio(atual) || varias ? <button type="button" className={SO_TEXTO} onClick={juntar}>Juntar outra pessoa</button> : null}
        {!slotVazio(atual) || varias ? <button type="button" className={SO_TEXTO} onClick={tirar}>{nomeDe(atual) ? `Tirar ${nomeDe(atual)}` : 'Tirar esta pessoa'}</button> : null}
      </div>
    </div>
  );
}
