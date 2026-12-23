'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { useChurch } from '@/components/church-provider';
import { BOTAO } from '@/components/escala/estilo';
import { LinhaMudar, PAGINA, PRINCIPAL, Voltar } from '@/components/simples/pecas';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase';
import { LiturgiaModelo } from '@/types/database';

export default function ModelosPage() {
  const { selectedChurchId } = useChurch();
  const [dados, setDados] = useState<{ igrejaId: number; modelos: LiturgiaModelo[]; erro: boolean } | null>(null);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    if (!selectedChurchId) return;
    let ativo = true;
    supabase.from('dbLiturgiaModelos').select('*').eq('igreja_id', selectedChurchId).order('nome').then(({ data, error }) => {
      if (!ativo) return;
      if (error) console.error('Erro ao carregar os modelos:', error);
      setDados({ igrejaId: selectedChurchId, modelos: data ?? [], erro: !!error });
    });
    return () => { ativo = false; };
  }, [selectedChurchId, versao]);

  const atuais = dados?.igrejaId === selectedChurchId ? dados : null;

  return (
    <div className={`${PAGINA} space-y-6`}>
      <div className="space-y-1">
        <Voltar href="/definicoes">Voltar às definições</Voltar>
        <h1 className="text-3xl font-bold">Modelos</h1>
        <p className="text-muted-foreground">O programa que cada culto traz já feito. Mudar um modelo não muda os cultos já criados.</p>
      </div>
      <Button asChild className={PRINCIPAL}><Link href="/liturgia/modelos/criar">Criar um modelo</Link></Button>
      {!atuais ? (
        <div className="flex justify-center py-10"><Loader2 className="size-8 animate-spin text-muted-foreground" aria-label="A carregar" /></div>
      ) : atuais.erro ? (
        <div className="space-y-4 text-center">
          <p>Não foi possível carregar os modelos. Verifica a ligação à internet.</p>
          <Button className={BOTAO} onClick={() => setVersao(v => v + 1)}>Tentar outra vez</Button>
        </div>
      ) : atuais.modelos.length === 0 ? (
        <p>Ainda não há modelos. Cria um para poderes marcar cultos.</p>
      ) : (
        <ul className="divide-y border-y">
          {atuais.modelos.map(m => {
            const momentos = m.itens?.filter(i => i.tipo !== 'seccao').length ?? 0;
            return (
              <li key={m.id}>
                <LinhaMudar titulo={m.nome} href={`/liturgia/modelos/${m.id}/editar`}>{momentos === 1 ? '1 momento' : `${momentos} momentos`}</LinhaMudar>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
