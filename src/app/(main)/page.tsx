'use client';

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CalendarDays, FileText, ArrowRight, Presentation } from "lucide-react";

export default function DashboardPage() {
  return (
    <div className="container mx-auto py-10 px-4">
      <div className="flex flex-col gap-6">
        <h1 className="text-3xl font-bold tracking-tight">Painel de Controle</h1>
        <p className="text-muted-foreground">Bem-vindo ao Sistema de Liturgia.</p>
        
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          
          <Card className="hover:shadow-lg transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Agenda de Cultos</CardTitle>
              <CalendarDays className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold mb-2">Escalas</div>
              <p className="text-xs text-muted-foreground mb-4">
                Gerencie os cultos futuros.
              </p>
              <Button asChild size="sm" className="w-full">
                <Link href="/liturgia/agenda?view=escalas">
                  Acessar Agenda <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="hover:shadow-lg transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Modelos de Liturgia</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold mb-2">Modelos</div>
              <p className="text-xs text-muted-foreground mb-4">
                Crie e edite estruturas padrão para cultos.
              </p>
              <Button asChild variant="outline" size="sm" className="w-full">
                <Link href="/liturgia/modelos">
                  Gerenciar Modelos <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>

           <Card className="hover:shadow-lg transition-shadow border-primary/20">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-primary">Modo Apresentação</CardTitle>
              <Presentation className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold mb-2 text-primary">Ao Vivo</div>
              <p className="text-xs text-muted-foreground mb-4">
                Controle a projeção do culto atual.
              </p>
              <Button asChild variant="secondary" size="sm" className="w-full">
                <Link href="/liturgia/agenda?view=hoje">
                  Ir para Culto Atual <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>

        </div>
      </div>
    </div>
  );
}
