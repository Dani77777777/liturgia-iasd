'use client';

import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { Igreja } from '@/types/database';
import { useAuth } from '@/components/auth-provider';

interface ChurchContextType {
  selectedChurchId: number | null;
  selectedChurch: Igreja | null;
  setChurchId: (id: number) => void;
  igrejas: Igreja[];
}

const ChurchContext = createContext<ChurchContextType>({
  selectedChurchId: null,
  selectedChurch: null,
  setChurchId: () => {},
  igrejas: [],
});

const STORAGE_KEY = 'liturgia_church_id';

function lerGuardada(): number | null {
  try { return parseInt(localStorage.getItem(STORAGE_KEY) || '') || null; } catch { return null; }
}

/** Churches the signed-in person has access to, and the one chosen at the top. They come with the access itself. */
export function ChurchProvider({ children }: { children: ReactNode }) {
  const { igrejas } = useAuth();
  const [escolhida, setEscolhida] = useState(lerGuardada);
  const selectedChurch = igrejas.find(i => i.id === escolhida) ?? igrejas[0] ?? null;
  const selectedChurchId = selectedChurch?.id ?? null;

  useEffect(() => {
    if (!selectedChurchId) return;
    try { localStorage.setItem(STORAGE_KEY, String(selectedChurchId)); } catch { /* private mode */ }
    // Tell the desktop app which church to keep offline.
    window.electron?.setIgreja?.(selectedChurchId);
  }, [selectedChurchId]);

  // Pages re-fetch through their selectedChurchId effects — no reload needed.
  return (
    <ChurchContext.Provider value={{ selectedChurchId, selectedChurch, setChurchId: setEscolhida, igrejas }}>
      {children}
    </ChurchContext.Provider>
  );
}

export const useChurch = () => useContext(ChurchContext);
