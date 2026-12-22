'use client';

import { ReactNode } from 'react';
import { useParams } from 'next/navigation';
import { CultoProvider } from '@/components/culto/contexto';

export default function CultoLayout({ children }: { children: ReactNode }) {
  const { id } = useParams<{ id: string }>();
  return <CultoProvider key={id} id={id}>{children}</CultoProvider>;
}
