'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCulto } from '@/components/culto/contexto';
import { Falta, PAGINA, SO_TEXTO, Voltar } from '@/components/simples/pecas';
import { formatarDataEvento } from '@/lib/datas';
import { Linha, linhasEmFalta, podeMudar } from '@/lib/linhas';
import { cn } from '@/lib/utils';

const SEPARADOR = 'min-h-14 min-w-36 flex-1 cursor-pointer rounded-xl border-2 px-3 py-2 text-xl font-bold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60';
const LINHA = 'flex min-h-19 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-5 py-3';
const LINHA_EM_BAIXO = 'flex min-h-16 items-center justify-center rounded-xl border-2 border-primary px-4 py-3 text-center text-xl font-bold text-primary outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/60';

function Conteudo({ linha, muda }: { linha: Linha; muda: boolean }) {
  return (
    <>
      <span className="min-w-0 flex-1 basis-48 space-y-1">
        <span className="block text-muted-foreground">{linha.titulo}</span>
        {linha.valor && <b className="block text-xl">{linha.valor}</b>}
        {linha.extra && <span className="block">{linha.extra}</span>}
        {linha.aviso ? <Falta className="text-xl">{linha.aviso}</Falta>
          : !linha.valor && <span className="block">Não precisa de ninguém</span>}
      </span>
      {muda && <span className="font-bold text-primary">{linha.faltas.length ? 'Preencher' : 'Mudar'}</span>}
    </>
  );
}

/** One line per thing to choose. Replaces the old "Editar" page. */
export default function CultoPage() {
  const { evento, grupos, permissoes } = useCulto();
  const router = useRouter();
  const soFalta = useSearchParams().get('ver') === 'falta';

  const base = `/liturgia/evento/${evento.id}/culto`;
  const faltam = linhasEmFalta(grupos, permissoes);
  const chavesEmFalta = new Set(faltam.map(l => l.chave));
  const visiveis = soFalta
    ? grupos.map(g => ({ ...g, linhas: g.linhas.filter(l => chavesEmFalta.has(l.chave)) })).filter(g => g.linhas.length)
    : grupos;
  const ver = (qual: 'falta' | 'tudo') => router.replace(qual === 'falta' ? `${base}?ver=falta` : base, { scroll: false });

  return (
    <div className="mx-auto w-full max-w-3xl pb-10 md:pt-4">
      <div className="space-y-1 px-5 pt-2 pb-4">
        <Voltar href="/">Voltar ao início</Voltar>
        <h1 className="text-3xl font-bold first-letter:uppercase">{formatarDataEvento(evento.data)}</h1>
        <p className="text-muted-foreground">
          {evento.titulo}{evento.hora && `, às ${evento.hora.slice(0, 5)}`}
          {permissoes.abrirEditar && <span className="block">Toca numa linha para a mudar.</span>}
        </p>
      </div>

      {permissoes.abrirEditar && (
        <div role="group" aria-label="O que mostrar" className="flex flex-wrap gap-2.5 px-5 pb-4">
          {([['falta', `Falta (${faltam.length})`], ['tudo', 'Ver tudo']] as const).map(([qual, texto]) => {
            const ligado = soFalta === (qual === 'falta');
            return (
              <button key={qual} type="button" aria-pressed={ligado} onClick={() => ver(qual)}
                className={cn(SEPARADOR, ligado ? 'border-primary bg-primary text-primary-foreground' : 'text-primary hover:border-primary')}>
                {texto}
              </button>
            );
          })}
        </div>
      )}

      {visiveis.map(g => (
        <section key={g.chave} aria-labelledby={g.chave}>
          <h2 id={g.chave} className="bg-secondary px-5 py-3 text-xl font-bold text-secondary-foreground">{g.titulo}</h2>
          <ul>
            {g.linhas.map(l => (
              <li key={l.chave}>
                {podeMudar(l, permissoes) ? (
                  <Link href={`${base}/${l.tipo}/${l.id}${soFalta ? '?ver=falta' : ''}`} className={cn(LINHA, 'outline-none hover:bg-accent/60 focus-visible:ring-[3px] focus-visible:ring-ring/60 focus-visible:ring-inset')}>
                    <Conteudo linha={l} muda />
                  </Link>
                ) : <div className={LINHA}><Conteudo linha={l} muda={false} /></div>}
              </li>
            ))}
          </ul>
        </section>
      ))}

      {soFalta && faltam.length === 0 && (
        <div className="mx-5 my-4 space-y-1 rounded-xl border-2 border-sucesso px-5 py-4 text-sucesso">
          <p className="text-xl font-bold">{permissoes.editar ? 'Está tudo preenchido' : 'A tua parte está preenchida'}</p>
          <p>Já não te falta escolher nada neste culto.</p>
        </div>
      )}
      {!soFalta && grupos.length === 0 && <p className="px-5 py-6">Este culto ainda não tem programa.</p>}

      <div className={cn(PAGINA, 'max-w-3xl space-y-3 pt-6')}>
        {permissoes.editar && !soFalta && <Link href={`${base}/ordem`} className={LINHA_EM_BAIXO}>Juntar ou mudar a ordem</Link>}
        <div className="-ml-2 flex flex-wrap gap-x-6">
          {permissoes.aoVivo && <Link href={`/liturgia/evento/${evento.id}`} className={SO_TEXTO}>Começar o culto</Link>}
          <Link href={`${base}/enviar`} className={SO_TEXTO}>Enviar o programa</Link>
          {permissoes.editar && <Link href={`${base}/dados`} className={SO_TEXTO}>Mudar o dia, a hora ou o nome</Link>}
        </div>
      </div>
    </div>
  );
}
