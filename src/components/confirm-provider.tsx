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
  const [aberto, setAberto] = useState(false);
  // Kept after closing, so the window doesn't go blank while it fades out.
  const [opcoes, setOpcoes] = useState<OpcoesConfirmacao | null>(null);
  const resolver = useRef<(v: boolean) => void>(() => {});

  const confirmar = useCallback<Confirmar>((o) => {
    setOpcoes(o);
    setAberto(true);
    return new Promise<boolean>((resolve) => { resolver.current = resolve; });
  }, []);

  const fechar = (resultado: boolean) => {
    resolver.current(resultado);
    setAberto(false);
  };

  return (
    <ConfirmContext.Provider value={confirmar}>
      {children}
      <AlertDialog open={aberto} onOpenChange={(open) => { if (!open) fechar(false); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl">{opcoes?.titulo}</AlertDialogTitle>
            {opcoes?.descricao && <AlertDialogDescription className="text-lg">{opcoes.descricao}</AlertDialogDescription>}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-auto min-h-14 px-5 text-lg whitespace-normal" onClick={() => fechar(false)}>{opcoes?.cancelar ?? 'Cancelar'}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => fechar(true)}
              className={cn('h-auto min-h-14 px-5 text-lg whitespace-normal', opcoes?.destrutivo && 'bg-destructive text-white hover:bg-destructive/90')}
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
