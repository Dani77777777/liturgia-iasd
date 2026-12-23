'use client';

import { TIPOS } from '@/components/culto/editar-momento';
import { PerguntaHino } from '@/components/culto/pergunta-hino';
import { BOTAO, CAMPO } from '@/components/escala/estilo';
import { MaisOpcoes, Pergunta } from '@/components/simples/pecas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { slotsDoModelo } from '@/lib/participantes';
import { Funcao, LiturgiaModeloItem, SlotModelo, TipoItem } from '@/types/database';

/** One moment of a model: what is always the same in every service. */
export function MomentoDoModelo({ item, funcoes, onMudar }: {
  item: LiturgiaModeloItem;
  funcoes: Funcao[];
  onMudar: (campos: Partial<LiturgiaModeloItem>) => void;
}) {
  const lugares = slotsDoModelo(item);
  const porLugares = (participantes: SlotModelo[]) => onMudar({ participantes });
  const porLugar = (i: number, campos: Partial<SlotModelo>) => porLugares(lugares.map((s, j) => (j === i ? { ...s, ...campos } : s)));

  return (
    <div className="space-y-5">
      <Pergunta id="titulo" titulo="Como se chama?">
        <Input id="titulo" value={item.titulo} autoComplete="off" onChange={e => onMudar({ titulo: e.target.value })} placeholder="Por exemplo: Hino inicial" className={CAMPO} />
      </Pergunta>
      <Pergunta id="tipo" titulo="O que é?">
        <select id="tipo" value={item.tipo} onChange={e => onMudar({ tipo: e.target.value as TipoItem })} className={CAMPO}>
          {TIPOS.map(t => <option key={t.valor} value={t.valor}>{t.nome}</option>)}
        </select>
      </Pergunta>

      {item.tipo !== 'seccao' && (
        <>
          <fieldset className="space-y-4">
            <legend className="mb-2 text-2xl font-bold">Quem participa?</legend>
            {lugares.length === 0 && <p>Ninguém em especial.</p>}
            {lugares.map((s, i) => (
              <div key={i} className="space-y-3 rounded-2xl border-2 p-4">
                <Pergunta id={`quem-${i}`} titulo={lugares.length > 1 ? `Pessoa ${i + 1}` : 'Quem?'}>
                  <select id={`quem-${i}`} value={s.funcao_id ?? ''} onChange={e => porLugar(i, { funcao_id: Number(e.target.value) || null })} className={CAMPO}>
                    <option value="">Escolhe-se em cada culto</option>
                    {funcoes.map(f => <option key={f.id} value={f.id}>Quem está em {f.nome}</option>)}
                  </select>
                </Pergunta>
                <Pergunta id={`papel-${i}`} titulo="O que faz? (se for preciso)">
                  <Input id={`papel-${i}`} value={s.papel ?? ''} autoComplete="off" onChange={e => porLugar(i, { papel: e.target.value || null })} placeholder="Por exemplo: canta" className={CAMPO} />
                </Pergunta>
                <Button variant="outline" className={BOTAO} aria-label={`Tirar a pessoa ${i + 1}`} onClick={() => porLugares(lugares.filter((_, j) => j !== i))}>Tirar</Button>
              </div>
            ))}
            <Button variant="outline" className={BOTAO} onClick={() => porLugares([...lugares, {}])}>{lugares.length ? 'Juntar outra pessoa' : 'Juntar uma pessoa'}</Button>
          </fieldset>

          <div>
            <MaisOpcoes titulo="É sempre o mesmo hino?" texto={item.musica_fixa || 'Aparece já escolhido em todos os cultos novos'}>
              <PerguntaHino valor={item.musica_fixa ?? ''} onMudar={musica_fixa => onMudar({ musica_fixa })} />
            </MaisOpcoes>
            <MaisOpcoes texto="Duração, hora de fim e notas">
              <Pergunta id="duracao" titulo="Quantos minutos dura?">
                <Input id="duracao" type="number" inputMode="numeric" min="1" disabled={!!item.hora_fim_fixa} aria-describedby="fim-ajuda"
                  value={item.duracao ?? ''} onChange={e => onMudar({ duracao: parseInt(e.target.value) || null })} className={CAMPO} />
              </Pergunta>
              <Pergunta id="fim" titulo="Ou acaba a uma hora certa?" ajuda="Só se usa um dos dois. Apaga um para usares o outro.">
                <Input id="fim" type="time" disabled={!!item.duracao} aria-describedby="fim-ajuda"
                  value={item.hora_fim_fixa ?? ''} onChange={e => onMudar({ hora_fim_fixa: e.target.value || null })} className={CAMPO} />
              </Pergunta>
              <Pergunta id="notas" titulo="Notas para a equipa">
                <Textarea id="notas" rows={3} value={item.instrucoes ?? ''} onChange={e => onMudar({ instrucoes: e.target.value })} className={CAMPO} />
              </Pergunta>
            </MaisOpcoes>
          </div>
        </>
      )}
    </div>
  );
}
