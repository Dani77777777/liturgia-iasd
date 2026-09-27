'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { Igreja } from '@/types/database';

interface ChurchContextType {
  selectedChurchId: number | null;
  selectedChurch: Igreja | null;
  setChurchId: (id: number) => void;
  igrejas: Igreja[];
  loading: boolean;
}

const ChurchContext = createContext<ChurchContextType>({
  selectedChurchId: null,
  selectedChurch: null,
  setChurchId: () => {},
  igrejas: [],
  loading: true,
});

const STORAGE_KEY = 'liturgia_church_id';

function guardar(id: number) {
  try { localStorage.setItem(STORAGE_KEY, id.toString()); } catch { /* private mode */ }
  // Tell the desktop app which church to keep offline.
  window.electron?.setIgreja?.(id);
}

export function ChurchProvider({ children }: { children: ReactNode }) {
  const [selectedChurchId, setSelectedChurchId] = useState<number | null>(null);
  const [igrejas, setIgrejas] = useState<Igreja[]>([]);
  const [loading, setLoading] = useState(true);

  // Load churches and restore selection (falls back to the first one)
  useEffect(() => {
    async function loadChurches() {
      try {
        const { data, error } = await supabase.from('dbIgrejas').select('id, local').order('local');
        if (error) throw error;
        const lista = data || [];
        setIgrejas(lista);

        let storedId: number | null = null;
        try { storedId = parseInt(localStorage.getItem(STORAGE_KEY) || ''); } catch { /* ignore */ }
        const escolhida = lista.find(i => i.id === storedId) ?? lista[0];
        if (escolhida) {
          setSelectedChurchId(escolhida.id);
          guardar(escolhida.id);
        }
      } catch (err) {
        console.error('Error loading churches:', err);
      } finally {
        setLoading(false);
      }
    }

    loadChurches();
  }, []);

  // Pages re-fetch through their selectedChurchId effects — no reload needed.
  const setChurchId = (id: number) => {
    setSelectedChurchId(id);
    guardar(id);
  };

  const selectedChurch = igrejas.find(i => i.id === selectedChurchId) ?? null;

  return (
    <ChurchContext.Provider value={{ selectedChurchId, selectedChurch, setChurchId, igrejas, loading }}>
      {children}
    </ChurchContext.Provider>
  );
}

export const useChurch = () => useContext(ChurchContext);
