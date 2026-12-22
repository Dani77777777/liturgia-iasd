'use client';

import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Pencil, Trash2, Plus, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Funcao } from '@/types/database';
import { faltaMigracao } from '@/lib/acoes';
import { ordenarFuncoes } from '@/lib/escala-geral';
import { useChurch } from '@/components/church-provider';
import { useConfirmar } from '@/components/confirm-provider';
import { ColorPicker } from '@/components/color-picker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';

export default function FunctionsPage() {
  const { selectedChurchId } = useChurch();
  const confirmar = useConfirmar();
  const [funcoes, setFuncoes] = useState<Funcao[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  // Form state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [cor, setCor] = useState('#6b7280');
  const [permiteExterno, setPermiteExterno] = useState(false);
  const [naEscala, setNaEscala] = useState(true);
  const [ordem, setOrdem] = useState('0');
  const [minimo, setMinimo] = useState('1');
  const [nomeMensagem, setNomeMensagem] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchFuncoes = async () => {
    if (!selectedChurchId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('dbFuncoes')
      .select('*')
      .eq('igreja_id', selectedChurchId)
      .order('nome');

    if (error) toast.error('Erro ao carregar as funções.');
    else setFuncoes(ordenarFuncoes(data || []));
    setLoading(false);
  };

  useEffect(() => {
    fetchFuncoes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChurchId]);

  const handleOpen = (funcao?: Funcao) => {
    setEditingId(funcao?.id ?? null);
    setNome(funcao?.nome ?? '');
    setDescricao(funcao?.descricao ?? '');
    setCor(funcao?.cor || '#6b7280');
    setPermiteExterno(funcao?.permite_externo ?? false);
    setNaEscala(funcao?.na_escala ?? true);
    setOrdem(String(funcao?.ordem ?? Math.max(0, ...funcoes.map(f => f.ordem ?? 0)) + 1));
    setMinimo(String(funcao?.minimo ?? 1));
    setNomeMensagem(funcao?.nome_mensagem ?? '');
    setOpen(true);
  };

  const handleSave = async () => {
    if (!nome.trim() || !selectedChurchId) return;

    setSaving(true);
    const payload = {
      nome: nome.trim(),
      descricao,
      cor,
      permite_externo: permiteExterno,
      igreja_id: selectedChurchId
    };

    const escala = {
      na_escala: naEscala,
      ordem: parseInt(ordem) || 0,
      minimo: Math.min(20, Math.max(1, parseInt(minimo) || 1)),
      nome_mensagem: nomeMensagem.trim() || null,
    };
    const gravar = (dados: Partial<Funcao>) => editingId
      ? supabase.from('dbFuncoes').update(dados).eq('id', editingId)
      : supabase.from('dbFuncoes').insert([dados]);

    let { error } = await gravar({ ...payload, ...escala });
    // Before the general schedule migration those columns don't exist
    if (faltaMigracao(error)) ({ error } = await gravar(payload));

    setSaving(false);

    if (error) {
      console.error('Error saving function:', error);
      toast.error('Erro ao guardar a função.');
    } else {
      toast.success('Função guardada.');
      setOpen(false);
      fetchFuncoes();
    }
  };

  const handleDelete = async (funcao: Funcao) => {
    const ok = await confirmar({
      titulo: `Apagar a função "${funcao.nome}"?`,
      descricao: 'Não é possível apagar funções que estejam a ser usadas em modelos ou escalas.',
      confirmar: 'Apagar',
      destrutivo: true,
    });
    if (!ok) return;

    const { error } = await supabase.from('dbFuncoes').delete().eq('id', funcao.id);
    if (error) {
      console.error('Error deleting function:', error);
      toast.error('Não foi possível apagar. Verifique se não está a ser usada em alguma escala ou modelo.');
    } else {
      fetchFuncoes();
    }
  };

  return (
    <div className="container mx-auto py-10 px-4 space-y-8">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Funções e cargos</h1>
          <p className="text-muted-foreground">Funções disponíveis para as escalas (ex: Pregador, Diácono, Som).</p>
        </div>
        <Button onClick={() => handleOpen()}>
          <Plus className="mr-2 h-4 w-4" /> Nova função
        </Button>
      </div>

      <div className="border rounded-md">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead className="hidden sm:table-cell">Descrição</TableHead>
              <TableHead>Cor</TableHead>
              <TableHead>Externos?</TableHead>
              <TableHead>Na escala geral</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-10">
                  <Loader2 className="h-6 w-6 animate-spin mx-auto" />
                </TableCell>
              </TableRow>
            ) : funcoes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-10 text-muted-foreground">
                  Nenhuma função registada.
                </TableCell>
              </TableRow>
            ) : (
              funcoes.map((funcao) => (
                <TableRow key={funcao.id}>
                  <TableCell className="font-medium">{funcao.nome}</TableCell>
                  <TableCell className="hidden sm:table-cell">{funcao.descricao}</TableCell>
                  <TableCell>
                    <div className="w-5 h-5 rounded-full border" style={{ backgroundColor: funcao.cor }} title={funcao.cor}></div>
                  </TableCell>
                  <TableCell>
                    {funcao.permite_externo ? (
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">Sim</span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">Não</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {funcao.na_escala === false ? 'Não' : funcao.na_escala ? `${funcao.minimo} por culto` : '—'}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Button variant="ghost" size="icon" onClick={() => handleOpen(funcao)} title="Editar">
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="text-destructive" onClick={() => handleDelete(funcao)} title="Apagar">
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
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? 'Editar função' : 'Nova função'}</DialogTitle>
            <DialogDescription>Detalhes da função para usar nas escalas.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="nome">Nome</Label>
              <Input id="nome" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Pregador" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="descricao">Descrição (opcional)</Label>
              <Input id="descricao" value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex: Responsável pela mensagem" />
            </div>
            <div className="grid gap-2">
              <Label>Cor</Label>
              <ColorPicker value={cor} onChange={setCor} />
            </div>
            <div className="flex items-center space-x-2">
              <Switch id="permite-externo" checked={permiteExterno} onCheckedChange={setPermiteExterno} />
              <div className="grid gap-1.5 leading-none">
                <Label htmlFor="permite-externo">Permitir pessoas externas?</Label>
                <p className="text-sm text-muted-foreground">
                  Se ativado, pode escrever o nome de alguém que não é membro registado.
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2 border-t pt-4">
              <Switch id="na-escala" checked={naEscala} onCheckedChange={setNaEscala} />
              <div className="grid gap-1.5 leading-none">
                <Label htmlFor="na-escala">Aparece na escala geral?</Label>
                <p className="text-sm text-muted-foreground">Na página Escala e nos avisos por WhatsApp.</p>
              </div>
            </div>
            {naEscala && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="minimo">Pessoas por culto</Label>
                    <Input id="minimo" type="number" min={1} max={20} value={minimo} onChange={(e) => setMinimo(e.target.value)} />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="ordem">Ordem na escala</Label>
                    <Input id="ordem" type="number" value={ordem} onChange={(e) => setOrdem(e.target.value)} />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="nome-mensagem">Nome nas mensagens (opcional)</Label>
                  <Input id="nome-mensagem" maxLength={60} value={nomeMensagem} onChange={(e) => setNomeMensagem(e.target.value)} placeholder={nome || 'Ex: Diaconato'} />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving || !nome.trim()}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
