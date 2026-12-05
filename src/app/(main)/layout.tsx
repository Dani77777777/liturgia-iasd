'use client';

import { ChurchSelector } from "@/components/church-selector";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
    { href: '/liturgia/agenda', label: 'Agenda' },
    { href: '/liturgia/modelos', label: 'Modelos' },
    { href: '/configuracoes/funcoes', label: 'Funções' },
    { href: '/configuracoes/membros', label: 'Membros' },
    { href: '/configuracoes/projecao', label: 'Projeção' },
];

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const nav = (className: string) => (
    <nav className={className}>
      {LINKS.map(l => (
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
            <div className="container mx-auto px-4 h-14 flex items-center justify-between gap-4">
                <div className="flex items-center gap-6">
                    <Link href="/" className="font-bold text-lg flex items-center gap-2 whitespace-nowrap">
                        Liturgia IASD
                    </Link>
                    {nav("hidden md:flex items-center gap-4 text-sm font-medium")}
                </div>
                <ChurchSelector />
            </div>
            {nav("md:hidden flex items-center gap-5 overflow-x-auto px-4 pb-2 text-sm font-medium")}
        </header>
        <main className="flex-1">
            {children}
        </main>
    </>
  );
}
