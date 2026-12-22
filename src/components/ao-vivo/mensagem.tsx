'use client';

import { FormEvent, useState } from 'react';
import { OPCAO } from '@/components/culto/pergunta-hino';
import { BOTAO, CAMPO, mensagemErro } from '@/components/escala/estilo';
import { SO_TEXTO } from '@/components/simples/pecas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MENSAGENS_RAPIDAS } from '@/lib/mensagens-tribuna';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';

/** Puts a message on the platform's screen, or takes it off with null. */
export async function mudarMensagem(eventoId: number, texto: string | null) {
  const { data, error } = await supabase.from('dbEventos').update({ mensagem_projecao: texto }).eq('id', eventoId).select('id');
  if (error || !data.length) throw error ?? { code: '42501' };
}

interface Props {
  eventoId: number;
  ativa: string | null;
  /** The message is on the screen now (null = taken off). */
  onMudada: (texto: string | null) => void;
}

/** From the sound desk to the people at the front. One tap sends it. */
export function MensagemTribuna({ eventoId, ativa, onMudada }: Props) {
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');

  const enviar = async (valor: string | null) => {
    setOcupado(true);
    setErro('');
    try {
      await mudarMensagem(eventoId, valor);
      onMudada(valor);
    } catch (e) {
      console.error(e);
      setErro(mensagemErro(e).replace('guardar', 'enviar'));
      setOcupado(false);
    }
  };
  const enviarTexto = (e: FormEvent) => {
    e.preventDefault();
    if (texto.trim()) enviar(texto.trim());
    else setErro('Escreve primeiro a mensagem.');
  };

  return (
    <div className="space-y-5">
      <p className="text-muted-foreground">Aparece no ecrã de quem está à frente, até a tirares.</p>
      {erro && <p role="alert" className="font-bold text-destructive">{erro}</p>}
      {ativa && (
        <div className="space-y-1 rounded-xl bg-falta px-4 py-3 text-falta-foreground">
          <p>Agora no ecrã: <b>{ativa}</b></p>
          <button type="button" disabled={ocupado} onClick={() => enviar(null)} className={cn(SO_TEXTO, '-ml-2 text-falta-foreground underline')}>Tirar do ecrã</button>
        </div>
      )}
      <ul className="space-y-2.5" aria-label="Mensagens prontas">
        {MENSAGENS_RAPIDAS.map(m => (
          <li key={m}><button type="button" disabled={ocupado} onClick={() => enviar(m)} className={OPCAO}>{m}</button></li>
        ))}
      </ul>
      <form onSubmit={enviarTexto} className="space-y-3 border-t pt-5">
        <label htmlFor="mensagem" className="block font-bold">Ou escreve outra</label>
        <Input id="mensagem" value={texto} autoComplete="off" onChange={e => setTexto(e.target.value)} className={CAMPO} />
        <Button type="submit" variant="outline" className={cn(BOTAO, 'w-full border-2 border-primary font-bold text-primary')} disabled={ocupado}>Enviar esta mensagem</Button>
      </form>
    </div>
  );
}
