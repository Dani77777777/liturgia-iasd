'use client';

import { ReactNode, Suspense, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { isToday } from 'date-fns';
import { Loader2 } from 'lucide-react';
import { usePermissoes } from '@/components/auth-provider';
import { detalhe, ListaMomentos } from '@/components/ao-vivo/lista';
import { MensagemTribuna, mudarMensagem } from '@/components/ao-vivo/mensagem';
import { MiniaturaProjecao, useProjecao } from '@/components/ao-vivo/projecao';
import { FimDoCulto, TempoDoMomento } from '@/components/ao-vivo/tempo';
import { TrocarPessoa } from '@/components/ao-vivo/trocar';
import { useAoVivo } from '@/components/ao-vivo/usar-ao-vivo';
import { useConfirmar } from '@/components/confirm-provider';
import { avisoErro, avisoFeito, BOTAO, mensagemErro } from '@/components/escala/estilo';
import { Aviso } from '@/components/protecao';
import { SO_TEXTO, Voltar } from '@/components/simples/pecas';
import { Button } from '@/components/ui/button';
import { useEvento } from '@/hooks/use-evento';
import { useMembros } from '@/hooks/use-membros';
import { situacao } from '@/lib/ao-vivo';
import { formatarDataEvento, parseDataEvento } from '@/lib/datas';
import { mostrarHino } from '@/lib/linhas';
import { Desfazer } from '@/lib/marcar';
import { nomesDoItem } from '@/lib/participantes';
import { cn } from '@/lib/utils';
import { EscalaItem, EventoCargo } from '@/types/database';

type Vista = 'lista' | 'trocar' | 'mensagem' | 'opcoes';
const TITULOS: Record<Vista, string> = { lista: 'Lista toda', trocar: 'Trocar pessoa', mensagem: 'Mensagem à tribuna', opcoes: 'Mais opções' };

const ENORME = 'h-auto min-h-24 w-full max-w-full shrink rounded-2xl bg-sucesso px-4 py-4 text-[1.75rem] leading-tight font-bold whitespace-normal text-white hover:bg-sucesso/90';
const CONTORNO = 'h-auto min-h-16 w-full max-w-full shrink rounded-xl border-2 border-primary px-3 py-2 text-lg font-bold whitespace-normal text-primary';
const DISCRETO = 'h-auto min-h-16 w-full max-w-full shrink rounded-xl px-3 py-2 text-lg font-bold whitespace-normal lg:border-2 lg:border-primary lg:bg-background';

/** What was opened over the service: takes the whole page, with only the way back at the top. */
function Aberto({ titulo, base, fechar, children }: { titulo: string; base: string; fechar: () => void; children: ReactNode }) {
  const topo = useRef<HTMLHeadingElement>(null);
  useEffect(() => { topo.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, []);
  return (
    <div className="mx-auto w-full max-w-2xl space-y-5 px-5 py-3 pb-10">
      <div>
        <Voltar href={base} onClick={e => { e.preventDefault(); fechar(); }}>Voltar ao culto</Voltar>
        <h1 ref={topo} tabIndex={-1} className="text-3xl font-bold outline-none">{titulo}</h1>
      </div>
      {children}
    </div>
  );
}

/** The two things worth reading aloud about a moment: hymn, and who. */
function Quem({ item, cargos }: { item: EscalaItem; cargos: EventoCargo[] }) {
  const nomes = nomesDoItem(item, cargos).join(', ');
  return (
    <>
      {item.musica && <span className="block">{mostrarHino(item.musica)}</span>}
      {nomes && <span className="block">{nomes}</span>}
    </>
  );
}

function DuranteOCulto() {
  const { id } = useParams<{ id: string }>();
  const { evento, escala, cargos, loading, setEvento, setEscala, fetchEscala, fetchCargos, envio } = useEvento(id);
  const membros = useMembros(evento?.igreja_id);
  const permissoes = usePermissoes(evento?.igreja_id); // of this service's church, not the one chosen at the top
  const confirmar = useConfirmar();
  const { passarPara, voltarAtras, reiniciar, aEnviar, falhou } = useAoVivo({ eventoId: evento?.id, escala, setEscala, fetchEscala, envio });
  const projecao = useProjecao(id);

  const ver = useSearchParams().get('ver');
  const vista = ver && ver in TITULOS ? ver as Vista : null;
  const base = `/liturgia/evento/${id}`;
  // Without asking the site for anything, so it also opens if the internet fails during the service.
  const abrir = (v: Vista | null) => window.history.pushState(null, '', v ? `${base}?ver=${v}` : base);

  if (loading && !evento) return <Loader2 className="mx-auto my-20 size-8 animate-spin" aria-label="A carregar" />;
  if (!evento) {
    return (
      <Aviso titulo="Não foi possível abrir este culto">
        <p className="text-muted-foreground">Pode ter sido apagado. Se não foi, verifica a ligação à internet e tenta outra vez.</p>
        <Button asChild variant="outline" className={BOTAO}><Link href="/">Ir para o início</Link></Button>
      </Aviso>
    );
  }
  if (!permissoes.papel) {
    return <Aviso titulo="Não tens acesso à igreja deste culto"><Button asChild variant="outline" className={BOTAO}><Link href="/">Ir para o início</Link></Button></Aviso>;
  }

  const manda = permissoes.aoVivo;
  const hoje = isToday(parseDataEvento(evento.data));
  const nome = hoje ? 'Culto de hoje' : `Culto de ${formatarDataEvento(evento.data, "d 'de' MMMM")}`;
  const { estado, atual, seguinte, numero, total } = situacao(escala);
  const mensagem = evento.mensagem_projecao ?? null;
  const mensagemMudada = (texto: string | null) => setEvento({ ...evento, mensagem_projecao: texto });

  const irPara = async (item: EscalaItem) => {
    if (!await confirmar({ titulo: `Passar para “${item.titulo}”?`, descricao: 'A projeção muda logo.', confirmar: 'Passar para este' })) return;
    passarPara(item.id);
    if (vista) abrir(null);
  };
  const lista = <ListaMomentos escala={escala} cargos={cargos} onIr={manda ? irPara : undefined} />;

  const tirarMensagem = async () => {
    try {
      await mudarMensagem(evento.id, null);
      mensagemMudada(null);
    } catch (e) {
      console.error(e);
      avisoErro(mensagemErro(e));
    }
  };

  const trocado = async (texto: string, desfazer: Desfazer) => {
    const lerOutraVez = () => Promise.all([fetchEscala(), fetchCargos()]);
    avisoFeito(texto, async () => {
      try {
        await desfazer();
        avisoFeito('Desfeito. Está como antes.', undefined, true);
      } catch (e) {
        console.error(e);
        avisoErro(mensagemErro(e));
      }
      await lerOutraVez();
    }, true);
    abrir(null);
    await lerOutraVez();
  };

  if (vista && (manda || vista === 'lista')) {
    return (
      <Aberto key={vista} titulo={TITULOS[vista]} base={base} fechar={() => abrir(null)}>
        {vista === 'lista' && <>{manda && <p className="text-muted-foreground">Toca num momento para passar para ele.</p>}<div className="-mx-2 rounded-xl bg-secondary p-3 text-foreground">{lista}</div></>}
        {vista === 'trocar' && <TrocarPessoa eventoId={evento.id} escala={escala} cargos={cargos} membros={membros} editar={permissoes.editar} onTrocado={trocado} />}
        {vista === 'mensagem' && <MensagemTribuna eventoId={evento.id} ativa={mensagem} onMudada={texto => { mensagemMudada(texto); abrir(null); }} />}
        {vista === 'opcoes' && (
          <div className="space-y-6">
            <section className="space-y-3" aria-labelledby="projecao">
              <h2 id="projecao" className="text-2xl font-bold">Projeção</h2>
              <MiniaturaProjecao eventoId={evento.id} />
              <Button asChild variant="outline" className={CONTORNO}><a href={projecao.href} target="_blank" rel="noopener" onClick={projecao.abrir}>Abrir a projeção noutro ecrã</a></Button>
            </section>
            <section className="space-y-3" aria-labelledby="este-culto">
              <h2 id="este-culto" className="text-2xl font-bold">Este culto</h2>
              <Button asChild variant="outline" className={CONTORNO}><Link href={`${base}/culto`}>{permissoes.editar ? 'Mudar o programa' : 'Ver o programa'}</Link></Button>
              <Button asChild variant="outline" className={CONTORNO}><Link href={`${base}/culto/enviar`}>Enviar o programa</Link></Button>
              {estado === 'a-decorrer' && <Button variant="outline" className={CONTORNO} onClick={() => { passarPara(null); abrir(null); }}>Fazer uma pausa</Button>}
            </section>
            {estado !== 'por-comecar' && estado !== 'vazio' && (
              <div className="border-t pt-6">
                <Button variant="outline" className={cn(CONTORNO, 'border-destructive text-destructive hover:text-destructive')} onClick={async () => {
                  if (!await confirmar({
                    titulo: 'Reiniciar o culto?',
                    descricao: 'Volta tudo ao princípio, como se ainda não tivesse começado. O programa e as pessoas ficam como estão.',
                    confirmar: 'Reiniciar o culto',
                    destrutivo: true,
                  })) return;
                  reiniciar();
                  abrir(null);
                }}>Reiniciar o culto</Button>
              </div>
            )}
          </div>
        )}
      </Aberto>
    );
  }

  const principal = estado === 'por-comecar' ? 'Começar o culto' : estado === 'parado' ? 'Continuar o culto' : seguinte ? 'Passar ao seguinte' : 'Terminar o culto';
  const parado = { vazio: 'Este culto ainda não tem programa', 'por-comecar': 'O culto ainda não começou', parado: 'O culto está em pausa', terminado: 'O culto terminou', 'a-decorrer': '' }[estado];

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center justify-between gap-x-4 border-b px-5 lg:flex-row-reverse">
        <div className="flex flex-wrap items-center gap-x-4">
          {manda && (
            <a href={projecao.href} target="_blank" rel="noopener" onClick={projecao.abrir} className={cn(SO_TEXTO, 'hidden lg:inline-flex', projecao.ligada && 'text-sucesso')}>
              {projecao.ligada ? 'Projeção ligada' : 'Abrir a projeção'}
            </a>
          )}
          <Link href="/" className={cn(SO_TEXTO, '-ml-2 lg:ml-0')}>Sair</Link>
        </div>
        <h1 className="font-bold">{nome}</h1>
        <button type="button" onClick={() => abrir('lista')} className={cn(SO_TEXTO, '-mr-2 lg:hidden')}>Lista toda</button>
      </header>

      <div className="flex flex-1 flex-col lg:grid lg:grid-cols-[1fr_24rem]">
        <div className="flex min-w-0 flex-1 flex-col">
          <section aria-live="polite" className="bg-primary px-5 py-6 text-primary-foreground lg:px-8 lg:py-10">
            {atual ? (
              <div className="space-y-1">
                <p className="font-bold">Agora</p>
                <h2 className="text-[2.5rem] leading-tight font-bold wrap-anywhere lg:text-6xl">{atual.titulo}</h2>
                <p className="text-2xl wrap-anywhere lg:text-3xl"><Quem item={atual} cargos={cargos} /></p>
                {atual.observacoes && <p className="pt-1 whitespace-pre-line">{atual.observacoes}</p>}
              </div>
            ) : (
              <div className="space-y-1">
                <h2 className="text-[2rem] leading-tight font-bold lg:text-5xl">{parado}</h2>
                {estado === 'por-comecar' && <p className="text-xl">{evento.titulo}{evento.hora && `, às ${evento.hora.slice(0, 5)}`}</p>}
                {estado === 'por-comecar' && !hoje && <p className="text-xl">Atenção: este culto não é hoje, é {formatarDataEvento(evento.data)}.</p>}
              </div>
            )}
            {atual && <p className="pt-4">Momento {numero} de {total}</p>}
          </section>
          {atual && <div className="bg-primary px-5 pb-5 text-primary-foreground empty:hidden lg:px-8"><TempoDoMomento item={atual} /></div>}

          <div className="space-y-4 px-5 py-5 lg:px-8">
            {mensagem && (
              <div className="flex flex-wrap items-center justify-between gap-x-4 rounded-xl bg-falta px-4 py-2 text-falta-foreground">
                <p className="min-w-0 wrap-anywhere">No ecrã da tribuna: <b>{mensagem}</b></p>
                {manda && <button type="button" onClick={tirarMensagem} className={cn(SO_TEXTO, '-ml-2 text-falta-foreground underline')}>Tirar do ecrã</button>}
              </div>
            )}
            {seguinte ? (
              <section aria-label="A seguir">
                <p className="text-muted-foreground">{estado === 'por-comecar' ? 'Começa com' : 'A seguir'}</p>
                <h2 className="text-[1.625rem] leading-tight font-bold wrap-anywhere">{seguinte.titulo}</h2>
                <p className="text-xl wrap-anywhere">{detalhe(seguinte, cargos)}</p>
                {seguinte.observacoes && <p className="pt-1 whitespace-pre-line wrap-anywhere text-muted-foreground">{seguinte.observacoes}</p>}
              </section>
            ) : estado === 'a-decorrer' && <p className="text-xl">Este é o último momento.</p>}
            {(estado === 'a-decorrer' || estado === 'por-comecar') && <FimDoCulto escala={escala} evento={evento} />}
            {estado === 'vazio' && permissoes.editar && <Button asChild variant="outline" className={CONTORNO}><Link href={`${base}/culto`}>Fazer o programa</Link></Button>}
          </div>

          {manda && (
            <div className="mt-auto space-y-3 border-t bg-background px-5 pt-4 pb-3 lg:px-8 lg:pb-8 [@media(min-height:36rem)]:sticky [@media(min-height:36rem)]:bottom-0">
              {falhou && <p role="alert" className="rounded-xl border-2 border-destructive px-4 py-2 font-bold text-destructive">Não foi possível mudar. Verifica a ligação à internet e tenta outra vez.</p>}
              <div className="flex flex-col gap-3 lg:flex-row-reverse">
                {estado === 'terminado' ? <Button asChild className={cn(ENORME, 'lg:flex-2')}><Link href="/">Ir para o início</Link></Button>
                  : estado !== 'vazio' && (
                    <Button className={cn(ENORME, 'lg:flex-2')} onClick={() => passarPara(seguinte?.id ?? null)}>{principal}</Button>
                  )}
                {voltarAtras && <Button variant="outline" className={cn(CONTORNO, 'lg:flex-1')} onClick={voltarAtras}>Enganei-me, voltar atrás</Button>}
              </div>
              <p role="status" className="sr-only">{aEnviar ? 'A mudar' : ''}</p>
            </div>
          )}
          {manda && (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-3 px-5 pb-5 lg:hidden">
              <Button variant="secondary" className={DISCRETO} onClick={() => abrir('trocar')}>Trocar pessoa</Button>
              <Button variant="secondary" className={DISCRETO} onClick={() => abrir('mensagem')}>Mensagem à tribuna</Button>
              <button type="button" className={cn(SO_TEXTO, 'col-span-full')} onClick={() => abrir('opcoes')}>Mais opções</button>
            </div>
          )}
        </div>

        <aside aria-label="Todos os momentos" className="hidden bg-secondary p-5 text-foreground lg:flex lg:flex-col lg:gap-5">
          <div className="space-y-3">
            <h2 className="text-xl font-bold">Todos os momentos</h2>
            {lista}
          </div>
          {manda && (
            <div className="sticky bottom-0 mt-auto space-y-3 bg-secondary py-3">
              <Button variant="secondary" className={DISCRETO} onClick={() => abrir('trocar')}>Trocar pessoa</Button>
              <Button variant="secondary" className={DISCRETO} onClick={() => abrir('mensagem')}>Mensagem à tribuna</Button>
              <button type="button" className={cn(SO_TEXTO, 'w-full')} onClick={() => abrir('opcoes')}>Mais opções</button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function EventoPage() {
  return <Suspense><DuranteOCulto /></Suspense>;
}
