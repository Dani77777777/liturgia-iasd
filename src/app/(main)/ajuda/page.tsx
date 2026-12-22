'use client';

import { usePermissoes } from '@/components/auth-provider';
import { useChurch } from '@/components/church-provider';
import { Contacto } from '@/components/ajuda/contacto';
import { TEMAS } from '@/components/ajuda/temas';
import { Atalho, PAGINA } from '@/components/simples/pecas';

export default function AjudaPage() {
  const { selectedChurchId } = useChurch();
  const permissoes = usePermissoes(selectedChurchId);
  return (
    <div className={`${PAGINA} space-y-6 pb-10`}>
      <h1 className="text-3xl font-bold">O que queres saber?</h1>
      <nav aria-label="Ajuda" className="space-y-3">
        {TEMAS.filter(t => t.para(permissoes)).map(t => <Atalho key={t.slug} href={`/ajuda/${t.slug}`} titulo={t.titulo} texto={t.texto} />)}
      </nav>
      <Contacto />
    </div>
  );
}
