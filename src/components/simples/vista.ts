'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useSearchParams } from 'next/navigation';

/**
 * What is open inside a page, kept in the address (`?ver=`): "back" on the phone
 * closes it instead of leaving the page. The page needs a <Suspense> around it.
 */
export function useVista() {
  const ver = useSearchParams().get('ver');
  /** Put it on the heading, so that screen readers say what opened. */
  const titulo = useRef<HTMLHeadingElement>(null);
  const primeira = useRef(true);

  useEffect(() => {
    if (!primeira.current) {
      titulo.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
    primeira.current = false;
  }, [ver]);

  const abrir = useCallback((v: string | number) => window.history.pushState(null, '', `${window.location.pathname}?ver=${v}`), []);
  const fechar = useCallback(() => window.history.replaceState(null, '', window.location.pathname), []);

  return { ver, abrir, fechar, titulo };
}
