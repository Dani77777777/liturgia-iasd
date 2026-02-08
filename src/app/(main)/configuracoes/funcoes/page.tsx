'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Funcao } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Pencil, Trash2, Plus, Loader2 } from 'lucide-react';
import { useChurch } from '@/components/church-provider';

export default function FunctionsPage() {
  const { selectedChurchId } = useChurch();
  const [funcoes, setFuncoes] = useState<Funcao[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  
  // Form State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [cor, setCor] = useState('gray');
  const [permiteExterno, setPermiteExterno] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (selectedChurchId) {
      fetchFuncoes();
    }
  }, [selectedChurchId]);

  const fetchFuncoes = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('dbFuncoes')
      .select('*')
      .eq('igreja_id', selectedChurchId)
      .order('nome');
    
    if (error) {
      console.error('Error fetching functions:', error);
    } else {
      setFuncoes(data || []);
    }
    setLoading(false);
  };

  const handleOpen = (funcao?: Funcao) => {
    if (funcao) {
      setEditingId(funcao.id);
      setNome(funcao.nome);
      setDescricao(funcao.descricao || '');
      setCor(funcao.cor || 'gray');
      setPermiteExterno(funcao.permite_externo || false);
    } else {
      setEditingId(null);
      setNome('');
      setDescricao('');
      setCor('gray');
      setPermiteExterno(false);
    }
    setOpen(true);
  };

  const handleSave = async () => {
    if (!nome.trim() || !selectedChurchId) return;

    setSaving(true);
    const payload = {
      nome,
      descricao,
      cor,
      permite_externo: permiteExterno,
      igreja_id: selectedChurchId
    };

    let error;
    if (editingId) {
      const { error: updateError } = await supabase
        .from('dbFuncoes')
        .update(payload)
        .eq('id', editingId);
      error = updateError;
    } else {
      const { error: insertError } = await supabase
        .from('dbFuncoes')
        .insert([payload]);
      error = insertError;
    }

    setSaving(false);

    if (error) {
      console.error('Error saving function:', error);
      alert('Erro ao salvar função.');
    } else {
      setOpen(false);
      fetchFuncoes();
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Tem certeza que deseja excluir esta função?')) return;

    const { error } = await supabase
      .from('dbFuncoes')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting function:', error);
      alert('Erro ao excluir. Verifique se não está em uso em alguma escala/modelo.');
    } else {
      fetchFuncoes();
    }
  };

  return (
    <div className="container mx-auto py-10 space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Funções e Cargos</h1>
          <p className="text-muted-foreground">Gerencie as funções disponíveis para as escalas (ex: Pregador, Diácono, Som).</p>
        </div>
        <Button onClick={() => handleOpen()}>
          <Plus className="mr-2 h-4 w-4" /> Nova Função
        </Button>
      </div>

      <div className="border rounded-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Descrição</TableHead>
              <TableHead>Cor</TableHead>
              <TableHead>Permite Externo?</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : funcoes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-10 text-muted-foreground">
                  Nenhuma função cadastrada.
                </TableCell>
              </TableRow>
            ) : (
              funcoes.map((funcao) => (
                <TableRow key={funcao.id}>
                  <TableCell className="font-medium">{funcao.nome}</TableCell>
                  <TableCell>{funcao.descricao}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                        <div className="w-4 h-4 rounded-full border" style={{ backgroundColor: funcao.cor }}></div>
                        <span className="text-xs text-muted-foreground">{funcao.cor}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {funcao.permite_externo ? (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                            Sim
                        </span>
                    ) : (
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400">
                            Não
                        </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => handleOpen(funcao)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDelete(funcao.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingId ? 'Editar Função' : 'Nova Função'}</DialogTitle>
            <DialogDescription>
              Defina os detalhes da função para uso nas escalas.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="nome">Nome</Label>
              <Input id="nome" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Pregador" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="descricao">Descrição (Opcional)</Label>
              <Input id="descricao" value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex: Responsável pela mensagem" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="cor">Cor (CSS ou Hex)</Label>
              <div className="flex gap-2">
                  <Input id="cor" value={cor} onChange={(e) => setCor(e.target.value)} placeholder="#000000" className="flex-1" />
                  <div className="w-10 h-10 rounded border" style={{ backgroundColor: cor }}></div>
              </div>
            </div>
            <div className="flex items-center space-x-2">
                <Switch id="permite-externo" checked={permiteExterno} onCheckedChange={setPermiteExterno} />
                <div className="grid gap-1.5 leading-none">
                    <Label htmlFor="permite-externo">Permitir pessoas externas?</Label>
                    <p className="text-sm text-muted-foreground">
                        Se ativado, permite digitar nomes manualmente na escala (não precisa ser membro cadastrado).
                    </p>
                </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
