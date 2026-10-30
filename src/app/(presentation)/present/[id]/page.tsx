'use client';

import { CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { Loader2, Megaphone, Music, User } from 'lucide-react';
import { EscalaItem, EventoCargo } from '@/types/database';
import { nomesDoItem } from '@/lib/participantes';
import { cn } from '@/lib/utils';
import { formatarContagem, horaCurta, horaNoDia, parseDataEvento } from '@/lib/datas';
import { indiceAtual, indiceSeguinte, isSeccao, nivelContagem, NivelContagem, segundosRestantes } from '@/lib/escala';
import { useEvento } from '@/hooks/use-evento';
import { CONFIG_PADRAO, useLiturgiaConfig } from '@/hooks/use-liturgia-config';

const COR_CONTAGEM: Record<NivelContagem, string | null> = {
  normal: null, // accent colour
  aviso: '#f59e0b',
  critico: '#ef4444',
  excedido: '#ef4444',
};

/** People and music of an item — both can be present (e.g. "Erika" + the song she sings). */
function Detalhe({ item, cargos, className }: { item: EscalaItem; cargos: EventoCargo[]; className?: string }) {
  const nomes = nomesDoItem(item, cargos);
  if (!item.musica && nomes.length === 0) return null;
  return (
    <div className={cn("flex flex-col items-center gap-1", className)}>
      {nomes.length > 0 && (
        <span className="inline-flex items-center gap-3"><User className="w-[0.8em] h-[0.8em] opacity-70 shrink-0" />{nomes.join(' · ')}</span>
      )}
      {item.musica && (
        <span className="inline-flex items-center gap-3"><Music className="w-[0.8em] h-[0.8em] opacity-70 shrink-0" />{item.musica}</span>
      )}
    </div>
  );
}

const VELOCIDADE_LETREIRO = 4; // em per second
const ESPACO_LETREIRO = 3; // em between the end of the message and its repeat

/** One line; if it doesn't fit, it scrolls in a loop like a bus destination sign. */
function Letreiro({ texto, className }: { texto: string; className?: string }) {
  const linha = texto.split('\n').map(s => s.trim()).filter(Boolean).join(' · ');
  const caixa = useRef<HTMLDivElement>(null);
  const medida = useRef<HTMLSpanElement>(null);
  const [duracao, setDuracao] = useState<number | null>(null);

  useLayoutEffect(() => {
    const medir = () => {
      if (!caixa.current || !medida.current) return;
      const largura = medida.current.offsetWidth;
      const fonte = parseFloat(getComputedStyle(medida.current).fontSize);
      setDuracao(largura > caixa.current.clientWidth + 1 ? (largura + ESPACO_LETREIRO * fonte) / (VELOCIDADE_LETREIRO * fonte) : null);
    };
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(caixa.current!);
    obs.observe(medida.current!);
    return () => obs.disconnect();
  }, [linha]);

  return (
    <div ref={caixa} className={cn("min-w-0 overflow-hidden", className)}>
      <div className={cn("flex w-max", duracao && "letreiro")} style={duracao ? { animationDuration: `${duracao}s` } : undefined}>
        <span ref={medida} className="whitespace-nowrap" style={duracao ? { marginRight: `${ESPACO_LETREIRO}em` } : undefined}>{linha}</span>
        {duracao && <span aria-hidden className="whitespace-nowrap" style={{ marginRight: `${ESPACO_LETREIRO}em` }}>{linha}</span>}
      </div>
    </div>
  );
}

export default function PresentationPage() {
  const params = useParams();
  const id = params?.id as string | undefined;

  const { evento, escala, cargos, loading } = useEvento(id);
  const { config: configBD } = useLiturgiaConfig(evento?.igreja_id, { live: true });
  const config = configBD ?? { ...CONFIG_PADRAO, igreja_id: 0 };

  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setAgora(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const tema = {
    '--proj-fundo': config.cor_fundo,
    '--proj-texto': config.cor_texto,
    '--proj-destaque': config.cor_destaque,
    backgroundColor: 'var(--proj-fundo)',
    color: 'var(--proj-texto)',
  } as CSSProperties;

  if (loading && !evento) return <div className="flex h-screen w-screen items-center justify-center bg-black text-white"><Loader2 className="animate-spin h-10 w-10" /></div>;
  if (!evento) return <div className="flex h-screen w-screen items-center justify-center bg-black text-white text-2xl">Evento não encontrado</div>;

  const relogio = agora.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const activeIndex = indiceAtual(escala);
  const item = activeIndex !== -1 ? escala[activeIndex] : null;
  const seguinteIdx = indiceSeguinte(escala, activeIndex);
  const seguinte = seguinteIdx !== -1 ? escala[seguinteIdx] : null;
  const terminado = !item && escala.some(i => i.status === 'concluido');

  const restante = segundosRestantes(item ?? undefined, agora);
  const corContagem = restante !== null ? (COR_CONTAGEM[nivelContagem(restante)] ?? 'var(--proj-destaque)') : undefined;

  // Countdown to the start of the service (needs the event time).
  const inicioCulto = evento.hora ? horaNoDia(evento.hora, parseDataEvento(evento.data)) : null;
  const faltaParaInicio = inicioCulto ? Math.round((inicioCulto.getTime() - agora.getTime()) / 1000) : null;
  const mostrarContagemInicio = !item && !terminado && faltaParaInicio !== null && faltaParaInicio > 0 && faltaParaInicio < 6 * 3600;

  const proximosItens = escala.filter(i => !isSeccao(i)).slice(0, 3);

  return (
    <div className={cn("h-screen w-screen overflow-hidden relative flex flex-col items-center justify-center p-8 text-center animate-in fade-in duration-500", evento.mensagem_projecao && "pt-[32vh]")} style={tema}>

      {config.logo_url && (item || terminado) && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={config.logo_url} alt="" className="absolute top-8 left-10 h-16 w-auto object-contain opacity-90" />
      )}

      {/* Waiting / finished screen */}
      {!item && (
        <div className="space-y-8 flex flex-col items-center">
          {config.logo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={config.logo_url} alt="" className="h-40 w-auto object-contain" />
          )}
          <h1 className="text-6xl font-black tracking-tighter opacity-90">{evento.titulo}</h1>

          {mostrarContagemInicio ? (
            <div className="space-y-2">
              <p className="text-2xl uppercase tracking-widest opacity-60">O culto começa em</p>
              <div className="text-9xl font-black font-mono tracking-widest" style={{ color: 'var(--proj-destaque)' }}>
                {formatarContagem(faltaParaInicio!)}
              </div>
            </div>
          ) : config.mostrar_relogio && (
            <div className="text-8xl font-black font-mono tracking-widest">{relogio}</div>
          )}

          {config.mensagem_espera && !terminado && (
            <p className="text-3xl max-w-4xl opacity-80 whitespace-pre-line">{config.mensagem_espera}</p>
          )}

          {terminado ? (
            <p className="text-2xl uppercase tracking-widest opacity-60">Culto terminado</p>
          ) : !config.mensagem_espera && (
            <>
              <p className="text-2xl uppercase tracking-widest opacity-60">A aguardar início...</p>
              <div className="mt-8 text-left max-w-2xl mx-auto space-y-4 opacity-50">
                {proximosItens.map((i, n) => (
                  <div key={i.id} className="flex items-center gap-4 text-xl">
                    <span className="font-bold" style={{ color: 'var(--proj-destaque)' }}>{n + 1}.</span> {i.titulo}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Active item */}
      {item && (
        <div className="flex-1 flex flex-col justify-center items-center w-full max-w-6xl space-y-6">
          {config.mostrar_relogio && (
            <div className={cn("font-black font-mono tracking-widest opacity-50", restante !== null ? "text-4xl" : "text-7xl")}>
              {relogio}
            </div>
          )}

          {restante !== null && (
            <div className={cn("text-8xl font-black font-mono tracking-widest", restante < 0 && "animate-pulse")} style={{ color: corContagem }}>
              {formatarContagem(restante)}
            </div>
          )}

          <div
            className="inline-flex items-center gap-3 px-4 py-1 rounded-full border text-sm font-bold tracking-wider uppercase"
            style={{ color: 'var(--proj-destaque)', borderColor: 'var(--proj-destaque)' }}
          >
            Agora
          </div>

          <h1 className="font-black tracking-tight text-6xl md:text-8xl leading-tight">{item.titulo}</h1>

          <Detalhe item={item} cargos={cargos} className="text-4xl md:text-5xl font-light opacity-85" />

          {item.observacoes && (
            <div className="mt-4 p-6 rounded-xl border max-w-3xl" style={{ borderColor: 'color-mix(in srgb, var(--proj-texto) 15%, transparent)', backgroundColor: 'color-mix(in srgb, var(--proj-texto) 5%, transparent)' }}>
              <p className="text-2xl md:text-3xl italic opacity-80">&ldquo;{item.observacoes}&rdquo;</p>
            </div>
          )}

          {(item.hora_inicio || item.hora_fim_fixa || item.duracao) && (
            <div className="flex items-center justify-center gap-6 text-2xl font-mono mt-2 opacity-60">
              {item.hora_inicio && <span>▶ {horaCurta(item.hora_inicio)}</span>}
              {item.hora_fim_fixa ? (
                <span className="font-bold" style={{ color: corContagem }}>■ {item.hora_fim_fixa.slice(0, 5)}</span>
              ) : item.duracao && item.hora_inicio ? (
                <span className="font-bold" style={{ color: corContagem }}>■ {horaCurta(new Date(new Date(item.hora_inicio).getTime() + item.duracao * 60000))} ~</span>
              ) : item.duracao ? (
                <span>⏱ {item.duracao} min</span>
              ) : null}
            </div>
          )}
        </div>
      )}

      {/* Next up */}
      {item && seguinte && config.mostrar_seguinte && (
        <div className="absolute bottom-10 right-10 text-right opacity-60 max-w-md">
          <p className="text-sm uppercase tracking-widest opacity-70 mb-1">A seguir</p>
          <div className="text-xl md:text-2xl font-bold">{seguinte.titulo}</div>
          <Detalhe item={seguinte} cargos={cargos} className="text-lg items-end" />
        </div>
      )}

      {/* Message from the sound desk to the platform — flashes, then stays; keeps the countdown visible */}
      {evento.mensagem_projecao && (
        <div
          key={evento.mensagem_projecao}
          className="alerta-tribuna absolute top-0 inset-x-0 z-10 min-h-[30vh] flex items-center justify-center gap-6 px-12 py-8 bg-amber-400 text-black shadow-2xl"
        >
          <Megaphone className="h-20 w-20 shrink-0" />
          <Letreiro texto={evento.mensagem_projecao} className="text-6xl md:text-8xl font-black leading-tight" />
        </div>
      )}
    </div>
  );
}
