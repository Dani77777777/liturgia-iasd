'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { LiturgiaModelo } from '@/types/database';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, Edit, Trash2, Calendar, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { useChurch } from '@/components/church-provider';
import { useConfirmar } from '@/components/confirm-provider';

export default function LiturgiaModelosPage() {
  const [modelos, setModelos] = useState<LiturgiaModelo[]>([]);
  const [loading, setLoading] = useState(true);
  const { selectedChurchId } = useChurch();
  const confirmar = useConfirmar();

  const fetchModelos = async () => {
    if (!selectedChurchId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('dbLiturgiaModelos')
      .select('*')
      .eq('igreja_id', selectedChurchId)
      .order('nome');
    if (error) toast.error('Erro ao carregar os modelos.');
    else setModelos(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchModelos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChurchId]);

  const handleDelete = async (modelo: LiturgiaModelo) => {
    const ok = await confirmar({
      titulo: `Apagar o modelo "${modelo.nome}"?`,
      descricao: 'Os cultos já criados a partir deste modelo não são afetados.',
      confirmar: 'Apagar',
      destrutivo: true,
    });
    if (!ok) return;

    // Os programas guardam o modelo de origem (dbEventos.modelo_id). Soltamo-los
    // primeiro para que a chave estrangeira não bloqueie o apagar; os programas
    // ficam intactos, só deixam de apontar para o modelo.
    const { error: eventosError } = await supabase
      .from('dbEventos')
      .update({ modelo_id: null })
      .eq('modelo_id', modelo.id);
    if (eventosError) {
      console.error('Error detaching events from model:', eventosError);
      toast.error('Erro ao apagar o modelo.');
      return;
    }

    const { error: cargosError } = await supabase.from('dbModeloCargos').delete().eq('modelo_id', modelo.id);
    if (cargosError) {
      console.error('Error deleting model roles:', cargosError);
      toast.error('Erro ao apagar o modelo.');
      return;
    }

    const { error } = await supabase.from('dbLiturgiaModelos').delete().eq('id', modelo.id);
    if (error) {
      console.error('Error deleting model:', error);
      toast.error('Erro ao apagar o modelo.');
      return;
    }
    fetchModelos();
  };

  return (
    <div className="container mx-auto py-10 px-4">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Modelos de Liturgia</h1>
          <p className="text-muted-foreground mt-2">
            Modelos base para os cultos e eventos.
          </p>
        </div>
        <Button asChild>
          <Link href="/liturgia/modelos/criar">
            <Plus className="mr-2 h-4 w-4" />
            Novo Modelo
          </Link>
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : modelos.length === 0 ? (
        <div className="text-center py-20 border rounded-lg bg-muted/20">
          <Calendar className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-medium">Nenhum modelo encontrado</h3>
          <p className="text-muted-foreground mb-6">Crie um modelo para começar a agendar os cultos.</p>
          <Button asChild variant="outline">
            <Link href="/liturgia/modelos/criar">Criar primeiro modelo</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {modelos.map((modelo) => (
            <Card key={modelo.id} className="hover:shadow-md transition-shadow">
              <CardHeader>
                <CardTitle>{modelo.nome}</CardTitle>
                <CardDescription>
                    {modelo.itens?.length || 0} itens na ordem
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-1">
                  {modelo.itens?.slice(0, 3).map((item, idx) => (
                    <div key={idx} className="text-sm text-muted-foreground flex items-center">
                      <span className="w-4 h-4 mr-2 bg-primary/10 rounded-full flex items-center justify-center text-[10px] text-primary">
                        {idx + 1}
                      </span>
                      {item.titulo}
                    </div>
                  ))}
                  {modelo.itens?.length > 3 && (
                    <div className="text-xs text-muted-foreground pl-6 pt-1">
                      + {modelo.itens.length - 3} itens...
                    </div>
                  )}
                </div>
              </CardContent>
              <CardFooter className="flex justify-between border-t pt-4">
                 <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => handleDelete(modelo)}>
                  <Trash2 className="h-4 w-4 mr-2" />
                  Apagar
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/liturgia/modelos/${modelo.id}/editar`}>
                    <Edit className="h-4 w-4 mr-2" />
                    Editar
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
