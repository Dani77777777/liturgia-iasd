'use client';

import { useChurch } from '@/components/church-provider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Building2 } from 'lucide-react';

export function ChurchSelector() {
  const { igrejas, selectedChurchId, setChurchId, loading } = useChurch();

  if (loading) {
      return <div className="w-[130px] sm:w-[200px] h-10 animate-pulse bg-muted rounded" />;
  }

  if (igrejas.length === 0) {
      return <div className="text-sm text-muted-foreground">Nenhuma igreja encontrada.</div>;
  }

  return (
    <div className="flex items-center gap-2">
        <Building2 className="hidden sm:block w-4 h-4 text-muted-foreground" />
        <Select
            value={selectedChurchId?.toString()}
            onValueChange={(val) => setChurchId(parseInt(val))}
        >
            <SelectTrigger className="max-w-full bg-background text-lg data-[size=default]:h-auto data-[size=default]:min-h-12" aria-label="Igreja">
                <SelectValue placeholder="Selecione a igreja" />
            </SelectTrigger>
            <SelectContent>
                {igrejas.map(igreja => (
                    <SelectItem key={igreja.id} className="min-h-12 text-lg" value={igreja.id.toString()}>
                        {igreja.local}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    </div>
  );
}
