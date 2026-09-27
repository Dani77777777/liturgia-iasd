'use client';

import { useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import { Loader2, Calendar, User, Music, Printer, Users, Clock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatarDataEvento } from '@/lib/datas';
import { formatarTempoItem, nomeResponsavel } from '@/lib/escala';
import { nomesDoItem } from '@/lib/participantes';
import { useEvento } from '@/hooks/use-evento';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export default function SharePage() {
  const params = useParams();
  const id = params?.id as string | undefined;
  const { evento, escala, cargos, loading } = useEvento(id);

  // Follow the active item, but only when it changes so reading isn't interrupted.
  const atualId = escala.find(i => i.status === 'atual')?.id;
  const ultimoAtual = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!atualId || atualId === ultimoAtual.current) return;
    ultimoAtual.current = atualId;
    const t = setTimeout(() => {
      document.getElementById(`item-${atualId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 400);
    return () => clearTimeout(t);
  }, [atualId]);

  if (loading && !evento) return <div className="flex h-screen items-center justify-center bg-white"><Loader2 className="animate-spin h-8 w-8 text-zinc-500" /></div>;
  if (!evento) return <div className="p-10 text-center">Evento não encontrado</div>;

  return (
    <div className="min-h-screen bg-white text-zinc-900 p-4 max-w-3xl mx-auto font-sans">

      <div className="print:hidden mb-6 flex justify-end items-center sticky top-0 bg-white/95 backdrop-blur z-10 py-2 border-b">
        <Button onClick={() => window.print()} variant="outline" size="sm">
          <Printer className="h-4 w-4 mr-2" /> Imprimir
        </Button>
      </div>

      <div className="border-b-2 border-zinc-900 pb-4 mb-6">
        <h1 className="text-3xl font-bold uppercase tracking-tight">{evento.titulo}</h1>
        <div className="flex items-center gap-2 text-zinc-600 mt-2 font-medium">
          <Calendar className="h-4 w-4" />
          {formatarDataEvento(evento.data, "EEEE, d 'de' MMMM 'de' yyyy")}
          {evento.hora && <> · {evento.hora.slice(0, 5)}</>}
        </div>
      </div>

      {cargos.length > 0 && (
        <div className="mb-8 p-4 bg-zinc-50 rounded-lg border border-zinc-200">
          <h2 className="text-lg font-bold uppercase text-zinc-900 mb-4 flex items-center gap-2">
            <Users className="w-5 h-5" /> Equipa de Apoio
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {cargos.map(cargo => (
              <div key={cargo.id} className="flex flex-col">
                <span className="text-xs font-bold uppercase text-zinc-500 tracking-wider">
                  {cargo.funcao?.nome}
                </span>
                <span className="font-medium text-zinc-900">
                  {nomeResponsavel(cargo) || "---"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-1">
        {escala.map((item, index) => {
          if (item.tipo === 'seccao') {
            return (
              <div key={item.id} className="mt-8 mb-4 pt-4 border-t-2 border-zinc-900">
                <h2 className="text-xl font-bold uppercase text-zinc-900">{item.titulo}</h2>
              </div>
            );
          }

          const isActive = item.status === 'atual';
          const isDone = item.status === 'concluido';
          const { inicio, fim, duracao } = formatarTempoItem(item);
          const nomes = nomesDoItem(item, cargos);

          return (
            <div
              key={item.id}
              id={`item-${item.id}`}
              className={cn(
                "flex items-start py-4 px-3 rounded-lg border-b border-zinc-100 last:border-0 transition-all duration-500 scroll-mt-20",
                isActive ? "bg-blue-50 border-l-4 border-l-blue-600 shadow-sm" : "hover:bg-zinc-50",
                isDone ? "opacity-60 grayscale" : ""
              )}
            >
              <div className="w-8 pt-1 text-zinc-400 font-bold text-xs">
                {index + 1}
              </div>

              <div className="flex-1 grid grid-cols-12 gap-4">
                <div className="col-span-12 sm:col-span-5 relative">
                  {isActive && (
                    <Badge className="mb-2 bg-blue-600 animate-pulse print:hidden">
                      EM CURSO
                    </Badge>
                  )}
                  <div className={cn("font-semibold text-lg", isActive ? "text-blue-900" : "text-zinc-800")}>
                    {item.titulo}
                  </div>
                  {(inicio || fim || duracao) && (
                    <div className="flex items-center gap-2 mt-1 text-xs text-zinc-500 flex-wrap">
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
                  {item.tipo === 'fixo' && item.observacoes && (
                    <span className="block text-sm font-normal italic text-zinc-500 mt-1">{item.observacoes}</span>
                  )}
                </div>

                <div className="col-span-12 sm:col-span-7 flex flex-col justify-center">
                  {(item.tipo === 'responsabilidade' || nomes.length > 0) && (
                    <div className="flex items-center gap-2 font-medium text-lg">
                      <User className="h-4 w-4 text-green-600 shrink-0" />
                      <span className={isActive ? "text-green-900" : "text-zinc-700"}>
                        {nomes.join(' · ') || "---"}
                      </span>
                    </div>
                  )}

                  {(item.tipo === 'musica' || item.musica) && (
                    <div className="flex items-center gap-2 font-medium text-lg">
                      <Music className="h-4 w-4 text-blue-500 shrink-0" />
                      <span className={isActive ? "text-blue-900" : "text-zinc-700"}>{item.musica || "---"}</span>
                    </div>
                  )}

                  {item.tipo !== 'fixo' && item.observacoes && (
                    <p className="text-zinc-500 text-sm italic mt-2 bg-zinc-100/50 p-2 rounded block">
                      {item.observacoes}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-12 text-center text-xs text-zinc-400 border-t pt-4 pb-8 print:hidden">
        Acompanhe em tempo real
      </div>
    </div>
  );
}
