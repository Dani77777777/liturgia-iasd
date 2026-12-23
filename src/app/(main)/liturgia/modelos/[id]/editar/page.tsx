'use client';

import { Suspense, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { ModelForm } from '@/components/liturgia/model-form';
import { PAGINA, Voltar } from '@/components/simples/pecas';
import { supabase } from '@/lib/supabase';
import { LiturgiaModelo } from '@/types/database';

export default function EditarModeloPage() {
  const { id } = useParams<{ id: string }>();
  const [modelo, setModelo] = useState<LiturgiaModelo | null | undefined>(undefined);

  useEffect(() => {
    let ativo = true;
    supabase.from('dbLiturgiaModelos').select('*, cargos:dbModeloCargos(*)').eq('id', id).maybeSingle().then(({ data }) => {
      if (ativo) setModelo(data);
    });
    return () => { ativo = false; };
  }, [id]);

  if (modelo === undefined) return <div className="flex justify-center py-20"><Loader2 className="size-8 animate-spin text-muted-foreground" aria-label="A carregar" /></div>;
  if (!modelo) {
    return (
      <div className={`${PAGINA} space-y-2`}>
        <Voltar href="/liturgia/modelos">Voltar aos modelos</Voltar>
        <h1 className="text-3xl font-bold">Não encontrei este modelo</h1>
        <p>Pode ter sido apagado, ou não há internet.</p>
      </div>
    );
  }
  return <Suspense><ModelForm key={modelo.id} initialData={modelo} /></Suspense>;
}
