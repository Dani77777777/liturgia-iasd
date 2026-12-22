'use client';

import { Dispatch, SetStateAction, useRef, useState } from 'react';
import { definirItemAtual } from '@/lib/acoes';
import { destinoDeVoltar, Passo } from '@/lib/ao-vivo';
import { supabase } from '@/lib/supabase';
import { EscalaItem } from '@/types/database';

interface Culto {
  eventoId: number | undefined;
  escala: EscalaItem[];
  setEscala: Dispatch<SetStateAction<EscalaItem[]>>;
  fetchEscala: () => Promise<void>;
  /** See useEvento: keeps old answers from undoing what is already on the screen. */
  envio: { iniciar: () => void; terminar: () => boolean };
}

async function gravar(id: number, campos: Pick<EscalaItem, 'status' | 'hora_inicio'>) {
  const { error } = await supabase.from('dbEscalas').update(campos).eq('id', id);
  if (error) throw error;
}

/** Moves the service. Shown at once, and sent one press after another, in order. */
export function useAoVivo({ eventoId, escala, setEscala, fetchEscala, envio }: Culto) {
  const fila = useRef<Promise<void>>(Promise.resolve());
  /** What the database is known to have, to go back to if sending fails. */
  const confirmada = useRef<EscalaItem[] | null>(null);
  const [passos, setPassos] = useState<Passo[]>([]);
  const falhas = useRef(0);
  const [aEnviar, setAEnviar] = useState(false);
  const [falhou, setFalhou] = useState(false);

  const atualId = escala.find(i => i.status === 'atual')?.id ?? null;

  const enviar = (mostrar: (item: EscalaItem) => EscalaItem, acao: () => Promise<void>) => {
    const depois = escala.map(mostrar);
    if (!confirmada.current) confirmada.current = escala;
    setEscala(depois);
    envio.iniciar();
    setAEnviar(true);
    setFalhou(false);
    fila.current = fila.current.then(async () => {
      try {
        await acao();
        confirmada.current = depois;
      } catch (e) {
        console.error(e);
        setFalhou(true);
        falhas.current++;
      }
      // Once everything is sent, confirm against the database
      if (envio.terminar()) {
        // Without internet there is no reading again: show what is really on the projection.
        if (falhas.current && confirmada.current) { setEscala(confirmada.current); setPassos([]); }
        falhas.current = 0;
        confirmada.current = null;
        await fetchEscala();
        setAEnviar(false);
      }
    });
  };

  /** Puts a moment on. Null stops, or ends after the last one. */
  const passarPara = (id: number | null) => {
    if (!eventoId || id === atualId) return;
    const agora = new Date().toISOString();
    setPassos(p => [...p.slice(-20), { de: atualId, para: id }]);
    enviar(
      item => item.id === id ? { ...item, status: 'atual', hora_inicio: agora } : item.status === 'atual' ? { ...item, status: 'concluido' } : item,
      () => definirItemAtual(eventoId, id),
    );
  };

  const destino = destinoDeVoltar(escala, passos[passos.length - 1]);

  /** "Enganei-me": as if the last press never happened. The time of the moment it goes back to keeps counting. */
  const voltarAtras = () => {
    if (!eventoId || !destino) return;
    setPassos(p => p.slice(0, -1));
    const sai = 'limpar' in destino ? destino.limpar : atualId;
    const volta = 'ir' in destino ? escala.find(i => i.id === destino.ir) : undefined;
    const hora = volta?.hora_inicio ?? new Date().toISOString();
    enviar(
      item => item.id === volta?.id ? { ...item, status: 'atual', hora_inicio: hora } : item.id === sai ? { ...item, status: null, hora_inicio: null } : item,
      async () => {
        if (volta) {
          await definirItemAtual(eventoId, volta.id);
          await gravar(volta.id, { status: 'atual', hora_inicio: hora });
        }
        if (sai) await gravar(sai, { status: null, hora_inicio: null });
      },
    );
  };

  const reiniciar = () => {
    if (!eventoId) return;
    setPassos([]);
    enviar(item => ({ ...item, status: null, hora_inicio: null }), async () => {
      const { error } = await supabase.from('dbEscalas').update({ status: null, hora_inicio: null }).eq('evento_id', eventoId);
      if (error) throw error;
    });
  };

  return { passarPara, voltarAtras: destino && voltarAtras, reiniciar, aEnviar, falhou };
}
