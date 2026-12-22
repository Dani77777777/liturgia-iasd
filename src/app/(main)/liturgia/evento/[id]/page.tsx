'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import QRCode from "react-qr-code";
import { toast } from 'sonner';
import { PlayCircle, StopCircle, ExternalLink, RefreshCw, Loader2, Music, User, FileText, Edit3, ArrowLeft, Share2, Copy, Check, ChevronUp, ChevronDown, Clock, Link2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { EscalaItem, EventoCargo, Participante } from '@/types/database';
import { cn } from '@/lib/utils';
import { formatarDataEvento } from '@/lib/datas';
import { formatarTempoItem, indiceAnterior, indiceAtual, indiceSeguinte, juntosPorFuncao, nomeOriginal } from '@/lib/escala';
import { guardarParticipantes, participantesDoItem, resolverParticipantes } from '@/lib/participantes';
import { definirItemAtual } from '@/lib/acoes';
import { useEvento } from '@/hooks/use-evento';
import { useMembros } from '@/hooks/use-membros';
import { useConfirmar } from '@/components/confirm-provider';
import { usePermissoes } from '@/components/auth-provider';
import { Aviso } from '@/components/protecao';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { AtribuirPessoaDialog, ValoresAtribuicao } from '@/components/liturgia/atribuir-pessoa-dialog';
import { PrevisaoCultoBadge } from '@/components/liturgia/previsao-culto';
import { MensagemProjecaoDialog } from '@/components/liturgia/mensagem-projecao-dialog';
import { PreVisualizacaoProjecao } from '@/components/liturgia/pre-visualizacao-projecao';

type Atribuicao =
  | { alvo: 'item'; item: EscalaItem; indice: number; modo: 'atribuir' | 'substituir' }
  | { alvo: 'cargo'; cargo: EventoCargo; modo: 'atribuir' | 'substituir' };

export default function EventoViewPage() {
  const params = useParams();
  const id = params?.id as string | undefined;
  const confirmar = useConfirmar();

  const { evento, escala, cargos, loading, setEvento, setEscala, fetchEscala, fetchCargos, envio } = useEvento(id);
  const membros = useMembros(evento?.igreja_id);
  const permissoes = usePermissoes(evento?.igreja_id); // of this service's church, not the one chosen at the top

  const [isShareOpen, setIsShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [aMudar, setAMudar] = useState(false);
  const [atribuicao, setAtribuicao] = useState<Atribuicao | null>(null);

  const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/share/${id}` : '';

  // Scroll to the active item only when it changes (not on every sync).
  const atualId = escala.find(i => i.status === 'atual')?.id;
  const ultimoAtual = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!atualId || atualId === ultimoAtual.current) return;
    ultimoAtual.current = atualId;
    const t = setTimeout(() => {
      document.getElementById(`card-${atualId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 300);
    return () => clearTimeout(t);
  }, [atualId]);

  // --- Timeline control ---

  // Presses are sent one after another, in order; none is ignored while an earlier one is saving.
  const filaEnvio = useRef<Promise<void>>(Promise.resolve());

  const handleSetCurrent = (itemId: number | null) => {
    if (!evento) return;
    const eventoId = evento.id;
    const now = new Date().toISOString();

    // Show it instantly; the next press is worked out from this new state
    setEscala(prev => prev.map(item => ({
      ...item,
      status: item.id === itemId ? 'atual' : (item.status === 'atual' ? 'concluido' : item.status),
      hora_inicio: item.id === itemId ? now : item.hora_inicio,
    })));
    envio.iniciar();
    setAMudar(true);

    filaEnvio.current = filaEnvio.current.then(async () => {
      try {
        await definirItemAtual(eventoId, itemId);
      } catch (e) {
        console.error(e);
        toast.error('Não foi possível mudar de item. Verifique a ligação à internet.');
      }
      // Once everything is sent, confirm against the database (also undoes a failed change)
      if (envio.terminar()) {
        await fetchEscala();
        setAMudar(false);
      }
    });
  };

  const handleReset = async () => {
    const ok = await confirmar({
      titulo: 'Reiniciar o culto?',
      descricao: 'Todos os itens voltam ao estado inicial e as horas de início registadas são apagadas.',
      confirmar: 'Reiniciar',
      destrutivo: true,
    });
    if (!ok) return;

    const { error } = await supabase.from('dbEscalas').update({ status: null, hora_inicio: null }).eq('evento_id', id);
    if (error) toast.error('Não foi possível reiniciar o culto.');
    await fetchEscala();
  };

  const handleNext = () => {
    const next = indiceSeguinte(escala);
    if (next !== -1) handleSetCurrent(escala[next].id);
    else if (indiceAtual(escala) !== -1) handleSetCurrent(null); // last item → finish
  };

  const handlePrevious = () => {
    if (indiceAtual(escala) === -1) return;
    const prev = indiceAnterior(escala);
    handleSetCurrent(prev !== -1 ? escala[prev].id : null);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // --- Assignment (schedule items and staff roles) ---

  /** Replace participant `indice` of an item and save the whole list. */
  const alterarParticipante = async (item: EscalaItem, indice: number, alterar: (p: Participante) => Participante) => {
    const lista = participantesDoItem(item).map((p, i) => (i === indice ? alterar(p) : p));
    setEscala(prev => prev.map(i => (i.id === item.id ? { ...i, participantes: lista } : i)));
    const erro = await guardarParticipantes(item.id, lista, cargos);
    if (erro) {
      toast.error(erro);
      await fetchEscala();
      throw new Error(erro);
    }
  };

  const nomeMembro = (id: number | null) => membros.find(m => m.id === id)?.nome ?? null;

  const guardarAtribuicao = async (valores: ValoresAtribuicao) => {
    if (!atribuicao) return;

    if (atribuicao.alvo === 'item') {
      await alterarParticipante(atribuicao.item, atribuicao.indice, (p) => atribuicao.modo === 'substituir'
        ? { ...p, substituto_id: valores.pessoaId, substituto_nome: nomeMembro(valores.pessoaId), motivo_substitucao: valores.motivo || null }
        : { papel: p.papel ?? null, pessoa_id: valores.pessoaId, nome: valores.pessoaId ? nomeMembro(valores.pessoaId) : valores.pessoaNome });
      return;
    }

    const updates: Record<string, unknown> = atribuicao.modo === 'substituir'
      ? { substituto_id: valores.pessoaId, motivo_substitucao: valores.motivo || null, confirmado: false }
      : { pessoa_id: valores.pessoaId, pessoa_nome: valores.pessoaNome, substituto_id: null, motivo_substitucao: null, confirmado: true };
    const { error } = await supabase.from('dbEventoCargos').update(updates).eq('id', atribuicao.cargo.id);
    if (error) {
      toast.error('Erro ao guardar.');
      throw error;
    }
    await fetchCargos();
  };

  const removerSubstituicao = async () => {
    if (!atribuicao) return;
    if (atribuicao.alvo === 'item') {
      await alterarParticipante(atribuicao.item, atribuicao.indice, (p) => ({ ...p, substituto_id: null, substituto_nome: null, motivo_substitucao: null }));
      return;
    }
    const { error } = await supabase.from('dbEventoCargos').update({ substituto_id: null, motivo_substitucao: null }).eq('id', atribuicao.cargo.id);
    if (error) {
      toast.error('Erro ao remover a substituição.');
      throw error;
    }
    await fetchCargos();
  };

  // Current values for the dialog
  const alvoAtribuicao: { pessoa_id?: number | null; nome?: string | null; substituto_id?: number | null; motivo_substitucao?: string | null } | undefined =
    atribuicao?.alvo === 'item'
      ? participantesDoItem(atribuicao.item)[atribuicao.indice]
      : atribuicao?.alvo === 'cargo'
        ? { ...atribuicao.cargo, nome: atribuicao.cargo.pessoa_id ? null : atribuicao.cargo.pessoa_nome }
        : undefined;

  if (loading && !evento) return <div className="flex h-screen items-center justify-center"><Loader2 className="animate-spin h-8 w-8" /></div>;
  if (!evento) return <div className="p-10 text-center">Evento não encontrado</div>;
  if (!permissoes.papel) return <Aviso titulo="Não tens acesso à igreja deste culto" />;

  /** What this person can do with a staff role: assign, only substitute (sound desk) or nothing. */
  const modoCargo = (cargo: EventoCargo): 'atribuir' | 'substituir' | null => {
    if (permissoes.marcar(cargo.funcao_id)) return cargo.pessoa_id ? 'substituir' : 'atribuir';
    return permissoes.aoVivo && (cargo.pessoa_id || cargo.pessoa_nome) ? 'substituir' : null;
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-8 pb-32">

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4 border-b pb-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/liturgia/agenda"><ArrowLeft className="h-5 w-5" /></Link>
          </Button>
          <div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
              {evento.titulo || "Culto"}
            </h1>
            <p className="text-muted-foreground text-lg md:text-xl mt-1">
              {formatarDataEvento(evento.data)}
              {evento.hora && <> · {evento.hora.slice(0, 5)}</>}
            </p>
            <PrevisaoCultoBadge escala={escala} evento={evento} className="mt-3" />
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          {permissoes.aoVivo && (
            <>
              <Button variant="outline" className="gap-2" onClick={handleReset} title="Reiniciar estado do culto">
                <RefreshCw className="w-4 h-4" />
                <span className="hidden sm:inline">Reiniciar</span>
              </Button>
              <MensagemProjecaoDialog evento={evento} onAtualizado={(msg) => setEvento({ ...evento, mensagem_projecao: msg })} />
            </>
          )}
          <Button variant="outline" className="gap-2" onClick={() => setIsShareOpen(true)}>
            <Share2 className="w-4 h-4" />
            <span className="hidden sm:inline">Partilhar</span>
          </Button>
          <Button variant="outline" asChild className="gap-2">
            <Link href={`/present/${id}`} target="_blank">
              <ExternalLink className="w-4 h-4" />
              <span className="hidden sm:inline">Projeção</span>
            </Link>
          </Button>
          {permissoes.abrirEditar && (
            <Button variant="default" asChild className="gap-2">
              <Link href={`/liturgia/evento/${id}/editar`}>
                <Edit3 className="w-4 h-4" />
                <span className="hidden sm:inline">Editar</span>
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-6 max-w-5xl mx-auto">

        {/* STAFF / EQUIPA SECTION */}
        {cargos.length > 0 && (
          <div className="mb-8">
            <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
              <User className="h-6 w-6 text-primary" /> Equipa de Apoio
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {juntosPorFuncao(cargos).map(cargo => {
                const modo = modoCargo(cargo);
                return (
                <Card key={cargo.id} className="overflow-hidden border shadow-sm hover:shadow-md transition-shadow">
                  <CardContent className="p-4 relative">
                    <div className="flex justify-between items-start mb-2">
                      <Badge className="text-white" style={{ backgroundColor: cargo.funcao?.cor || 'gray' }}>
                        {cargo.funcao?.nome}
                      </Badge>
                      {modo && (
                        <Button
                          variant="ghost" size="icon" className="h-6 w-6 -mr-2 -mt-2"
                          title={modo === 'substituir' ? 'Substituir' : 'Definir pessoa'}
                          onClick={() => setAtribuicao({ alvo: 'cargo', cargo, modo })}
                        >
                          <Edit3 className="w-3 h-3" />
                        </Button>
                      )}
                    </div>

                    <div className="text-lg font-medium truncate">
                      {cargo.substituto_id ? (
                        <div className="flex flex-col">
                          <span className="line-through text-muted-foreground text-sm">{nomeOriginal(cargo)}</span>
                          <span className="text-primary font-bold">{cargo.substituto?.nome}</span>
                        </div>
                      ) : (
                        nomeOriginal(cargo) || <span className="text-muted-foreground italic text-sm font-normal">Não definido</span>
                      )}
                    </div>

                    {cargo.confirmado && (
                      <div className="absolute bottom-2 right-2 text-green-500">
                        <Check className="w-4 h-4" />
                      </div>
                    )}

                    {cargo.substituto_id && cargo.motivo_substitucao && (
                      <div className="mt-2 text-xs text-muted-foreground italic">
                        Obs: {cargo.motivo_substitucao}
                      </div>
                    )}
                  </CardContent>
                </Card>
                );
              })}
            </div>
            <div className="my-8 border-b border-border/50" />
          </div>
        )}

        {/* TIMELINE SECTION */}
        {escala.map((item, index) => {
          if (item.tipo === 'seccao') {
            return (
              <div key={item.id} className="mt-12 mb-6 border-b-2 border-primary/20 pb-2">
                <h2 className="text-3xl font-bold tracking-tight text-primary">{item.titulo}</h2>
              </div>
            );
          }

          const { inicio, fim, duracao } = formatarTempoItem(item);
          const participantes = participantesDoItem(item);
          const resolvidos = resolverParticipantes(participantes, cargos);

          return (
            <Card id={`card-${item.id}`} key={item.id} className={cn(
              "transition-all duration-300 border-l-8 shadow-sm scroll-mt-24",
              item.status === 'atual' ? "border-l-red-500 bg-red-50/50 ring-2 ring-red-500" :
                (item.status === 'concluido' ? "border-l-gray-300 opacity-60" : "hover:bg-accent/5"),
              !item.status && item.tipo === 'musica' && "border-l-blue-500",
              !item.status && item.tipo === 'responsabilidade' && "border-l-green-500",
              !item.status && item.tipo === 'fixo' && "border-l-gray-300"
            )}>
              <CardContent className="p-4 md:p-6 flex items-center gap-4 md:gap-6 relative">

                {item.status === 'atual' && (
                  <div className="absolute top-0 right-0 bg-red-500 text-white text-xs font-bold px-3 py-1 rounded-bl-lg animate-pulse uppercase tracking-widest">
                    NO AR
                  </div>
                )}

                <div className="flex flex-col items-center justify-center min-w-[3rem] md:min-w-[4rem]">
                  <div className={cn(
                    "w-10 h-10 md:w-12 md:h-12 rounded-full flex items-center justify-center font-bold text-lg md:text-xl",
                    item.status === 'atual' ? "bg-red-100 text-red-600" : "bg-muted text-foreground/80"
                  )}>
                    {index + 1}
                  </div>
                  <div className="mt-2 text-muted-foreground opacity-50">
                    {item.tipo === 'musica' && <Music className="w-5 h-5" />}
                    {item.tipo === 'responsabilidade' && <User className="w-5 h-5" />}
                    {item.tipo === 'fixo' && <FileText className="w-5 h-5" />}
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="text-xl md:text-2xl font-semibold mb-2">{item.titulo}</h3>

                  {(inicio || fim || duracao) && (
                    <div className="flex items-center gap-3 mb-3 text-xs text-muted-foreground flex-wrap">
                      <Clock className="w-3 h-3 shrink-0" />
                      {inicio && <span>Início: <strong>{inicio}</strong></span>}
                      {fim && (
                        <span className={item.hora_fim_fixa ? "text-amber-600 font-semibold" : ""}>
                          Fim: <strong>{fim}</strong>{item.hora_fim_fixa ? " (fixo)" : " (aprox.)"}
                        </span>
                      )}
                      {!fim && duracao && <span>Duração: <strong>{duracao}</strong></span>}
                    </div>
                  )}

                  <div className="text-xl md:text-3xl text-foreground/90 font-light flex flex-col gap-1">
                    {(item.tipo === 'musica' || item.musica) && (
                      <span className={cn("flex items-center gap-2", item.musica ? "text-blue-600 font-medium" : "text-muted-foreground italic text-lg")}>
                        {item.tipo !== 'musica' && <Music className="w-5 h-5 shrink-0 opacity-60" />}
                        {item.musica || "(Música não definida)"}
                      </span>
                    )}
                    {participantes.map((p, pi) => {
                      if (p.funcao_id) {
                        return resolvidos[pi].map((r, ri) => (
                          <span key={`${pi}-${ri}`} className="flex flex-wrap items-center gap-2 text-green-600 font-medium" title="Muda-se na Equipa de Apoio">
                            {r.original && <span className="line-through text-muted-foreground text-sm font-normal">{r.original}</span>}
                            {r.nome || <span className="text-muted-foreground italic text-lg">(função por definir)</span>}
                            <Badge variant="outline" className="text-[10px] font-normal"><Link2 className="w-3 h-3 mr-1" />{r.funcao ?? 'função'}</Badge>
                            {p.papel && <span className="text-sm text-muted-foreground">({p.papel})</span>}
                          </span>
                        ));
                      }
                      const r = resolvidos[pi][0];
                      return (
                        <span key={pi} className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            className="flex items-center gap-2 group text-left disabled:pointer-events-none"
                            disabled={!permissoes.editar}
                            onClick={() => setAtribuicao({ alvo: 'item', item, indice: pi, modo: 'atribuir' })}
                          >
                            <span className={r.nome ? "text-green-600 font-medium hover:underline flex flex-col items-start" : "text-muted-foreground italic text-lg hover:underline decoration-dashed"}>
                              {r.original ? (
                                <>
                                  <span className="line-through text-muted-foreground text-sm font-normal">{r.original}</span>
                                  <span className="flex items-center gap-1 font-bold">
                                    {r.nome}
                                    <Badge variant="outline" className="text-[10px] h-4 px-1 py-0 border-green-200 bg-green-50 text-green-700">Sub</Badge>
                                  </span>
                                </>
                              ) : (
                                r.nome || (permissoes.editar ? "(Clique para definir pessoa)" : "(Por definir)")
                              )}
                            </span>
                            {!r.nome && <Edit3 className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />}
                          </button>
                          {p.papel && <span className="text-sm text-muted-foreground">({p.papel})</span>}
                          {p.nome && permissoes.aoVivo && (
                            <button
                              type="button"
                              className="text-xs text-muted-foreground hover:text-yellow-600 inline-flex items-center"
                              onClick={() => setAtribuicao({ alvo: 'item', item, indice: pi, modo: 'substituir' })}
                            >
                              <RefreshCw className="w-3 h-3 mr-1" /> Substituir
                            </button>
                          )}
                        </span>
                      );
                    })}
                    {item.tipo === 'fixo' && item.observacoes && (
                      <span className="text-muted-foreground italic text-lg">{item.observacoes}</span>
                    )}
                  </div>
                  {item.tipo !== 'fixo' && item.observacoes && (
                    <div className="mt-3 text-sm text-muted-foreground bg-muted/30 p-2 rounded inline-block">
                      <span className="font-semibold mr-1">Obs:</span> {item.observacoes}
                    </div>
                  )}
                </div>

                {permissoes.aoVivo && <div className="flex flex-col gap-2">
                  {item.status === 'atual' ? (
                    <Button size="sm" variant="destructive" onClick={() => handleSetCurrent(null)}>
                      <StopCircle className="w-4 h-4 mr-2" /> Parar
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant={item.status === 'concluido' ? "ghost" : "secondary"}
                      onClick={() => handleSetCurrent(item.id)}
                    >
                      <PlayCircle className="w-4 h-4 mr-2" />
                      {item.status === 'concluido' ? "Repetir" : "Iniciar"}
                    </Button>
                  )}
                </div>}

              </CardContent>
            </Card>
          );
        })}

        {escala.length === 0 && (
          <div className="text-center py-16 border-2 border-dashed rounded-lg text-muted-foreground">
            Esta escala ainda não tem itens. {permissoes.editar && <Link className="underline" href={`/liturgia/evento/${id}/editar`}>Adicionar itens</Link>}
          </div>
        )}
      </div>

      <PreVisualizacaoProjecao eventoId={evento.id} />

      {/* Footer Navigation */}
      {permissoes.aoVivo && <div className="fixed bottom-0 left-0 right-0 p-4 bg-background/95 backdrop-blur border-t shadow-lg flex justify-center items-center gap-4 z-50">
        <Button size="lg" variant="secondary" onClick={handlePrevious} disabled={indiceAtual(escala) === -1} className="w-36 md:w-40 shadow-sm border">
          <ChevronUp className="w-5 h-5 mr-2" /> Anterior
        </Button>

        <div className="h-8 w-[1px] bg-border mx-2" />

        <Button size="lg" variant="default" onClick={handleNext} disabled={escala.length === 0} className="w-36 md:w-40 shadow-md bg-blue-600 hover:bg-blue-700 text-white relative">
          Próximo <ChevronDown className="w-5 h-5 ml-2" />
          {aMudar && <Loader2 className="w-3 h-3 animate-spin absolute top-1 right-1 opacity-70" aria-label="A guardar" />}
        </Button>
      </div>}

      {/* Share Dialog */}
      <Dialog open={isShareOpen} onOpenChange={setIsShareOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Partilhar escala</DialogTitle>
            <DialogDescription>
              Partilhe este código QR ou link com os diáconos e participantes.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-center py-6">
            <div className="p-4 bg-white rounded-lg shadow-sm w-48 h-48 flex items-center justify-center border">
              <QRCode value={shareUrl} size={160} />
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <div className="grid flex-1 gap-2">
              <Label htmlFor="link" className="sr-only">Link</Label>
              <Input id="link" defaultValue={shareUrl} readOnly />
            </div>
            <Button size="sm" className="px-3" onClick={handleCopy}>
              <span className="sr-only">Copiar</span>
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
          <DialogFooter className="sm:justify-between sm:space-x-2">
            <Button type="button" variant="secondary" onClick={() => window.open(shareUrl, '_blank')}>
              <ExternalLink className="w-4 h-4 mr-2" />
              Abrir página
            </Button>
            <Button type="button" variant="ghost" onClick={() => setIsShareOpen(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign / substitute a person (schedule item or staff role) */}
      <AtribuirPessoaDialog
        open={!!atribuicao}
        onOpenChange={(open) => { if (!open) setAtribuicao(null); }}
        titulo={
          atribuicao?.alvo === 'item'
            ? (atribuicao.modo === 'substituir' ? `Substituir em: ${atribuicao.item.titulo}` : atribuicao.item.titulo)
            : (atribuicao?.modo === 'substituir' ? 'Substituir no cargo' : 'Definir cargo')
        }
        descricao={atribuicao?.alvo === 'cargo' ? atribuicao.cargo.funcao?.nome : undefined}
        modo={atribuicao?.modo ?? 'atribuir'}
        permiteExterno={atribuicao?.alvo === 'item' || !!(atribuicao?.alvo === 'cargo' && atribuicao.cargo.funcao?.permite_externo)}
        membros={membros}
        inicial={{
          pessoaId: (atribuicao?.modo === 'substituir' ? alvoAtribuicao?.substituto_id : alvoAtribuicao?.pessoa_id) ?? null,
          pessoaNome: atribuicao?.modo === 'atribuir' && !alvoAtribuicao?.pessoa_id ? alvoAtribuicao?.nome ?? null : null,
          motivo: alvoAtribuicao?.motivo_substitucao ?? '',
        }}
        onGuardar={guardarAtribuicao}
        onRemoverSubstituicao={alvoAtribuicao?.substituto_id ? removerSubstituicao : undefined}
      />
    </div>
  );
}
