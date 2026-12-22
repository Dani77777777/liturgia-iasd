'use client';

import { ReactNode, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { ligacaoDoEmail } from '@/lib/supabase';
import { useAuth } from '@/components/auth-provider';
import { Button } from '@/components/ui/button';

/** Full-page notice with an optional action. */
export function Aviso({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">{titulo}</h1>
      {children}
    </div>
  );
}

/**
 * Only shows its content to people with access. This guides whoever uses the
 * site; the database rules are what really protects the data.
 */
export function Protecao({ children }: { children: ReactNode }) {
  const { estado, utilizador, acessos, recarregar, sair } = useAuth();
  const router = useRouter();

  // The invite email may open the home page: choose the password before anything else.
  const aceitarConvite = ligacaoDoEmail.tipo === 'invite' || ligacaoDoEmail.tipo === 'recovery' || !!ligacaoDoEmail.erro;

  useEffect(() => {
    if (aceitarConvite) router.replace('/definir-palavra-passe');
    else if (estado === 'sem-sessao') {
      const aqui = window.location.pathname + window.location.search;
      router.replace(aqui === '/' ? '/entrar' : `/entrar?seguinte=${encodeURIComponent(aqui)}`);
    }
  }, [estado, aceitarConvite, router]);

  if (estado === 'sem-ligacao') {
    return (
      <Aviso titulo="Não foi possível carregar os teus acessos">
        <p className="text-muted-foreground">Verifica a ligação à internet e tenta outra vez.</p>
        <Button onClick={recarregar}>Tentar outra vez</Button>
      </Aviso>
    );
  }
  if (estado === 'falta-migracao') {
    return (
      <Aviso titulo="Falta atualizar a base de dados">
        <p className="text-muted-foreground max-w-md">
          Executa <code>supabase/migrations/20261222_acessos.sql</code> no Supabase e tenta outra vez.
        </p>
        <Button onClick={recarregar}>Tentar outra vez</Button>
      </Aviso>
    );
  }
  if (estado !== 'pronto' || aceitarConvite) {
    return <div className="flex flex-1 items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin" aria-label="A carregar" /></div>;
  }
  if (acessos.length === 0) {
    return (
      <Aviso titulo="A tua conta ainda não tem acesso">
        <p className="text-muted-foreground max-w-md">
          Entraste com {utilizador?.email}. Pede ao administrador da tua igreja que te dê acesso.
        </p>
        <div className="flex gap-2">
          <Button onClick={recarregar}>Verificar outra vez</Button>
          <Button variant="outline" onClick={sair}>Sair</Button>
        </div>
      </Aviso>
    );
  }
  return children;
}
