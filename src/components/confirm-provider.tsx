'use client';

import { createContext, ReactNode, useCallback, useContext, useRef, useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';

interface OpcoesConfirmacao {
  titulo: string;
  descricao?: string;
  confirmar?: string;
  cancelar?: string;
  destrutivo?: boolean;
}

type Confirmar = (opcoes: OpcoesConfirmacao) => Promise<boolean>;

const ConfirmContext = createContext<Confirmar>(async () => false);

/** Replaces window.confirm() with a styled dialog: `if (await confirmar({...})) ...` */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opcoes, setOpcoes] = useState<OpcoesConfirmacao | null>(null);
  const resolver = useRef<(v: boolean) => void>(() => {});

  const confirmar = useCallback<Confirmar>((o) => {
    setOpcoes(o);
    return new Promise<boolean>((resolve) => { resolver.current = resolve; });
  }, []);

  const fechar = (resultado: boolean) => {
    resolver.current(resultado);
    setOpcoes(null);
  };

  return (
    <ConfirmContext.Provider value={confirmar}>
      {children}
      <AlertDialog open={!!opcoes} onOpenChange={(open) => { if (!open) fechar(false); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{opcoes?.titulo}</AlertDialogTitle>
            {opcoes?.descricao && <AlertDialogDescription>{opcoes.descricao}</AlertDialogDescription>}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => fechar(false)}>{opcoes?.cancelar ?? 'Cancelar'}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => fechar(true)}
              className={cn(opcoes?.destrutivo && 'bg-destructive text-white hover:bg-destructive/90')}
            >
              {opcoes?.confirmar ?? 'Confirmar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ConfirmContext.Provider>
  );
}

export const useConfirmar = () => useContext(ConfirmContext);
