'use client';

import { FormEvent, Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { usePermissoes } from '@/components/auth-provider';
import { useChurch } from '@/components/church-provider';
import { OPCAO, OPCAO_LIGADA } from '@/components/culto/pergunta-hino';
import { avisoErro, avisoFeito, BOTAO, CAMPO, mensagemErro } from '@/components/escala/estilo';
import { Aviso } from '@/components/protecao';
import { PAGINA, PRINCIPAL, SO_TEXTO, Voltar } from '@/components/simples/pecas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { criarCultos } from '@/lib/cultos';
import { dataParaBD, formatarDataEvento } from '@/lib/datas';
import { horaHabitual, modeloMaisUsado, proximosSabados } from '@/lib/novo-culto';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { Evento, LiturgiaModelo } from '@/types/database';

const PASSOS = 3;
const ENDERECO = '/liturgia/agenda/novo';

interface Dados {
  igrejaId: number;
  modelos: LiturgiaModelo[];
  /** From new to old: this year's past services and the ones already made. */
  eventos: Evento[];
}

async function carregar(igrejaId: number): Promise<Dados> {
  const [modelos, eventos] = await Promise.all([
    supabase.from('dbLiturgiaModelos').select('*, cargos:dbModeloCargos(*)').eq('igreja_id', igrejaId).order('nome'),
    supabase.from('dbEventos').select('*').eq('igreja_id', igrejaId).order('data', { ascending: false }).limit(80),
  ]);
  if (modelos.error || eventos.error) throw modelos.error ?? eventos.error;
  return { igrejaId, modelos: modelos.data, eventos: eventos.data };
}

/** What day, what kind, confirm. The usual answers come already chosen. */
function Passos({ dados }: { dados: Dados }) {
  const { igrejaId, modelos, eventos } = dados;
  const router = useRouter();
  const [sabados] = useState(() => proximosSabados(new Date(), 4));
  const doDia = (dia: string) => eventos.filter(e => e.data.slice(0, 10) === dia);

  const maisUsado = modeloMaisUsado(modelos, eventos);
  const [dia, setDia] = useState(() => sabados.find(s => !doDia(s).length) ?? sabados[0]);
  const [outroDia, setOutroDia] = useState(false);
  const [modeloId, setModeloId] = useState(maisUsado?.id ?? null);
  const [horaEscrita, setHora] = useState<string | null>(null);
  const [nomeEscrito, setNome] = useState<string | null>(null);
  const [aCriar, setACriar] = useState(false);

  const modelo = modelos.find(m => m.id === modeloId) ?? null;
  const hora = horaEscrita ?? (modelo ? horaHabitual(modelo.id, eventos) : '');
  const nome = nomeEscrito ?? modelo?.nome ?? '';

  // Steps in the address, so "back" on the phone goes to the step before.
  const pedido = Number(useSearchParams().get('passo')) || 1;
  const passo = Math.min(Math.max(pedido, 1), modelo ? PASSOS : 2);
  const irPara = (n: number) => window.history.pushState(null, '', n === 1 ? ENDERECO : `${ENDERECO}?passo=${n}`);
  const pergunta = useRef<HTMLHeadingElement>(null);
  const primeira = useRef(true);
  useEffect(() => {
    if (!primeira.current) { pergunta.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); }
    primeira.current = false;
  }, [passo]);

  const avancar = async (e: FormEvent) => {
    e.preventDefault();
    if (!dia) return avisoErro('Falta escolher o dia.');
    if (passo === 1) return irPara(2);
    if (!modelo) return avisoErro('Falta escolher o tipo de culto.');
    if (passo === 2) return irPara(3);
    setACriar(true);
    try {
      const { eventos: novos, semEquipa } = await criarCultos({ igrejaId, modelo, datas: [dia], hora, titulo: nome });
      if (semEquipa) avisoErro('O culto foi criado, mas sem os lugares de quem ajuda. Podes escolher as pessoas na mesma.');
      else avisoFeito('O culto foi criado. Já podes preencher o que falta.');
      router.replace(`/liturgia/evento/${novos[0].id}/culto?ver=falta`);
    } catch (erro) {
      console.error(erro);
      avisoErro(mensagemErro(erro));
      setACriar(false);
    }
  };

  const titulo = ['Que dia é o culto?', 'Que tipo de culto é?', 'Está certo?'][passo - 1];
  const repetidos = dia ? doDia(dia) : [];
  const jaTem = (lista: Evento[]) => `Já tem: ${lista.map(e => e.titulo || 'Culto').join(', ')}`;

  return (
    <form onSubmit={avancar} className={`${PAGINA} space-y-5 pb-10`}>
      <div className="space-y-1">
        {passo === 1 ? <Voltar href="/liturgia/agenda">Voltar aos cultos</Voltar>
          : <Voltar href={ENDERECO} onClick={e => { e.preventDefault(); irPara(passo - 1); }}>Voltar à pergunta anterior</Voltar>}
        <p className="text-muted-foreground">Criar um culto, passo {passo} de {PASSOS}</p>
        <h1 ref={pergunta} tabIndex={-1} className="text-3xl font-bold outline-none">{titulo}</h1>
      </div>

      {passo === 1 && (
        <div className="space-y-2.5">
          {sabados.map(s => {
            const ligado = !outroDia && dia === s;
            const ja = doDia(s);
            return (
              <button key={s} type="button" aria-pressed={ligado} onClick={() => { setOutroDia(false); setDia(s); }} className={cn(OPCAO, ligado && OPCAO_LIGADA)}>
                <span className="min-w-0 flex-1 basis-40">
                  <span className="block first-letter:uppercase">{formatarDataEvento(s)}</span>
                  {ja.length > 0 && <span className="block text-base text-muted-foreground">{jaTem(ja)}</span>}
                </span>
                {ligado && <b className="text-lg text-primary">Escolhido</b>}
              </button>
            );
          })}
          <button type="button" aria-pressed={outroDia} onClick={() => setOutroDia(true)} className={cn(OPCAO, outroDia && OPCAO_LIGADA)}>Outro dia</button>
          {outroDia && (
            <div className="space-y-2 pt-2">
              <label htmlFor="dia" className="block font-bold">Que dia?</label>
              <Input id="dia" type="date" autoFocus min={dataParaBD(new Date())} value={dia} onChange={e => setDia(e.target.value)} className={CAMPO} />
            </div>
          )}
        </div>
      )}

      {passo === 2 && (modelos.length ? (
        <div className="space-y-2.5">
          {modelos.map(m => {
            const ligado = m.id === modeloId;
            return (
              <button key={m.id} type="button" aria-pressed={ligado} onClick={() => setModeloId(m.id)} className={cn(OPCAO, ligado && OPCAO_LIGADA)}>
                <span className="min-w-0 flex-1 basis-40 wrap-anywhere">
                  {m.nome}
                  {modelos.length > 1 && m.id === maisUsado?.id && eventos.length > 0 && <span className="block text-base text-muted-foreground">O que usam mais vezes</span>}
                </span>
                {ligado && <b className="text-lg text-primary">Escolhido</b>}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          <p>Ainda não há nenhum modelo. Um modelo é o programa que o culto já traz feito: hinos, oração, mensagem…</p>
          <Button asChild variant="outline" className={BOTAO}><Link href="/liturgia/modelos/criar">Fazer o primeiro modelo</Link></Button>
        </div>
      ))}

      {passo === 3 && modelo && (
        <div className="space-y-5">
          <div className="rounded-xl bg-secondary px-4 py-3 text-foreground">
            <p className="text-2xl font-bold first-letter:uppercase">{formatarDataEvento(dia)}</p>
            <p className="text-xl wrap-anywhere">{modelo.nome}</p>
          </div>
          {repetidos.length > 0 && (
            <p className="rounded-xl bg-falta px-4 py-3 text-falta-foreground"><b>Este dia já tem culto</b> ({repetidos.map(e => e.titulo || 'Culto').join(', ')}). Se continuares, fica com mais um.</p>
          )}
          <div className="space-y-2">
            <label htmlFor="hora" className="block font-bold">A que horas começa?</label>
            <Input id="hora" type="time" value={hora} onChange={e => setHora(e.target.value)} className={CAMPO} />
          </div>
          <div className="space-y-2">
            <label htmlFor="nome" className="block font-bold">Como se chama?</label>
            <Input id="nome" value={nome} autoComplete="off" onChange={e => setNome(e.target.value)} className={CAMPO} />
          </div>
        </div>
      )}

      {!(passo === 2 && !modelos.length) && (
        <Button type="submit" className={PRINCIPAL} disabled={aCriar}>{passo < PASSOS ? 'Continuar' : aCriar ? 'A criar…' : 'Criar o culto'}</Button>
      )}
      {passo === 1 && <Link href="/liturgia/escala" className={cn(SO_TEXTO, '-ml-2 text-left')}>Criar os sábados do trimestre todos de uma vez, na Escala</Link>}
    </form>
  );
}

function NovoCulto() {
  const { selectedChurchId } = useChurch();
  const permissoes = usePermissoes(selectedChurchId);
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    if (!selectedChurchId) return;
    let ativo = true;
    carregar(selectedChurchId)
      .then(d => { if (ativo) { setDados(d); setErro(false); } })
      .catch(e => { console.error(e); if (ativo) setErro(true); });
    return () => { ativo = false; };
  }, [selectedChurchId, tentativa]);

  if (selectedChurchId && !permissoes.editar) {
    return (
      <Aviso titulo="Não tens permissão para criar cultos">
        <p className="text-muted-foreground">Se precisares, pede ao administrador.</p>
        <Button asChild variant="outline" className={BOTAO}><Link href="/">Ir para o início</Link></Button>
      </Aviso>
    );
  }
  if (erro) {
    return (
      <Aviso titulo="Não foi possível abrir esta página">
        <p className="text-muted-foreground">Verifica a ligação à internet e tenta outra vez.</p>
        <Button className={BOTAO} onClick={() => { setErro(false); setTentativa(t => t + 1); }}>Tentar outra vez</Button>
      </Aviso>
    );
  }
  if (dados?.igrejaId !== selectedChurchId || !dados) return <Loader2 className="mx-auto my-20 size-8 animate-spin" aria-label="A carregar" />;
  return <Passos key={dados.igrejaId} dados={dados} />;
}

export default function NovoCultoPage() {
  return <Suspense><NovoCulto /></Suspense>;
}
