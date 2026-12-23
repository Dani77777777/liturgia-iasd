'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { isToday } from 'date-fns';
import { CalendarDays, Play, Upload } from 'lucide-react';
import { ACarregar } from '@/components/a-carregar';
import { useAuth, usePermissoes } from '@/components/auth-provider';
import { useChurch } from '@/components/church-provider';
import { BOTAO } from '@/components/escala/estilo';
import { Atalho, PRINCIPAL } from '@/components/simples/pecas';
import { Button } from '@/components/ui/button';
import { carregarCultos, CultoCompleto, funcoesDaIgreja } from '@/lib/consultas';
import { dataParaBD, formatarDataEvento, parseDataEvento } from '@/lib/datas';
import { diaDoCulto } from '@/lib/escala-geral';
import { faltasDoCulto, resumoDasFaltas } from '@/lib/linhas';
import { lembrado, lembrar } from '@/lib/memoria';
import { cn } from '@/lib/utils';
import { Funcao } from '@/types/database';

interface Proximo {
  igrejaId: number;
  culto: CultoCompleto | null;
  /** Of that day, to tell which one is the main service. */
  doDia: CultoCompleto[];
  funcoes: Funcao[];
  erro?: boolean;
}

function saudacao(hora = new Date().getHours()) {
  return hora < 5 || hora >= 20 ? 'Boa noite' : hora < 12 ? 'Bom dia' : 'Boa tarde';
}

/** The next service. A few are read because the same day can have more than one. */
async function carregarProximo(igrejaId: number): Promise<Proximo> {
  const [cultos, funcoes] = await Promise.all([
    carregarCultos(igrejaId, dataParaBD(new Date()), undefined, 4),
    funcoesDaIgreja(igrejaId),
  ]);
  const dia = cultos[0] && diaDoCulto(cultos[0]);
  const doDia = cultos.filter(c => diaDoCulto(c) === dia)
    .sort((a, b) => (a.evento.hora ?? '99').localeCompare(b.evento.hora ?? '99') || a.evento.id - b.evento.id);
  return { igrejaId, culto: doDia[0] ?? null, doDia, funcoes };
}

