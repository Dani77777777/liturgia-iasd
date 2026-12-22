'use client';

import { AuthProvider, useAuth, usePermissoes } from "@/components/auth-provider";
import { ChurchProvider, useChurch } from "@/components/church-provider";
import { ChurchSelector } from "@/components/church-selector";
import { Aviso, Protecao } from "@/components/protecao";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { nomePapel, podeAbrir } from "@/lib/acessos";
import { cn } from "@/lib/utils";
import { LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
    { href: '/liturgia/agenda', label: 'Agenda' },
    { href: '/liturgia/escala', label: 'Escala' },
    { href: '/liturgia/modelos', label: 'Modelos' },
    { href: '/configuracoes/funcoes', label: 'Funções' },
    { href: '/configuracoes/membros', label: 'Membros' },
    { href: '/configuracoes/projecao', label: 'Projeção' },
    { href: '/configuracoes/acessos', label: 'Acessos' },
];

function MenuUtilizador() {
  const { utilizador, acessos, sair } = useAuth();
  const { selectedChurchId } = useChurch();
  const acesso = acessos.find(a => a.igreja_id === selectedChurchId) ?? acessos[0];
  const nome = acesso?.nome || acessos.find(a => a.nome)?.nome || utilizador?.email || '';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="gap-2 px-2" aria-label={`Conta: ${nome}`}>
          <UserRound className="h-5 w-5 shrink-0" />
          <span className="hidden lg:inline max-w-40 truncate">{nome}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-w-72">
        <DropdownMenuLabel>
          <span className="block truncate">{nome}</span>
          <span className="block truncate text-xs font-normal text-muted-foreground">
            {utilizador?.email}{acesso && ` · ${nomePapel(acesso.papel)}`}
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={sair}><LogOut className="mr-2 h-4 w-4" /> Sair</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Painel({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { selectedChurchId, selectedChurch, loading } = useChurch();
  const permissoes = usePermissoes(selectedChurchId);

  const nav = (className: string) => (
    <nav className={className}>
      {LINKS.filter(l => podeAbrir(l.href, permissoes)).map(l => (
        <Link
          key={l.href}
          href={l.href}
          className={cn(
            "hover:text-primary transition-colors whitespace-nowrap",
            pathname.startsWith(l.href) ? "text-primary font-semibold" : "text-muted-foreground"
          )}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );

  return (
    <>
        <header className="border-b bg-background/95 backdrop-blur sticky top-0 z-50 print:hidden">
            <div className="container mx-auto px-4 min-h-14 flex flex-wrap items-center justify-between gap-x-4">
                <div className="flex items-center gap-6">
                    <Link href="/" className="font-bold text-lg flex items-center gap-2 whitespace-nowrap">
                        Liturgia IASD
                    </Link>
                    {nav("hidden md:flex items-center gap-4 text-sm font-medium")}
                </div>
                <div className="flex items-center gap-1">
                    <ChurchSelector />
                    <MenuUtilizador />
                </div>
            </div>
            {nav("md:hidden flex items-center gap-5 overflow-x-auto px-4 pb-2 text-sm font-medium")}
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
    </>
  );
}

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthProvider>
      <Protecao>
        <ChurchProvider>
          <Painel>{children}</Painel>
        </ChurchProvider>
      </Protecao>
    </AuthProvider>
  );
}
