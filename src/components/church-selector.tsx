'use client';

import { useChurch } from '@/components/church-provider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Building2 } from 'lucide-react';

export function ChurchSelector() {
  const { igrejas, selectedChurchId, setChurchId, loading } = useChurch();

  if (loading) {
      return <div className="w-[200px] h-10 animate-pulse bg-muted rounded" />;
  }

  if (igrejas.length === 0) {
      return <div className="text-sm text-muted-foreground">Nenhuma igreja encontrada.</div>;
  }

  return (
    <div className="flex items-center gap-2">
        <Building2 className="w-4 h-4 text-muted-foreground" />
        <Select 
            value={selectedChurchId?.toString()} 
            onValueChange={(val) => {
                setChurchId(parseInt(val));
                window.location.reload(); // Force reload to ensure all queries re-run with new ID
            }}
        >
            <SelectTrigger className="w-[200px] bg-background">
                <SelectValue placeholder="Selecione a Igreja" />
            </SelectTrigger>
            <SelectContent>
                {igrejas.map(igreja => (
                    <SelectItem key={igreja.id} value={igreja.id.toString()}>
                        {igreja.local}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    </div>
  );
}
