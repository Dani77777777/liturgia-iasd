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

export function ChurchProvider({ children }: { children: ReactNode }) {
  const [selectedChurchId, setSelectedChurchId] = useState<number | null>(null);
  const [selectedChurch, setSelectedChurch] = useState<Igreja | null>(null);
  const [igrejas, setIgrejas] = useState<Igreja[]>([]);
  const [loading, setLoading] = useState(true);

  // Load churches and restore selection
  useEffect(() => {
    async function loadChurches() {
      try {
        const { data, error } = await supabase.from('dbIgrejas').select('*').order('local');
        if (error) throw error;
        
        setIgrejas(data || []);
        
        // Restore from localStorage
        const storedId = localStorage.getItem('liturgia_church_id');
        if (storedId) {
            const id = parseInt(storedId);
            const church = data?.find(i => i.id === id);
            if (church) {
                setSelectedChurchId(id);
                setSelectedChurch(church);
            }
        } else if (data && data.length > 0) {
            // Default to first if none selected
            setSelectedChurchId(data[0].id);
            setSelectedChurch(data[0]);
        }
      } catch (err) {
        console.error('Error loading churches:', err);
      } finally {
        setLoading(false);
      }
    }

    loadChurches();
  }, []);

  const setChurchId = (id: number) => {
    setSelectedChurchId(id);
    const church = igrejas.find(i => i.id === id) || null;
    setSelectedChurch(church);
    localStorage.setItem('liturgia_church_id', id.toString());
    // Optional: reload page to force refresh of all data? Or just let React handle it via context updates
    // For now, let's assume components listen to the context.
  };

  return (
    <ChurchContext.Provider value={{ selectedChurchId, selectedChurch, setChurchId, igrejas, loading }}>
      {children}
    </ChurchContext.Provider>
  );
}

export const useChurch = () => useContext(ChurchContext);
