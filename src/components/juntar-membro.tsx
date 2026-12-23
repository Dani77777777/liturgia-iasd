'use client';

import Link from 'next/link';
import { usePermissoes } from '@/components/auth-provider';
import { useChurch } from '@/components/church-provider';
import { SO_TEXTO } from '@/components/simples/pecas';
import { cn } from '@/lib/utils';

/** When nobody was found: where new people are added. Only for who may do it. */
export function JuntarMembro() {
  const { selectedChurchId } = useChurch();
  if (!usePermissoes(selectedChurchId).editar) return null;
  return <Link href="/configuracoes/membros?ver=novo" className={cn(SO_TEXTO, '-ml-2')}>Juntar uma pessoa nova aos membros</Link>;
}
