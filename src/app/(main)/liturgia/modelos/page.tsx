'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { LiturgiaModelo } from '@/types/database';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Plus, Edit, Trash2, Calendar } from 'lucide-react';

import { useChurch } from '@/components/church-provider';

export default function LiturgiaModelosPage() {
  const [modelos, setModelos] = useState<LiturgiaModelo[]>([]);
  const [loading, setLoading] = useState(true);
  const { selectedChurchId } = useChurch();

  useEffect(() => {
    if (selectedChurchId) {
        fetchModelos();
    }
  }, [selectedChurchId]);

  const fetchModelos = async () => {
    if (!selectedChurchId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('dbLiturgiaModelos')
        .select('*')
        .eq('igreja_id', selectedChurchId)
        .order('nome');
      
      if (error) throw error;
      setModelos(data || []);
    } catch (error) {
      console.error('Error fetching models:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Tem certeza que deseja apagar este modelo?')) return;
    
    try {
      const { error } = await supabase
        .from('dbLiturgiaModelos')
        .delete()
        .eq('id', id);
        
      if (error) throw error;
      fetchModelos();
    } catch (error) {
      console.error('Error deleting model:', error);
      alert('Erro ao apagar modelo');
    }
  };

  return (
    <div className="container mx-auto py-10 px-4">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Modelos de Liturgia</h1>
          <p className="text-muted-foreground mt-2">
            Gerencie os modelos base para os cultos e eventos.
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
        <div className="text-center py-10">Carregando modelos...</div>
      ) : modelos.length === 0 ? (
        <div className="text-center py-20 border rounded-lg bg-muted/20">
          <Calendar className="mx-auto h-12 w-12 text-muted-foreground/50 mb-4" />
          <h3 className="text-lg font-medium">Nenhum modelo encontrado</h3>
          <p className="text-muted-foreground mb-6">Crie um modelo para começar a agendar os cultos.</p>
          <Button asChild variant="outline">
            <Link href="/liturgia/modelos/criar">Criar Primeiro Modelo</Link>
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
                 <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => handleDelete(modelo.id)}>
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
