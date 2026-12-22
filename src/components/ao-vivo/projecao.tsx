'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Opens the projection at /present/[id]. In a browser the window is kept, to
 * tell whether it is still open. The desktop app takes the link and opens it
 * on the right screen itself, and there is no way to ask it.
 */
export function useProjecao(eventoId: number | string | undefined) {
  const janela = useRef<Window | null>(null);
  const [ligada, setLigada] = useState(false);
  const href = `/present/${eventoId}`;

  useEffect(() => {
    if (!ligada) return;
    const t = setInterval(() => { if (janela.current?.closed) setLigada(false); }, 1500);
    return () => clearInterval(t);
  }, [ligada]);

  const abrir = (e: React.MouseEvent) => {
    if (window.electron || e.ctrlKey || e.metaKey || e.shiftKey) return; // the link does it
    const nova = window.open(href, `projecao-${eventoId}`);
    if (!nova) return;
    e.preventDefault();
    janela.current = nova;
    setLigada(true);
  };
  return { href, abrir, ligada };
}

const LARGURA = 1280; // the projection is drawn at this size and made smaller

/** What the people at the front are seeing, in small. */
export function MiniaturaProjecao({ eventoId }: { eventoId: number }) {
  const caixa = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(0.25);
  useEffect(() => {
    if (!caixa.current) return;
    const o = new ResizeObserver(([x]) => setEscala(x.contentRect.width / LARGURA));
    o.observe(caixa.current);
    return () => o.disconnect();
  }, []);
  return (
    <div ref={caixa} className="aspect-video w-full overflow-hidden rounded-xl bg-black">
      <iframe src={`/present/${eventoId}`} title="O que está na projeção" tabIndex={-1} className="pointer-events-none origin-top-left border-0"
        style={{ width: LARGURA, height: LARGURA * 9 / 16, transform: `scale(${escala})` }} />
    </div>
  );
}
