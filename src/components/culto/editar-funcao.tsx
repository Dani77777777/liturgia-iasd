'use client';

import { useState } from 'react';
import { useCulto } from '@/components/culto/contexto';
import { useGuardar } from '@/components/culto/guardar';
import { ListaPessoas, pessoaPeloNome } from '@/components/culto/lista-pessoas';
import { ocupacoes } from '@/components/culto/ocupacoes';
import { avisoErro } from '@/components/escala/estilo';
import { Falta, PAGINA, SO_TEXTO, Voltar } from '@/components/simples/pecas';
import { formatarDataEvento } from '@/lib/datas';
import { cargoPreenchido, nomeResponsavel } from '@/lib/escala';
import { chavePessoa, sugestoesPara } from '@/lib/escala-geral';
import { chaveDe, mudarEquipa, Pessoa } from '@/lib/marcar';
import { Funcao } from '@/types/database';

interface Escolhida {
  chave: string;
  pessoa: Pessoa;
  nome: string;
}

/** Who does a role of the team: one person, or several when the role needs more. */
export function EditarFuncao({ funcao }: { funcao: Funcao }) {
  const { evento, cargos, membros, funcoes } = useCulto();
  const [antes] = useState<Escolhida[]>(() => cargos
    .filter(c => c.funcao_id === funcao.id && cargoPreenchido(c))
    .map(c => {
      const id = c.substituto_id ?? c.pessoa_id;
      return { chave: chavePessoa(c)!, pessoa: id ? { id } : { nome: c.pessoa_nome! }, nome: nomeResponsavel(c) ?? '' };
    }));
  const [escolhidas, setEscolhidas] = useState(antes);
  const minimo = funcao.minimo ?? 1;
  const [varias, setVarias] = useState(minimo > 1 || antes.length > 1);
  const [pesquisa, setPesquisa] = useState('');

  const tirar = (chave: string) => setEscolhidas(l => l.filter(e => e.chave !== chave));
  const escolher = (pessoa: Pessoa, nome: string) => {
    const nova = { chave: chaveDe(pessoa), pessoa, nome };
    setPesquisa('');
    if (escolhidas.some(e => e.chave === nova.chave)) tirar(nova.chave);
    else setEscolhidas(varias ? [...escolhidas, nova] : [nova]);
  };

  const guardar = async () => {
    let lista = escolhidas;
    if (pesquisa.trim()) {
      const membro = pessoaPeloNome(pesquisa, membros);
      if (!membro) {
        avisoErro('Falta tocar no nome. Escolhe-o na lista e guarda outra vez.');
        return false as const;
      }
      const nova = { chave: `m:${membro.id}`, pessoa: { id: membro.id }, nome: membro.nome };
      lista = varias ? [...lista.filter(e => e.chave !== nova.chave), nova] : [nova];
    }
    const chaves = (l: Escolhida[]) => l.map(e => e.chave).sort().join('|');
    if (chaves(lista) === chaves(antes)) return null;
    const desfazer = await mudarEquipa({ evento, cargos }, funcao, lista.map(e => e.pessoa));
    return { feito: `${funcao.nome}: ${lista.map(e => e.nome).join(', ') || 'ninguém escolhido'}.`, desfazer };
  };

  const mudou = !!pesquisa.trim() || escolhidas.map(e => e.chave).join('|') !== antes.map(e => e.chave).join('|');
  const { voltar, aoVoltar, botoes } = useGuardar({ chave: `funcao-${funcao.id}`, mudou, guardar });
  const faltam = minimo - escolhidas.length;

  return (
    <div className={`${PAGINA} space-y-6 pb-32`}>
      <div className="space-y-1">
        <Voltar href={voltar} onClick={aoVoltar}>Voltar ao culto</Voltar>
        <h1 className="text-3xl leading-tight font-bold break-words">{funcao.nome}</h1>
        <p className="text-muted-foreground first-letter:uppercase">{formatarDataEvento(evento.data)}</p>
      </div>

      <div className="space-y-3">
        <h2 className="text-2xl font-bold">Quem faz?</h2>
        <div role="status" className="space-y-1">
          {escolhidas.length > 0 && <p>{escolhidas.length === 1 ? 'Está escolhido:' : `Estão escolhidas ${escolhidas.length} pessoas:`}</p>}
          <ul className="divide-y">
            {escolhidas.map(e => (
              <li key={e.chave} className="flex flex-wrap items-center justify-between gap-x-4">
                <b className="text-xl">{e.nome}</b>
                <button type="button" aria-label={`Tirar ${e.nome}`} className={SO_TEXTO} onClick={() => tirar(e.chave)}>Tirar</button>
              </li>
            ))}
          </ul>
          {faltam > 0 && <Falta>{faltam === 1 ? (escolhidas.length ? 'Falta mais 1 pessoa' : 'Falta escolher') : `Faltam ${faltam} pessoas`}</Falta>}
        </div>
        {!varias && escolhidas.length > 0 && <button type="button" className={`${SO_TEXTO} -ml-2`} onClick={() => setVarias(true)}>Juntar outra pessoa</button>}
        <ListaPessoas membros={membros} escolhidas={escolhidas.map(e => e.chave)} ocupados={ocupacoes(cargos, funcao.id)}
          sugeridos={sugestoesPara(funcao, [{ evento, cargos }], funcoes).map(s => s.chave)} permiteExterno={funcao.permite_externo}
          pesquisa={pesquisa} onPesquisa={setPesquisa} onEscolher={escolher} />
      </div>

      {botoes}
    </div>
  );
}
