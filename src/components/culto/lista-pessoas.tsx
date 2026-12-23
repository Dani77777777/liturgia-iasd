'use client';

import { useState } from 'react';
import { OPCAO, OPCAO_LIGADA } from '@/components/culto/pergunta-hino';
import { JuntarMembro } from '@/components/juntar-membro';
import { CAMPO } from '@/components/escala/estilo';
import { SO_TEXTO } from '@/components/simples/pecas';
import { Input } from '@/components/ui/input';
import { chaveDe, Pessoa } from '@/lib/marcar';
import { cn } from '@/lib/utils';
import { MembroResumo } from '@/types/database';

const POUCOS = 8;

const semAcentos = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

/** Someone whose name was typed in full but not picked from the list. */
export const pessoaPeloNome = (nome: string, membros: MembroResumo[]) => {
  const iguais = membros.filter(m => semAcentos(m.nome) === semAcentos(nome));
  return iguais.length === 1 ? iguais[0] : null;
};

interface Props {
  membros: MembroResumo[];
  /** Keys (chaveDe) of who is chosen. */
  escolhidas: string[];
  /** What each member already does in this service, e.g. "Louvor". */
  ocupados: Map<number, string[]>;
  /** Keys of who can do this too: they come first. */
  sugeridos?: string[];
  permiteExterno: boolean;
  pesquisa: string;
  onPesquisa: (texto: string) => void;
  onEscolher: (pessoa: Pessoa, nome: string) => void;
}

/** Search field with the names under it. */
export function ListaPessoas({ membros, escolhidas, ocupados, sugeridos = [], permiteExterno, pesquisa, onPesquisa, onEscolher }: Props) {
  const [todos, setTodos] = useState(false);
  const palavras = semAcentos(pesquisa).split(/\s+/).filter(Boolean);
  const peso = (m: MembroResumo) => (escolhidas.includes(`m:${m.id}`) ? 2 : sugeridos.includes(`m:${m.id}`) ? 1 : 0);
  const encontrados = membros
    .filter(m => palavras.every(p => semAcentos(m.nome).includes(p)))
    .sort((a, b) => peso(b) - peso(a));
  const visiveis = todos ? encontrados : encontrados.slice(0, POUCOS);
  const externo = pesquisa.trim();

  return (
    <div className="space-y-3">
      <Input type="search" autoComplete="off" value={pesquisa} placeholder="Procurar um nome" aria-label="Procurar um nome"
        onChange={e => onPesquisa(e.target.value)}
        className={cn(CAMPO, 'min-h-16 rounded-xl border-2 border-primary text-xl md:text-xl')} />
      <ul className="space-y-2.5" aria-label="Pessoas">
        {visiveis.map(m => {
          const pessoa = { id: m.id };
          const ligada = escolhidas.includes(chaveDe(pessoa));
          return (
            <li key={m.id}>
              <button type="button" aria-pressed={ligada} onClick={() => onEscolher(pessoa, m.nome)} className={cn(OPCAO, ligada && OPCAO_LIGADA)}>
                <span className="min-w-0 flex-1 basis-40">
                  {m.nome}
                  {ocupados.has(m.id) && <span className="block text-base text-muted-foreground">{peso(m) === 1 ? 'Sugestão: já está em' : 'Neste culto também está em:'} {ocupados.get(m.id)!.join(', ')}</span>}
                </span>
                {ligada && <b className="text-lg text-primary">Escolhido</b>}
              </button>
            </li>
          );
        })}
        {permiteExterno && externo.length > 1 && !pessoaPeloNome(externo, membros) && (
          <li>
            <button type="button" className={cn(OPCAO, 'border-dashed')} onClick={() => onEscolher({ nome: externo }, externo)}>
              Escolher “{externo}”, que não está na lista
            </button>
          </li>
        )}
      </ul>
      {encontrados.length > visiveis.length && (
        <button type="button" className={cn(SO_TEXTO, '-ml-2')} onClick={() => setTodos(true)}>Ver todos os nomes ({encontrados.length})</button>
      )}
      <p role="status" className="text-muted-foreground">
        {encontrados.length === 0 && !(permiteExterno && externo.length > 1) ? 'Não há ninguém com esse nome.'
          : permiteExterno && !externo ? 'Não está na lista? Escreve o nome em cima.' : ''}
      </p>
      {encontrados.length === 0 && <JuntarMembro />}
    </div>
  );
}
