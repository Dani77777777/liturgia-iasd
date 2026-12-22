'use client';

import { useEffect, useState } from 'react';
import { horaCurta } from '@/lib/datas';
import { fimDoItem, previsaoCulto } from '@/lib/escala';
import { EscalaItem, Evento } from '@/types/database';

function useAgora() {
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 10000);
    return () => clearInterval(t);
  }, []);
  return agora;
}

const minutos = (n: number) => (n === 1 ? '1 minuto' : `${n} minutos`);

/** "Acaba às 10:45. Faltam 5 minutos." Nothing for moments without a time. */
export function TempoDoMomento({ item }: { item: EscalaItem }) {
  const agora = useAgora();
  const fim = fimDoItem(item, agora);
  if (!fim) return null;
  const resta = fim.getTime() - agora.getTime();
  // The clock here moves every 10 seconds: a moment of 5 minutes starts with 5 left, not 6.
  const faltam = resta > 0 ? Math.max(1, Math.ceil((resta - 15000) / 60000)) : Math.ceil(resta / 60000);
  return (
    <p>
      {faltam > 0 ? `Acaba às ${horaCurta(fim)}. ${faltam === 1 ? 'Falta' : 'Faltam'} ${minutos(faltam)}.`
        : `Devia ter acabado às ${horaCurta(fim)}${faltam < 0 ? `, há ${minutos(-faltam)}` : ''}.`}
    </p>
  );
}

/** When the whole service should end. Only when every moment has a time. */
export function FimDoCulto({ escala, evento }: { escala: EscalaItem[]; evento: Evento }) {
  const agora = useAgora();
  const previsao = previsaoCulto(escala, evento, agora);
  if (!previsao) return null;
  const { fimPrevisto, atrasoMin } = previsao;
  return (
    <p className="text-muted-foreground">
      O culto deve acabar às <b>{horaCurta(fimPrevisto)}</b>
      {atrasoMin === null || Math.abs(atrasoMin) > 120 || !escala.some(i => i.status === 'atual') ? '.' : atrasoMin > 0 ? `, com ${minutos(atrasoMin)} de atraso.` : atrasoMin < 0 ? `, ${minutos(-atrasoMin)} mais cedo.` : ', a horas.'}
    </p>
  );
}
