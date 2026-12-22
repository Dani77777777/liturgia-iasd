'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCulto } from '@/components/culto/contexto';
import { useGuardar } from '@/components/culto/guardar';
import { pessoaPeloNome } from '@/components/culto/lista-pessoas';
import { PerguntaHino } from '@/components/culto/pergunta-hino';
import { PerguntaQuem } from '@/components/culto/pergunta-quem';
import { useConfirmar } from '@/components/confirm-provider';
import { avisoErro, avisoFeito, BOTAO, CAMPO, mensagemErro } from '@/components/escala/estilo';
import { Falta, PAGINA, Voltar } from '@/components/simples/pecas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { formatarDataEvento } from '@/lib/datas';
import { formatarHino, lerHino } from '@/lib/hinario';
import { mostrarHino, Pergunta } from '@/lib/linhas';
import { diferencas, guardarMomento, limparMomento, Momento, momentoDe } from '@/lib/momento';
import { slotVazio } from '@/lib/participantes';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { EscalaItem, TipoItem } from '@/types/database';

/** The kind only decides what is asked first and what counts as missing. */
export const TIPOS: { valor: TipoItem; nome: string }[] = [
  { valor: 'musica', nome: 'Hino ou música' },
  { valor: 'responsabilidade', nome: 'Alguém participa' },
  { valor: 'fixo', nome: 'Só informação' },
  { valor: 'seccao', nome: 'Título de um grupo' },
];

const LINHA = 'flex min-h-15 w-full cursor-pointer flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t py-2 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60';

/** The first question: what is missing, or what this kind of moment is about. */
function primeiraPergunta(m: Momento): Pergunta {
  if (m.tipo === 'musica' && !m.musica) return 'hino';
  if (m.participantes.some(slotVazio)) return 'quem';
  return m.tipo === 'musica' || (m.musica && !m.participantes.length) ? 'hino' : 'quem';
}

