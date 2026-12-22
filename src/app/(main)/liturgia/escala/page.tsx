'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Loader2, Share2 } from 'lucide-react';
import { usePermissoes } from '@/components/auth-provider';
import { useChurch } from '@/components/church-provider';
import { Avisar } from '@/components/escala/avisar';
import { BOTAO, LEGIVEL } from '@/components/escala/estilo';
import { MarcarPessoas } from '@/components/escala/marcar-pessoas';
import { Button } from '@/components/ui/button';
import { useEscalaGeral } from '@/hooks/use-escala-geral';
import { useMembros } from '@/hooks/use-membros';
import { dataParaBD } from '@/lib/datas';
import { mudarTrimestre, nomeTrimestre, trimestreInicial } from '@/lib/trimestre';
import { cn } from '@/lib/utils';

export default function EscalaPage() {
  const { selectedChurchId } = useChurch();
  const permissoes = usePermissoes(selectedChurchId);
  const [trimestre, setTrimestre] = useState(() => trimestreInicial());
  const [ver, setVer] = useState<'escala' | 'avisar'>('escala');
  const { chave, aCarregar, cultos, funcoes, erro, recarregar } = useEscalaGeral(selectedChurchId, trimestre);
  const membros = useMembros(selectedChurchId);

  const hoje = dataParaBD(new Date());
  const minhas = funcoes.filter(f => permissoes.marcar(f.id));

  const conteudo = () => {
    if (aCarregar || !selectedChurchId) return <Loader2 className="mx-auto my-16 h-8 w-8 animate-spin" aria-label="A carregar" />;
    if (erro === 'falta-migracao') {
      return (
        <div className="space-y-2 rounded-xl border-2 border-amber-600 bg-amber-50 p-6">
          <h2 className="text-2xl font-bold">Falta atualizar a base de dados</h2>
          <p>Executa <code className="break-all">supabase/migrations/20261228_escala_geral.sql</code> no Supabase e abre esta página outra vez. O resto do site continua a funcionar.</p>
        </div>
      );
    }
    if (erro) {
      return (
        <div className="space-y-4">
          <p>Não foi possível carregar a escala. Verifica a ligação à internet e tenta outra vez.</p>
          <Button className={BOTAO} onClick={recarregar}>Tentar outra vez</Button>
        </div>
      );
    }
    if (minhas.length === 0) {
      return permissoes.editar
        ? <p>Ainda não há funções na escala geral. Na página <Link className="font-bold underline" href="/configuracoes/funcoes">Funções</Link>, escolhe as que devem aparecer aqui.</p>
        : <p>As tuas funções não estão na escala geral. Fala com quem faz a escala.</p>;
    }
    return ver === 'escala' ? (
      <MarcarPessoas key={chave} igrejaId={selectedChurchId} trimestre={trimestre} hoje={hoje} cultos={cultos} funcoes={funcoes} minhas={minhas}
        membros={membros} podeCriar={permissoes.editar} recarregar={recarregar} />
    ) : (
      <Avisar key={chave} igrejaId={selectedChurchId} trimestre={trimestre} hoje={hoje} cultos={cultos} funcoes={funcoes} minhas={minhas} podeEditar={permissoes.editar} />
    );
  };

  return (
    <div className={cn(LEGIVEL, 'container mx-auto max-w-6xl space-y-6 px-4 py-6 sm:py-10')}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Escala do {nomeTrimestre(trimestre)}</h1>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Button variant="outline" className={cn(BOTAO, 'flex-1')} aria-label="Trimestre anterior" onClick={() => setTrimestre(t => mudarTrimestre(t, -1))}>
            <ArrowLeft className="h-5 w-5" /> Anterior
          </Button>
          <Button variant="outline" className={cn(BOTAO, 'flex-1')} aria-label="Trimestre seguinte" onClick={() => setTrimestre(t => mudarTrimestre(t, 1))}>
            Seguinte <ArrowRight className="h-5 w-5" />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 border-b-2 border-zinc-300">
        <div role="group" aria-label="O que queres fazer" className="flex flex-wrap">
          {([['escala', 'Marcar pessoas'], ['avisar', 'Avisar']] as const).map(([valor, texto]) => (
            <button key={valor} type="button" aria-pressed={ver === valor} onClick={() => setVer(valor)}
              className={cn('-mb-0.5 min-h-14 border-b-4 px-4 font-bold focus-visible:outline-3 focus-visible:outline-blue-700',
                ver === valor ? 'border-primary' : 'border-transparent text-zinc-700')}>
              {texto}
            </button>
          ))}
        </div>
        {selectedChurchId && (
          <Link href={`/share/trimestre/${trimestre}?igreja=${selectedChurchId}`} target="_blank" className="inline-flex min-h-14 items-center gap-2 px-2 font-bold underline underline-offset-4">
            <Share2 className="h-5 w-5" /> Partilhar ou imprimir
          </Link>
        )}
      </div>

      {conteudo()}
    </div>
  );
}
