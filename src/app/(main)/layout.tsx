'use client';

import { ChurchSelector } from "@/components/church-selector";
import Link from "next/link";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
        <header className="border-b bg-background/95 backdrop-blur sticky top-0 z-50">
            <div className="container mx-auto px-4 h-14 flex items-center justify-between">
                <div className="flex items-center gap-6">
                    <Link href="/" className="font-bold text-lg flex items-center gap-2">
                        Liturgia IASD
                    </Link>
                    <nav className="hidden md:flex items-center gap-4 text-sm font-medium">
                        <Link href="/liturgia/agenda" className="hover:text-primary">Agenda</Link>
                        <Link href="/liturgia/modelos" className="hover:text-primary">Modelos</Link>
                        <Link href="/configuracoes/funcoes" className="hover:text-primary">Configurações</Link>
                    </nav>
                </div>
                <div>
                    <ChurchSelector />
                </div>
            </div>
        </header>
        <main className="flex-1">
            {children}
        </main>
    </>
  );
}