/** One moment of the service, one question at a time. */
export function EditarMomento({ item }: { item: EscalaItem }) {
  const { evento, cargos, membros, recarregar } = useCulto();
  const router = useRouter();
  const confirmar = useConfirmar();
  const [antes] = useState(() => momentoDe(item));
  const [momento, setMomento] = useState(antes);
  const [vista, setVista] = useState<Pergunta | 'opcoes'>(() => (antes.tipo === 'seccao' ? 'opcoes' : primeiraPergunta(antes)));
  const [ativo, setAtivo] = useState(() => Math.max(0, antes.participantes.findIndex(slotVazio)));
  const [pesquisa, setPesquisa] = useState('');

  const mudar = (campos: Partial<Momento>) => setMomento(m => ({ ...m, ...campos }));
  const seccao = momento.tipo === 'seccao';

  const guardar = async () => {
    let novo = momento;
    if (!novo.titulo.trim()) {
      avisoErro('Falta o nome. Escreve como se chama.');
      setVista('opcoes');
      return false as const;
    }
    const hino = novo.musica ? lerHino(novo.musica) : null;
    if (hino) novo = { ...novo, musica: formatarHino(...hino) };
    if (pesquisa.trim() && vista === 'quem') {
      // Typed a name and went straight to "Guardar"
      const membro = pessoaPeloNome(pesquisa, membros);
      if (!membro) {
        avisoErro('Falta tocar no nome. Escolhe-o na lista e guarda outra vez.');
        return false as const;
      }
      const lugares = novo.participantes.length ? novo.participantes : [{}];
      novo = { ...novo, participantes: lugares.map((p, i) => (i === Math.min(ativo, lugares.length - 1) ? { papel: p.papel ?? null, pessoa_id: membro.id, nome: membro.nome } : p)) };
    }
    const desfazer = await guardarMomento(item.id, antes, novo, cargos);
    return desfazer && { feito: `${novo.titulo.trim()}: guardado.`, desfazer };
  };

  const mudou = !!pesquisa.trim() || Object.keys(diferencas(antes, limparMomento(momento))).length > 0;
  const { voltar, aoVoltar, botoes } = useGuardar({ chave: `momento-${item.id}`, mudou, guardar });

  const apagar = async () => {
    if (!await confirmar({
      titulo: `Apagar “${item.titulo}”?`,
      descricao: 'Sai só deste culto. O modelo não muda.',
      confirmar: 'Apagar',
      destrutivo: true,
    })) return;
    const { data, error } = await supabase.from('dbEscalas').delete().eq('id', item.id).select('id');
    if (error || !data.length) {
      console.error(error);
      avisoErro(mensagemErro(error ?? { code: '42501' }));
      return;
    }
    avisoFeito(`${item.titulo} foi apagado.`, async () => {
      // Same row, same place in the order; only the id is new.
      const linha: Partial<EscalaItem> = { ...item };
      for (const campo of ['id', 'membro', 'substituto'] as const) delete linha[campo];
      const { error: erro } = await supabase.from('dbEscalas').insert(linha);
      if (erro) avisoErro(mensagemErro(erro));
      else avisoFeito('Desfeito. Está como antes.');
      await recarregar();
    });
    router.push(voltar);
    await recarregar();
  };

  const nomes = momento.participantes.filter(p => !slotVazio(p)).map(p => {
    const daFuncao = p.funcao_id && cargos.find(c => c.funcao_id === p.funcao_id)?.funcao?.nome;
    return daFuncao ? `Quem está em ${daFuncao}` : (p.substituto_id ? p.substituto_nome : p.nome);
  });
  const outra = vista === 'quem'
    ? { ir: 'hino' as const, titulo: 'Que hino vão cantar?', valor: momento.musica ? mostrarHino(momento.musica) : null, falta: momento.tipo === 'musica' && !momento.musica }
    : { ir: 'quem' as const, titulo: momento.tipo === 'musica' ? 'Quem canta ou toca?' : 'Quem faz?', valor: nomes.join(', ') || null, falta: momento.participantes.some(p => slotVazio(p) && !p.novo) };

  return (
    <div className={cn(PAGINA, 'space-y-6 pb-32')}>
      <div className="space-y-1">
        <Voltar href={voltar} onClick={aoVoltar}>Voltar ao culto</Voltar>
        <h1 className="text-3xl leading-tight font-bold break-words">{momento.titulo || 'Sem nome'}</h1>
        <p className="text-muted-foreground first-letter:uppercase">{formatarDataEvento(evento.data)}</p>
      </div>

      {vista === 'hino' && <PerguntaHino valor={momento.musica ?? ''} onMudar={musica => mudar({ musica: musica || null })} />}
      {vista === 'quem' && (
        <PerguntaQuem pergunta={momento.tipo === 'musica' ? 'Quem canta ou toca?' : 'Quem faz?'} lista={momento.participantes}
          onMudar={participantes => mudar({ participantes })} ativo={ativo} onAtivo={setAtivo} pesquisa={pesquisa} onPesquisa={setPesquisa} />
      )}
      {vista === 'opcoes' && (
        <div className="space-y-5">
          {!seccao && <h2 className="text-2xl font-bold">Mais opções</h2>}
          <div className="space-y-2">
            <label htmlFor="titulo" className="block font-bold">Nome</label>
            <Input id="titulo" value={momento.titulo} autoComplete="off" onChange={e => mudar({ titulo: e.target.value })} className={CAMPO} />
          </div>
          <div className="space-y-2">
            <label htmlFor="tipo" className="block font-bold">O que é?</label>
            <select id="tipo" value={momento.tipo} onChange={e => mudar({ tipo: e.target.value as TipoItem })} className={CAMPO}>
              {TIPOS.map(t => <option key={t.valor} value={t.valor}>{t.nome}</option>)}
            </select>
          </div>
          {!seccao && (
            <>
              <div className="space-y-2">
                <label htmlFor="duracao" className="block font-bold">Quantos minutos dura?</label>
                <Input id="duracao" type="number" inputMode="numeric" min="1" disabled={!!momento.hora_fim_fixa} aria-describedby="tempo-ajuda"
                  value={momento.duracao ?? ''} onChange={e => mudar({ duracao: parseInt(e.target.value) || null })} className={CAMPO} />
              </div>
              <div className="space-y-2">
                <label htmlFor="fim" className="block font-bold">Ou acaba a uma hora certa?</label>
                <Input id="fim" type="time" disabled={!!momento.duracao} aria-describedby="tempo-ajuda"
                  value={momento.hora_fim_fixa ?? ''} onChange={e => mudar({ hora_fim_fixa: e.target.value || null })} className={CAMPO} />
                <p id="tempo-ajuda" className="text-muted-foreground">Só se usa um dos dois. Apaga um para usares o outro.</p>
              </div>
              <div className="space-y-2">
                <label htmlFor="notas" className="block font-bold">Notas para a equipa</label>
                <Textarea id="notas" rows={3} value={momento.observacoes ?? ''} onChange={e => mudar({ observacoes: e.target.value || null })} className={CAMPO} />
              </div>
            </>
          )}
        </div>
      )}

      <div>
        {!seccao && (vista === 'opcoes' ? (
          <button type="button" className={cn(LINHA, 'border-b font-bold text-primary')} onClick={() => setVista(primeiraPergunta(momento))}>Fechar mais opções</button>
        ) : (
          <>
            {!(vista === 'quem' && pesquisa) && (
              <button type="button" className={LINHA} onClick={() => setVista(outra.ir)}>
                <span className="min-w-0 flex-1 basis-40">
                  <span className="block text-muted-foreground">{outra.titulo}</span>
                  {outra.valor && <b className="block">{outra.valor}</b>}
                  {outra.falta && <Falta>Falta escolher</Falta>}
                </span>
                <b className="text-primary">{outra.valor ? 'Mudar' : 'Escolher'}</b>
              </button>
            )}
            <button type="button" className={cn(LINHA, 'border-b')} onClick={() => setVista('opcoes')} aria-describedby="opcoes-ajuda">
              <span className="min-w-0 flex-1 basis-40">
                <b className="block text-primary">Mais opções</b>
                <span id="opcoes-ajuda" className="block text-muted-foreground">Nome, duração, hora de fim, notas e apagar</span>
              </span>
              <b className="text-primary">Abrir</b>
            </button>
          </>
        ))}
      </div>

      {botoes}

      {vista === 'opcoes' && (
        <div className="mt-12 border-t pt-6">
          <Button variant="outline" className={cn(BOTAO, 'border-destructive text-destructive hover:text-destructive')} onClick={apagar}>
            {seccao ? 'Apagar este título' : 'Apagar este momento'}
          </Button>
          {seccao && <p className="mt-2 text-muted-foreground">Os momentos que estão por baixo ficam.</p>}
        </div>
      )}
    </div>
  );
}
