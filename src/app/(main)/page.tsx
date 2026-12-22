'use client';

import { useEffect, useState } from "react";
import Link from "next/link";
import { isToday } from "date-fns";
import { AlertCircle, ArrowRight, CalendarDays, CheckCircle2, Edit3, ExternalLink, FileText, Loader2, MonitorPlay, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useChurch } from "@/components/church-provider";
import { usePermissoes } from "@/components/auth-provider";
import { carregarCultos, CultoCompleto } from "@/lib/consultas";
import { dataParaBD, formatarDataEvento, parseDataEvento } from "@/lib/datas";
import { pendencias } from "@/lib/participantes";
import { podeAbrir } from "@/lib/acessos";

const QUANTOS = 3;

function Pendencias({ culto }: { culto: CultoCompleto }) {
  const lista = pendencias(culto.escala, culto.cargos);
  if (lista.length === 0) {
    return <p className="flex items-center gap-2 text-sm text-green-700"><CheckCircle2 className="h-4 w-4" /> Tudo preenchido</p>;
  }
  return (
    <ul className="space-y-1 text-sm">
      {lista.slice(0, 6).map((p, i) => (
        <li key={i} className="flex items-start gap-2 text-amber-800">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" /> {p.texto}
        </li>
      ))}
      {lista.length > 6 && <li className="text-muted-foreground pl-6">+ {lista.length - 6}…</li>}
    </ul>
  );
}

export default function DashboardPage() {
  const { selectedChurchId, selectedChurch } = useChurch();
  const permissoes = usePermissoes(selectedChurchId);
  const [cultos, setCultos] = useState<CultoCompleto[] | null>(null);

  useEffect(() => {
    if (!selectedChurchId) return;
    let ativo = true;
    carregarCultos(selectedChurchId, dataParaBD(new Date()), undefined, QUANTOS)
      .then(c => { if (ativo) setCultos(c); })
      .catch(() => { if (ativo) setCultos([]); });
    return () => { ativo = false; };
  }, [selectedChurchId]);

  const proximo = cultos?.[0];
  const hoje = proximo && isToday(parseDataEvento(proximo.evento.data));

  return (
    <div className="container mx-auto py-10 px-4 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Painel de controlo</h1>
        <p className="text-muted-foreground">{selectedChurch ? `Igreja de ${selectedChurch.local}` : 'Sistema de Liturgia'}</p>
      </div>

      {cultos === null ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : !proximo ? (
        <Card>
          <CardContent className="py-10 text-center space-y-4">
            <p className="text-muted-foreground">Não há cultos agendados.</p>
            <Button asChild><Link href="/liturgia/agenda">Ir para a agenda</Link></Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Today / next service */}
          <Card className={hoje ? "border-red-300 bg-red-50/60" : "border-primary/20"}>
            <CardContent className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-1">
                <p className={hoje ? "text-sm font-bold uppercase tracking-wider text-red-600 flex items-center gap-2" : "text-sm font-semibold uppercase tracking-wider text-muted-foreground"}>
                  {hoje ? <><Radio className="h-4 w-4 animate-pulse" /> Culto de hoje</> : 'Próximo culto'}
                </p>
                <h2 className="text-2xl md:text-3xl font-bold">{proximo.evento.titulo}</h2>
                <p className="text-muted-foreground">
                  {formatarDataEvento(proximo.evento.data)}
                  {proximo.evento.hora && <> · {proximo.evento.hora.slice(0, 5)}</>}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild size="lg" className={hoje ? "bg-red-600 hover:bg-red-700" : ""}>
                  <Link href={`/liturgia/evento/${proximo.evento.id}`}>
                    {hoje && permissoes.aoVivo ? 'Controlo ao vivo' : 'Ver escala'} <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                {permissoes.abrirEditar && (
                  <Button asChild variant="outline" size="lg">
                    <Link href={`/liturgia/evento/${proximo.evento.id}/editar`}><Edit3 className="mr-2 h-4 w-4" /> Editar</Link>
                  </Button>
                )}
                <Button asChild variant="outline" size="lg">
                  <Link href={`/present/${proximo.evento.id}`} target="_blank"><ExternalLink className="mr-2 h-4 w-4" /> Projeção</Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* What is still missing */}
          <div>
            <h2 className="text-xl font-bold mb-4">Por preencher</h2>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {cultos.map(c => (
                <Card key={c.evento.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base flex justify-between items-start gap-2">
                      <span>
                        {c.evento.titulo}
                        <span className="block text-sm font-normal text-muted-foreground">{formatarDataEvento(c.evento.data, "EEEE, d 'de' MMMM")}</span>
                      </span>
                      {permissoes.abrirEditar && (
                        <Button asChild variant="ghost" size="icon" className="shrink-0" title="Editar">
                          <Link href={`/liturgia/evento/${c.evento.id}/editar`}><Edit3 className="h-4 w-4" /></Link>
                        </Button>
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Pendencias culto={c} />
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Shortcuts */}
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { href: '/liturgia/agenda?view=calendario', icone: CalendarDays, titulo: 'Calendário', texto: 'Vista do mês e exportação' },
          { href: '/liturgia/modelos', icone: FileText, titulo: 'Modelos', texto: 'Estrutura base dos cultos' },
          { href: '/configuracoes/projecao', icone: MonitorPlay, titulo: 'Projeção', texto: 'Aparência do ecrã da tribuna' },
        ].filter(a => podeAbrir(a.href.split('?')[0], permissoes)).map(a => (
          <Link key={a.href} href={a.href} className="flex items-center gap-3 rounded-lg border p-4 hover:border-primary/50 hover:bg-muted/30 transition-colors">
            <a.icone className="h-5 w-5 text-muted-foreground" />
            <span>
              <span className="block font-semibold">{a.titulo}</span>
              <span className="block text-xs text-muted-foreground">{a.texto}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
