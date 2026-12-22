'use client';

import { useEffect, useState } from 'react';
import { BOTAO } from '@/components/escala/estilo';
import { Button } from '@/components/ui/button';
import { ligacaoWhatsApp } from '@/lib/avisos';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

interface Quem { nome: string | null; telefone: string | null }

/** Who helps when the answer isn't here. */
export function Contacto() {
  const [quem, setQuem] = useState<Quem | null>(null);

  useEffect(() => {
    let ativo = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      const r = await fetch('/api/ajuda', { headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}` } });
      if (r.ok && ativo) setQuem(await r.json());
    })().catch(e => console.error(e)); // without it, the text below is enough
    return () => { ativo = false; };
  }, []);

  return (
    <section aria-labelledby="contacto" className="space-y-3 border-t pt-6">
      <h2 id="contacto" className="text-2xl font-bold">Ainda precisas de ajuda?</h2>
      {quem?.nome || quem?.telefone ? (
        <>
          <p>Fala com <b>{quem.nome ?? 'quem trata do site'}</b>{quem.telefone && <>: <span className="whitespace-nowrap">{quem.telefone}</span></>}.</p>
          {quem.telefone && (
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="outline" className={cn(BOTAO, 'flex-1')}><a href={`tel:${quem.telefone.replace(/[^+\d]/g, '')}`}>Telefonar</a></Button>
              <Button asChild variant="outline" className={cn(BOTAO, 'flex-1')}><a href={ligacaoWhatsApp(quem.telefone, 'Olá! Preciso de ajuda com o site da liturgia.')} target="_blank" rel="noreferrer">Escrever por WhatsApp</a></Button>
            </div>
          )}
        </>
      ) : <p>Fala com quem te convidou para este site, ou com o administrador da tua igreja.</p>}
    </section>
  );
}
