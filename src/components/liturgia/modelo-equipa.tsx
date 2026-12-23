'use client';

import { FormEvent, useState } from 'react';
import { avisoErro, avisoFeito, BOTAO, CAMPO, mensagemErro } from '@/components/escala/estilo';
import type { Equipa } from '@/components/liturgia/model-form';
import { Caixa, MaisOpcoes, Pergunta } from '@/components/simples/pecas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { Funcao } from '@/types/database';

const MAX_PESSOAS = 20;

/** Which roles the services of this model need, and how many people in each. */
export function EquipaDoModelo({ equipa, funcoes, igrejaId, onMudar, onCriada }: {
  equipa: Equipa;
  funcoes: Funcao[];
  igrejaId: number | null;
  onMudar: (equipa: Equipa) => void;
  onCriada: (funcao: Funcao) => void;
}) {
  const [nome, setNome] = useState('');
  const [aCriar, setACriar] = useState(false);

  const por = (id: number, quantas: number | null) => {
    const nova = new Map(equipa);
    if (quantas) nova.set(id, quantas);
    else nova.delete(id);
    onMudar(nova);
  };

  const criar = async (e: FormEvent) => {
    e.preventDefault();
    if (!nome.trim() || !igrejaId) return avisoErro('Falta o nome. Escreve como se chama a função.');
    setACriar(true);
    const { data, error } = await supabase.from('dbFuncoes')
      .insert([{ nome: nome.trim(), cor: '#6b7280', permite_externo: false, igreja_id: igrejaId }]).select().single();
    setACriar(false);
    if (error) {
      console.error('Erro ao criar a função:', error);
      return avisoErro(mensagemErro(error));
    }
    onCriada(data);
    por(data.id, 1);
    setNome('');
    avisoFeito(`${data.nome} foi criada.`);
  };

  return (
    <div className="space-y-5">
      <p>Escolhe o que é preciso nestes cultos.</p>
      <ul className="divide-y border-y">
        {funcoes.map(f => {
          const quantas = equipa.get(f.id);
          return (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
              <div className="min-w-0 flex-1 basis-40"><Caixa ligada={!!quantas} onMudar={sim => por(f.id, sim ? f.minimo ?? 1 : null)} titulo={f.nome} /></div>
              {quantas && (
                <select aria-label={`Quantas pessoas em ${f.nome}?`} value={quantas} onChange={e => por(f.id, Number(e.target.value))} className={cn(CAMPO, 'w-auto max-w-full')}>
                  {Array.from({ length: MAX_PESSOAS }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n === 1 ? '1 pessoa' : `${n} pessoas`}</option>)}
                </select>
              )}
            </li>
          );
        })}
      </ul>
      <MaisOpcoes titulo="Falta aqui uma função?" texto="Cria-a sem sair do modelo">
        <form onSubmit={criar} className="space-y-3">
          <Pergunta id="nova-funcao" titulo="Como se chama?">
            <Input id="nova-funcao" value={nome} autoComplete="off" onChange={e => setNome(e.target.value)} placeholder="Por exemplo: Som" className={CAMPO} />
          </Pergunta>
          <Button type="submit" variant="outline" className={BOTAO} disabled={aCriar}>Criar a função</Button>
        </form>
      </MaisOpcoes>
    </div>
  );
}
