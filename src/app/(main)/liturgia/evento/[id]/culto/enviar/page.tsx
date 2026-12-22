'use client';

import QRCode from 'react-qr-code';
import { useCulto } from '@/components/culto/contexto';
import { avisoErro, avisoFeito, BOTAO } from '@/components/escala/estilo';
import { PAGINA, PRINCIPAL, Voltar } from '@/components/simples/pecas';
import { Button } from '@/components/ui/button';
import { formatarDataEvento } from '@/lib/datas';
import { cn } from '@/lib/utils';

/** Share the programme. WhatsApp only opens with the message written: whoever sends it picks the people. */
export default function EnviarPage() {
  const { evento } = useCulto();
  // The service is read in the browser, so this never runs on the server.
  const ligacao = `${window.location.origin}/share/${evento.id}`;
  const mensagem = `Programa do culto de ${formatarDataEvento(evento.data)}${evento.hora ? `, às ${evento.hora.slice(0, 5)}` : ''}:\n${ligacao}`;

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(ligacao);
      avisoFeito('Ligação copiada. Já a podes colar onde quiseres.');
    } catch {
      avisoErro('Não deu para copiar. Carrega na ligação com o dedo e escolhe Copiar.');
    }
  };

  return (
    <div className={`${PAGINA} space-y-6 pb-10`}>
      <div className="space-y-1">
        <Voltar href={`/liturgia/evento/${evento.id}/culto`}>Voltar ao culto</Voltar>
        <h1 className="text-3xl font-bold">Enviar o programa</h1>
        <p className="text-muted-foreground first-letter:uppercase">{formatarDataEvento(evento.data)}</p>
      </div>
      <div className="space-y-3">
        <Button asChild className={PRINCIPAL}><a href={`https://wa.me/?text=${encodeURIComponent(mensagem)}`} target="_blank" rel="noreferrer">Enviar por WhatsApp</a></Button>
        <p className="text-muted-foreground">Abre o WhatsApp com a mensagem escrita. Escolhes tu a quem a mandas.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline" className={cn(BOTAO, 'flex-1')}><a href={`/share/${evento.id}`} target="_blank">Ver ou imprimir</a></Button>
        <Button variant="outline" className={cn(BOTAO, 'flex-1')} onClick={copiar}>Copiar a ligação</Button>
      </div>
      <section className="space-y-3 border-t pt-6">
        <h2 className="text-2xl font-bold">Mostrar neste ecrã</h2>
        <p>Quem estiver ao pé de ti aponta a câmara do telemóvel para aqui.</p>
        <div className="mx-auto max-w-72 rounded-2xl border-2 bg-white p-5"><QRCode value={ligacao} className="h-auto w-full" aria-label="Código QR do programa" /></div>
        <p className="text-base break-all text-muted-foreground">{ligacao}</p>
      </section>
    </div>
  );
}
