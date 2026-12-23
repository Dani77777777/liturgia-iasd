'use client';

import { ReactNode, Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { isToday } from 'date-fns';
import { ACarregar } from '@/components/a-carregar';
import { usePermissoes } from '@/components/auth-provider';
import { useChurch } from '@/components/church-provider';
import { avisoErro, BOTAO } from '@/components/escala/estilo';
import { CalendarioMensal } from '@/components/liturgia/calendario-mensal';
import { Falta, PAGINA, PRINCIPAL, SO_TEXTO, Voltar } from '@/components/simples/pecas';
import { Button } from '@/components/ui/button';
import { carregarCultos, CultoCompleto, funcoesDaIgreja } from '@/lib/consultas';
import { dataParaBD, formatarDataEvento, parseDataEvento } from '@/lib/datas';
import { faltasDoCulto } from '@/lib/linhas';
import { lembrado, lembrar } from '@/lib/memoria';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { Evento, Funcao } from '@/types/database';

/** 'hoje' is what the desktop app opens. Any other old value shows the next ones. */
type Vista = 'proximos' | 'hoje' | 'anteriores' | 'calendario';
const lerVista = (v: string | null): Vista => (v === 'hoje' || v === 'anteriores' || v === 'calendario' ? v : 'proximos');

const POR_PAGINA = 20;
const CAIXA = 'rounded-2xl border-2 bg-card outline-none hover:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/60';

/** Services one after another, with the month above the first of each. */
function porMes<T>(lista: T[], evento: (x: T) => Evento) {
  const grupos: { mes: string; lista: T[] }[] = [];
  for (const x of lista) {
    const mes = formatarDataEvento(evento(x).data, "MMMM 'de' yyyy");
    if (grupos[grupos.length - 1]?.mes === mes) grupos[grupos.length - 1].lista.push(x);
    else grupos.push({ mes, lista: [x] });
  }
  return grupos;
}

function Linha({ evento, href, children }: { evento: Evento; href: string; children?: ReactNode }) {
  return (
    <Link href={href} className={cn(CAIXA, 'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3')}>
      <span className="min-w-0 flex-1 basis-48 wrap-anywhere">
        <b className="block text-xl first-letter:uppercase">{isToday(parseDataEvento(evento.data)) ? `Hoje, ${formatarDataEvento(evento.data, "d 'de' MMMM")}` : formatarDataEvento(evento.data)}</b>
        <span className="block text-muted-foreground">{evento.titulo || 'Culto'}{evento.hora && `, às ${evento.hora.slice(0, 5)}`}</span>
      </span>
      {children}
    </Link>
  );
}

/** Loads page after page; starts over when `ler` changes. The first page is kept under `chave`. */
function usePaginas<T>(chave: string, ler: (saltar: number) => Promise<T[]>) {
  type Lido = { lista: T[]; mais: boolean; erro?: boolean };
  const [resultado, setResultado] = useState<Lido & { ler: typeof ler } | null>(null);
  const [aLer, setALer] = useState(false);

  const carregar = useCallback(async (antes: T[]) => {
    setALer(true);
    try {
      const nova = await ler(antes.length);
      if (!antes.length) lembrar(`cultos|${chave}`, { lista: nova, mais: nova.length === POR_PAGINA });
      setResultado({ ler, lista: [...antes, ...nova], mais: nova.length === POR_PAGINA });
    } catch (e) {
      console.error('Erro ao carregar os cultos:', e);
      if (antes.length) avisoErro('Não foi possível ver mais. Verifica a ligação à internet e tenta outra vez.');
      else setResultado({ ler, ...(lembrado<Lido>(`cultos|${chave}`) ?? { lista: [], mais: false, erro: true }) });
    }
    setALer(false);
  }, [chave, ler]);

  useEffect(() => {
    const t = setTimeout(() => carregar([]), 0);
    return () => clearTimeout(t);
  }, [carregar]);

  const atual = resultado?.ler === ler ? resultado : lembrado<Lido>(`cultos|${chave}`);
  return { lista: atual?.lista ?? null, erro: !!atual?.erro, mais: !!atual?.mais, aLer, verMais: () => carregar(atual?.lista ?? []), tentar: () => carregar([]) };
}

function Estado({ p, vazio, children }: { p: ReturnType<typeof usePaginas>; vazio: string; children: ReactNode }) {
  if (!p.lista) return <ACarregar />;
  if (p.erro) {
    return (
      <div className="space-y-3">
        <p>Não foi possível ver os cultos. Verifica a ligação à internet e tenta outra vez.</p>
        <Button variant="outline" className={BOTAO} disabled={p.aLer} onClick={p.tentar}>Tentar outra vez</Button>
      </div>
    );
  }
  if (!p.lista.length) return <p className="rounded-xl bg-secondary px-4 py-5 text-xl text-foreground">{vazio}</p>;
  return (
    <>
      {children}
      {p.mais && <Button variant="outline" className={cn(BOTAO, 'w-full')} disabled={p.aLer} onClick={p.verMais}>{p.aLer ? 'A carregar…' : 'Ver mais cultos'}</Button>}
    </>
  );
}

/** From today on, each with what is still missing. */
function Proximos({ igrejaId, soHoje }: { igrejaId: number; soHoje: boolean }) {
  const permissoes = usePermissoes(igrejaId);
  const ler = useCallback(async (saltar: number) => {
    const hoje = dataParaBD(new Date());
    const [cultos, funcoes] = await Promise.all([carregarCultos(igrejaId, hoje, soHoje ? hoje : undefined, POR_PAGINA, saltar), funcoesDaIgreja(igrejaId)]);
    return cultos.map(c => ({ ...c, funcoes }));
  }, [igrejaId, soHoje]);
  const p = usePaginas<CultoCompleto & { funcoes: Funcao[] }>(`${soHoje ? 'hoje' : 'proximos'}|${igrejaId}`, ler);

  const linha = (c: CultoCompleto & { funcoes: Funcao[] }) => {
    const faltam = faltasDoCulto(c, p.lista ?? [], c.funcoes, permissoes).length;
    const hoje = isToday(parseDataEvento(c.evento.data));
    return (
      <li key={c.evento.id} className="space-y-2">
        <Linha evento={c.evento} href={soHoje ? `/liturgia/evento/${c.evento.id}` : `/liturgia/evento/${c.evento.id}/culto`}>
          {permissoes.abrirEditar && (faltam ? <Falta>{faltam === 1 ? 'Falta 1' : `Faltam ${faltam}`}</Falta> : <b className="text-sucesso">Está completo</b>)}
        </Linha>
        {hoje && permissoes.aoVivo && (
          <Button asChild className="h-auto min-h-16 w-full max-w-full shrink rounded-xl bg-sucesso px-5 py-3 text-xl font-bold whitespace-normal text-white hover:bg-sucesso/90">
            <Link href={`/liturgia/evento/${c.evento.id}`}>Começar o culto</Link>
          </Button>
        )}
      </li>
    );
  };

  return (
    <Estado p={p} vazio={soHoje ? 'Hoje não há nenhum culto.' : 'Não há nenhum culto marcado.'}>
      {soHoje ? <ul className="space-y-3">{p.lista?.map(linha)}</ul>
        : porMes(p.lista ?? [], c => c.evento).map(g => (
          <section key={g.mes} aria-label={g.mes} className="space-y-3">
            <h2 className="text-xl font-bold text-muted-foreground first-letter:uppercase">{g.mes}</h2>
            <ul className="space-y-3">{g.lista.map(linha)}</ul>
          </section>
        ))}
    </Estado>
  );
}

function Anteriores({ igrejaId }: { igrejaId: number }) {
  const ler = useCallback(async (saltar: number): Promise<Evento[]> => {
    const { data, error } = await supabase.from('dbEventos').select('*').eq('igreja_id', igrejaId)
      .lt('data', dataParaBD(new Date())).order('data', { ascending: false }).order('id').range(saltar, saltar + POR_PAGINA - 1);
    if (error) throw error;
    return data;
  }, [igrejaId]);
  const p = usePaginas(`anteriores|${igrejaId}`, ler);
  return (
    <Estado p={p} vazio="Ainda não há cultos anteriores.">
      {porMes(p.lista ?? [], e => e).map(g => (
        <section key={g.mes} aria-label={g.mes} className="space-y-3">
          <h2 className="text-xl font-bold text-muted-foreground first-letter:uppercase">{g.mes}</h2>
          <ul className="space-y-3">{g.lista.map(e => <li key={e.id}><Linha evento={e} href={`/liturgia/evento/${e.id}/culto`} /></li>)}</ul>
        </section>
      ))}
    </Estado>
  );
}

function Cultos() {
  const { selectedChurchId } = useChurch();
  const permissoes = usePermissoes(selectedChurchId);
  const vista = lerVista(useSearchParams().get('view'));
  if (!selectedChurchId) return <ACarregar />;

  const titulo = { proximos: 'Cultos', hoje: 'Cultos de hoje', anteriores: 'Cultos anteriores', calendario: 'Calendário' }[vista];
  return (
    <div className={cn(PAGINA, 'space-y-6 pb-10', vista === 'calendario' && 'max-w-5xl')}>
      <div>
        {vista !== 'proximos' && <Voltar href="/liturgia/agenda">{vista === 'hoje' ? 'Ver os próximos cultos' : 'Voltar aos cultos'}</Voltar>}
        <h1 className="text-3xl font-bold">{titulo}</h1>
      </div>
      {vista === 'proximos' && permissoes.editar && <Button asChild className={PRINCIPAL}><Link href="/liturgia/agenda/novo">Criar um culto</Link></Button>}
      {vista === 'calendario' ? <CalendarioMensal key={selectedChurchId} igrejaId={selectedChurchId} />
        : vista === 'anteriores' ? <Anteriores key={selectedChurchId} igrejaId={selectedChurchId} />
          : <Proximos key={`${selectedChurchId}-${vista}`} igrejaId={selectedChurchId} soHoje={vista === 'hoje'} />}
      {vista === 'proximos' && (
        <nav aria-label="Outros cultos" className="-ml-2 flex flex-wrap gap-x-6 border-t pt-3">
          <Link href="/liturgia/agenda?view=anteriores" className={SO_TEXTO}>Cultos anteriores</Link>
          <Link href="/liturgia/agenda?view=calendario" className={SO_TEXTO}>Calendário do mês</Link>
        </nav>
      )}
    </div>
  );
}

export default function AgendaPage() {
  return <Suspense><Cultos /></Suspense>;
}
