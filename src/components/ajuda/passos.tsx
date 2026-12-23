import Image from 'next/image';
import { LARGURA_IMAGEM, Tema } from '@/components/ajuda/temas';

/** Numbered steps, each with its picture when there is one. */
export function Passos({ passos }: { passos: ReturnType<Tema['passos']> }) {
  return (
    <ol className="space-y-6">
      {passos.map((p, i) => (
        <li key={i} className="flex gap-4">
          <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-bold text-primary-foreground">{i + 1}</span>
          <div className="min-w-0 flex-1 space-y-3 pt-1.5">
            <p className="text-lg break-words hyphens-auto">{p.texto}</p>
            {p.imagem && (
              <Image src={`/ajuda/${p.imagem.ficheiro}`} alt={p.imagem.alt} width={LARGURA_IMAGEM} height={p.imagem.altura} unoptimized
                className="h-auto w-full max-w-72 rounded-xl border-2" />
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
