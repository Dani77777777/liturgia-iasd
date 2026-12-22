'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { usePermissoes } from '@/components/auth-provider';
import { useChurch } from '@/components/church-provider';
import { Contacto } from '@/components/ajuda/contacto';
import { Passos } from '@/components/ajuda/passos';
import { TEMAS } from '@/components/ajuda/temas';
import { BOTAO } from '@/components/escala/estilo';
import { Aviso } from '@/components/protecao';
import { PAGINA, Voltar } from '@/components/simples/pecas';
import { Button } from '@/components/ui/button';

export default function TemaPage() {
  const { tema: slug } = useParams<{ tema: string }>();
  const { selectedChurchId } = useChurch();
  const permissoes = usePermissoes(selectedChurchId);
  const tema = TEMAS.find(t => t.slug === slug);
  if (!tema) return <Aviso titulo="Não há ajuda sobre isto"><Button asChild variant="outline" className={BOTAO}><Link href="/ajuda">Ver toda a ajuda</Link></Button></Aviso>;

  return (
    <div className={`${PAGINA} space-y-6 pb-10`}>
      <div>
        <Voltar href="/ajuda">Voltar à ajuda</Voltar>
        <h1 className="text-3xl font-bold">{tema.titulo}</h1>
      </div>
      <Passos passos={tema.passos(permissoes)} />
      {tema.nota && <p className="rounded-xl bg-secondary px-4 py-3 text-foreground">{tema.nota}</p>}
      <Contacto />
    </div>
  );
}