export default function InicioPage() {
  const { acessos } = useAuth();
  const { selectedChurchId } = useChurch();
  const permissoes = usePermissoes(selectedChurchId);
  const [carregado, setCarregado] = useState<Proximo | null>(null);

  const carregar = useCallback(async () => {
    if (!selectedChurchId) return;
    let novo: Proximo;
    try {
      novo = await carregarProximo(selectedChurchId);
      lembrar(`inicio|${selectedChurchId}`, novo);
    } catch (e) {
      console.error('Erro ao carregar o próximo culto:', e);
      novo = { igrejaId: selectedChurchId, culto: null, doDia: [], funcoes: [], erro: true };
    }
    // Losing the connection for a moment keeps what is on the screen.
    setCarregado(atual => (novo.erro && atual?.igrejaId === novo.igrejaId && !atual.erro ? atual : novo.erro ? lembrado<Proximo>(`inicio|${novo.igrejaId}`) ?? novo : novo));
  }, [selectedChurchId]);

  useEffect(() => {
    const timer = setTimeout(carregar, 0);
    const aoVoltar = () => { if (document.visibilityState === 'visible') carregar(); };
    document.addEventListener('visibilitychange', aoVoltar);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', aoVoltar);
    };
  }, [carregar]);

  const proximo = carregado?.igrejaId === selectedChurchId ? carregado : lembrado<Proximo>(`inicio|${selectedChurchId}`);
  const evento = proximo?.culto?.evento;
  const nome = (acessos.find(a => a.igreja_id === selectedChurchId)?.nome ?? '').trim().split(/\s+/)[0];

  const faltam = proximo?.culto ? faltasDoCulto(proximo.culto, proximo.doDia, proximo.funcoes, permissoes) : [];
  const hoje = !!evento && isToday(parseDataEvento(evento.data));
  // The main button when there is nothing to fill in: on the day, or for whoever only runs the service.
  const comecar = !faltam.length && permissoes.aoVivo && (hoje || !permissoes.abrirEditar);

  const faixa = () => {
    if (!proximo) return <div className="min-h-60"><ACarregar /></div>;
    if (proximo.erro) {
      return (
        <div className="space-y-4">
          <p className="text-xl">Não foi possível ver o próximo culto. Verifica a ligação à internet e tenta outra vez.</p>
          <Button variant="outline" className={cn(PRINCIPAL, 'text-primary sm:w-auto')} onClick={() => { setCarregado(null); carregar(); }}>Tentar outra vez</Button>
        </div>
      );
    }
    if (!evento || !proximo.culto) {
      return (
        <div className="space-y-4">
          <h2 className="text-3xl font-bold">Ainda não há nenhum culto marcado</h2>
          {permissoes.editar && (
            <Button asChild variant="outline" className={cn(PRINCIPAL, 'text-primary sm:w-auto')}><Link href="/liturgia/agenda/novo">Criar um culto</Link></Button>
          )}
        </div>
      );
    }

    const culto = `/liturgia/evento/${evento.id}/culto`;
    const [destino, texto] = faltam.length ? [`${culto}?ver=falta`, 'Preencher o que falta']
      : comecar ? [`/liturgia/evento/${evento.id}`, 'Começar o culto']
        : [culto, 'Ver o culto'];

    return (
      <div className="grid grid-cols-1 items-center gap-x-10 gap-y-5 md:grid-cols-[1fr_20rem]">
        <div className="space-y-1">
          <p>{hoje ? 'O culto é hoje' : 'Próximo culto'}</p>
          <h2 className="text-[2.125rem] leading-tight font-bold first-letter:uppercase md:text-5xl">{formatarDataEvento(evento.data)}</h2>
          <p className="text-xl">{evento.titulo}{evento.hora && `, às ${evento.hora.slice(0, 5)}`}</p>
        </div>
        <div className="space-y-2">
          {faltam.length > 0 ? (
            <p className="rounded-xl bg-falta px-4 py-3 text-falta-foreground">
              <b className="block text-xl">{faltam.length === 1 ? 'Falta 1 coisa' : `Faltam ${faltam.length} coisas`} por preencher</b>
              {resumoDasFaltas(faltam)}
            </p>
          ) : permissoes.abrirEditar && <p className="rounded-xl border-2 border-white/60 px-4 py-3 text-xl font-bold">{permissoes.editar ? 'Está tudo preenchido' : 'A tua parte está preenchida'}</p>}
          <Button asChild variant="outline" className={cn(PRINCIPAL, 'border-0 text-primary focus-visible:ring-white')}><Link href={destino}>{texto}</Link></Button>
          {destino !== culto && (
            <Link href={culto} className="flex min-h-14 items-center justify-center rounded-md font-bold underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-white">
              Ver o culto todo
            </Link>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="pb-8">
      <div className="mx-auto max-w-6xl px-5 py-5">
        <h1 className="text-3xl font-bold wrap-anywhere">{saudacao()}{nome && `, ${nome}`}</h1>
      </div>
      <section aria-label="Próximo culto" className="bg-primary text-primary-foreground">
        <div className="mx-auto max-w-6xl px-5 py-6 md:py-9">{faixa()}</div>
      </section>

      {evento && (
        <section aria-labelledby="fazer" className="mx-auto max-w-6xl space-y-4 px-5 py-7">
          <h2 id="fazer" className="text-2xl font-bold">O que queres fazer?</h2>
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
            {permissoes.aoVivo && !comecar && <Atalho coluna href={`/liturgia/evento/${evento.id}`} icone={Play} titulo="Começar o culto" texto="Para quem está no som" />}
            {permissoes.escala && <Atalho coluna href="/liturgia/escala" icone={CalendarDays} titulo="Fazer a escala" texto="Quem faz o quê no trimestre" />}
            <Atalho coluna href={`/liturgia/evento/${evento.id}/culto/enviar`} icone={Upload} titulo="Enviar o programa" texto="Por WhatsApp ou em papel" />
          </div>
        </section>
      )}
      {proximo && !evento && permissoes.escala && (
        <div className="mx-auto max-w-6xl px-5 py-7"><Button asChild variant="outline" className={BOTAO}><Link href="/liturgia/escala">Fazer a escala do trimestre</Link></Button></div>
      )}
    </div>
  );
}
