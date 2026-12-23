'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { esquecerSessao, sessaoPassouODia, supabase, temSessaoGuardada } from '@/lib/supabase';
import { faltaMigracao } from '@/lib/acoes';
import { mudarDono } from '@/lib/memoria';
import { Igreja } from '@/types/database';
import { Acesso, Permissoes, permissoesDe } from '@/lib/acessos';

interface Utilizador {
  id: string;
  email: string;
}

type Estado = 'a-carregar' | 'sem-sessao' | 'sem-ligacao' | 'falta-migracao' | 'pronto';

interface AuthContextType {
  estado: Estado;
  utilizador: Utilizador | null;
  /** One per church; empty when the account has no access yet. */
  acessos: Acesso[];
  /** The churches of those accesses, by name. */
  igrejas: Igreja[];
  /** Roles (dbFuncoes.id) this person is responsible for. */
  funcoes: number[];
  recarregar: () => void;
  sair: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  estado: 'a-carregar',
  utilizador: null,
  acessos: [],
  igrejas: [],
  funcoes: [],
  recarregar: () => {},
  sair: async () => {},
});

interface Carregado {
  userId: string;
  acessos: Acesso[];
  igrejas: Igreja[];
  funcoes: number[];
  erro: 'sem-ligacao' | 'falta-migracao' | null;
}

/** Who is signed in and what they can do in each church. */
export function AuthProvider({ children }: { children: ReactNode }) {
  /** undefined = still reading the saved session. */
  const [utilizador, setUtilizador] = useState<Utilizador | null | undefined>(undefined);
  const [sessaoPorRenovar, setSessaoPorRenovar] = useState(false);
  const [carregado, setCarregado] = useState<Carregado | null>(null);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    // Only state changes in here: calling Supabase inside this callback blocks it.
    const { data } = supabase.auth.onAuthStateChange((_evento, sessao) => {
      const u = sessao?.user;
      mudarDono(u?.id ?? null);
      // Same person (token renewed, tab focused): keep the object, so nothing reloads mid-service.
      setUtilizador(atual => (u ? (atual?.id === u.id ? atual : { id: u.id, email: u.email ?? '' }) : null));
      // No session but one is saved: it couldn't be renewed. That's no internet, not "signed out".
      setSessaoPorRenovar(!u && temSessaoGuardada());
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = utilizador?.id;
  useEffect(() => {
    if (!userId) return;
    let ativo = true;
    (async () => {
      const [a, f, i] = await Promise.all([
        supabase.from('dbAcessos').select('igreja_id, papel, nome').eq('user_id', userId),
        supabase.from('dbAcessosFuncoes').select('funcao_id').eq('user_id', userId),
        // All of them, to read at the same time: there are few and their names are public.
        supabase.from('dbIgrejas').select('id, local').order('local'),
      ]);
      if (!ativo) return;
      const erro = a.error ?? f.error ?? i.error;
      if (erro) console.error('Erro ao carregar os acessos:', erro.message);
      setCarregado({
        userId,
        acessos: erro ? [] : (a.data as Acesso[]),
        igrejas: erro ? [] : (i.data as Igreja[]).filter(x => a.data!.some(y => y.igreja_id === x.id)),
        funcoes: erro ? [] : (f.data ?? []).map(x => x.funcao_id as number),
        erro: erro ? (faltaMigracao(erro) ? 'falta-migracao' : 'sem-ligacao') : null,
      });
    })();
    return () => { ativo = false; };
  }, [userId, versao]);

  const recarregar = useCallback(() => {
    // A session that couldn't be renewed needs a fresh start of the client.
    if (sessaoPorRenovar) window.location.reload();
    else setVersao(v => v + 1);
  }, [sessaoPorRenovar]);

  // Only this device: signing out on the phone must not sign out the sound desk.
  const sair = useCallback(async () => {
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (!error) return;
    // No internet: Supabase keeps the session. On a shared computer it has to go anyway.
    esquecerSessao();
    mudarDono(null);
    setSessaoPorRenovar(false);
    setUtilizador(null);
  }, []);

  // A page left open from another day: ask to sign in when someone comes back to it.
  useEffect(() => {
    const verificar = () => { if (document.visibilityState === 'visible' && sessaoPassouODia()) sair(); };
    document.addEventListener('visibilitychange', verificar);
    window.addEventListener('focus', verificar);
    return () => {
      document.removeEventListener('visibilitychange', verificar);
      window.removeEventListener('focus', verificar);
    };
  }, [sair]);

  const valor = useMemo<AuthContextType>(() => {
    const meu = carregado?.userId === utilizador?.id ? carregado : null;
    const estado: Estado =
      utilizador === undefined ? 'a-carregar'
        : utilizador === null ? (sessaoPorRenovar ? 'sem-ligacao' : 'sem-sessao')
          : !meu ? 'a-carregar'
            : meu.erro ?? 'pronto';
    return { estado, utilizador: utilizador ?? null, acessos: meu?.acessos ?? [], igrejas: meu?.igrejas ?? [], funcoes: meu?.funcoes ?? [], recarregar, sair };
  }, [utilizador, sessaoPorRenovar, carregado, recarregar, sair]);

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

/** What the signed-in person can do in this church (nothing while it is unknown). */
export function usePermissoes(igrejaId: number | null | undefined): Permissoes {
  const { acessos, funcoes } = useAuth();
  return useMemo(
    () => permissoesDe(acessos.find(a => a.igreja_id === igrejaId)?.papel ?? null, funcoes),
    [acessos, funcoes, igrejaId],
  );
}
