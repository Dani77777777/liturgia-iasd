'use client';

import { AuthProvider, usePermissoes } from "@/components/auth-provider";
import { ChurchProvider, useChurch } from "@/components/church-provider";
import { ChurchSelector } from "@/components/church-selector";
import { Aviso, Protecao } from "@/components/protecao";
import { Button } from "@/components/ui/button";
import { podeAbrir } from "@/lib/acessos";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** The four things of every week. Everything else is in "Definições". */
const MENU = [
    { href: '/', label: 'Início', dentro: ['/'] },
    { href: '/liturgia/agenda', label: 'Cultos', dentro: ['/liturgia/agenda', '/liturgia/evento'] },
    { href: '/liturgia/escala', label: 'Escala', dentro: ['/liturgia/escala'] },
    { href: '/ajuda', label: 'Ajuda', dentro: ['/ajuda'] },
];
const DEFINICOES = ['/definicoes', '/configuracoes', '/liturgia/modelos'];

const estaEm = (pathname: string, bases: string[]) =>
    bases.some(b => pathname === b || (b !== '/' && pathname.startsWith(`${b}/`)));

function Painel({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { igrejas, selectedChurchId, selectedChurch, loading } = useChurch();
  const permissoes = usePermissoes(selectedChurchId);

  const menu = MENU.filter(l => podeAbrir(l.href, permissoes));
  const emDefinicoes = estaEm(pathname, DEFINICOES);
  // One task at a time. While running a service the screen has its own top bar; elsewhere, on a phone, only "Voltar".
  const aoVivo = /^\/liturgia\/evento\/[^/]+$/.test(pathname);
  const umaTarefa = estaEm(pathname, ['/liturgia/evento', '/liturgia/agenda/novo']);

  return (
    <>
        <header className={cn("border-b bg-background sticky top-0 z-50 print:hidden", aoVivo ? "hidden" : umaTarefa && "hidden md:block")}>
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-5">
                <nav aria-label="Menu" className="hidden md:flex flex-wrap items-center gap-x-6">
                    {menu.map(l => {
                      const aqui = estaEm(pathname, l.dentro);
                      return (
                        <Link key={l.href} href={l.href} aria-current={aqui ? 'page' : undefined}
                          className={cn("flex min-h-16 items-center border-y-4 border-transparent px-1", aqui ? "border-b-primary font-bold text-primary" : "text-muted-foreground hover:text-primary")}>
                          {l.label}
                        </Link>
                      );
                    })}
                </nav>
                <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 md:flex-none">
                    {igrejas.length > 1 ? <ChurchSelector /> : <span className="py-2">{selectedChurch && `Igreja de ${selectedChurch.local}`}</span>}
                    <Link href="/definicoes" aria-current={emDefinicoes ? 'page' : undefined}
                      className={cn("flex min-h-14 items-center font-bold text-primary underline-offset-4 hover:underline", emDefinicoes && "underline")}>
                      {permissoes.editar ? 'Definições' : 'A minha conta'}
                    </Link>
                </div>
            </div>
        </header>
        <main className="flex-1">
            {!loading && !selectedChurchId ? (
              <Aviso titulo="Não foi possível carregar as igrejas">
                <p className="text-muted-foreground">Verifica a ligação à internet e tenta outra vez.</p>
                <Button onClick={() => window.location.reload()}>Tentar outra vez</Button>
              </Aviso>
            ) : loading || podeAbrir(pathname, permissoes) ? children : (
              <Aviso titulo="Não tens permissão para abrir esta página">
                <p className="text-muted-foreground">
                  {selectedChurch && <>Igreja escolhida: {selectedChurch.local}. </>}Se precisares, pede ao administrador.
                </p>
                <Button asChild variant="outline"><Link href="/">Ir para o início</Link></Button>
              </Aviso>
            )}
        </main>
        {!umaTarefa && (
          <nav aria-label="Menu" className="sticky bottom-0 z-40 flex flex-wrap border-t-2 bg-background text-base md:hidden print:hidden">
            {menu.map(l => {
              const aqui = estaEm(pathname, l.dentro);
              return (
                <Link key={l.href} href={l.href} aria-current={aqui ? 'page' : undefined}
                  className={cn("-mt-0.5 flex min-h-16 flex-1 items-center justify-center border-t-4 border-transparent px-2 focus-visible:-outline-offset-4", aqui ? "border-t-primary font-bold text-primary" : "text-muted-foreground")}>
                  {l.label}
                </Link>
              );
            })}
          </nav>
        )}
    </>
  );
}

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="app contents">
      <AuthProvider>
        <Protecao>
          <ChurchProvider>
            <Painel>{children}</Painel>
          </ChurchProvider>
        </Protecao>
      </AuthProvider>
    </div>
  );
}
