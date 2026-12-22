'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { nomePapel, Papel, PAPEIS } from '@/lib/acessos';
import { useAuth } from '@/components/auth-provider';
import { useChurch } from '@/components/church-provider';
import { useConfirmar } from '@/components/confirm-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

/** A row of the liturgia_contas() function: null `papel` = no access yet. */
interface Conta {
  user_id: string;
  email: string;
  nome: string | null;
  papel: Papel | null;
  funcoes: number[];
}

interface FuncaoResumo {
  id: number;
  nome: string;
}

/** The database explains refusals (e.g. the last administrator) in Portuguese; other errors get a plain text. */
const textoErro = (error: { code?: string; message: string }, padrao: string) =>
  error.code === 'P0001' || (error.code === '42501' && error.message.startsWith('Só ')) ? error.message : padrao;

function EditarAcesso({ conta, igrejaId, funcoes, onFechar, onGuardado }: {
  conta: Conta;
  igrejaId: number;
  funcoes: FuncaoResumo[];
  onFechar: () => void;
  onGuardado: () => void;
}) {
  const [nome, setNome] = useState(conta.nome ?? '');
  const [papel, setPapel] = useState<Papel | ''>(conta.papel ?? '');
  const [escolhidas, setEscolhidas] = useState<number[]>(conta.funcoes);
  const [aGuardar, setAGuardar] = useState(false);
  const [erro, setErro] = useState('');

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!papel) return setErro('Escolhe um papel.');
    if (papel === 'responsavel' && escolhidas.length === 0) return setErro('Escolhe pelo menos uma função.');
    setAGuardar(true);
    setErro('');
    const { error } = await supabase.rpc('liturgia_guardar_acesso', {
      p_igreja_id: igrejaId,
      p_user_id: conta.user_id,
      p_papel: papel,
      p_nome: nome.trim() || null,
      p_funcoes: papel === 'responsavel' ? escolhidas : [],
    });
    setAGuardar(false);
    if (error) return setErro(textoErro(error, 'Não foi possível guardar. Tenta outra vez.'));
    toast.success('Acesso guardado.');
    onGuardado();
  };

  return (
    <Dialog open onOpenChange={(aberto) => { if (!aberto) onFechar(); }}>
      <DialogContent>
        <form onSubmit={guardar} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{conta.papel ? 'Mudar acesso' : 'Dar acesso'}</DialogTitle>
            <DialogDescription>{conta.email}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="nome-acesso">Nome</Label>
            <Input id="nome-acesso" value={nome} maxLength={120} onChange={e => setNome(e.target.value)} placeholder="Como aparece no topo do site" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="papel-acesso">Papel</Label>
            <Select value={papel} onValueChange={v => setPapel(v as Papel)}>
              <SelectTrigger id="papel-acesso" className="w-full"><SelectValue placeholder="Escolher papel" /></SelectTrigger>
              <SelectContent>
                {PAPEIS.map(p => <SelectItem key={p.valor} value={p.valor}>{p.nome}</SelectItem>)}
              </SelectContent>
            </Select>
            {papel && <p className="text-sm text-muted-foreground">{PAPEIS.find(p => p.valor === papel)?.descricao}</p>}
          </div>
          {papel === 'responsavel' && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Funções</legend>
              {funcoes.length === 0 && <p className="text-sm text-muted-foreground">Esta igreja ainda não tem funções. Cria-as primeiro na página Funções.</p>}
              <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                {funcoes.map(f => (
                  <label key={f.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-primary"
                      checked={escolhidas.includes(f.id)}
                      onChange={e => setEscolhidas(ids => (e.target.checked ? [...ids, f.id] : ids.filter(id => id !== f.id)))}
                    />
                    {f.nome}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onFechar}>Cancelar</Button>
            <Button type="submit" disabled={aGuardar}>
              {aGuardar && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Guardar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function AcessosPage() {
  const { utilizador, recarregar: recarregarOsMeus } = useAuth();
  const { selectedChurchId, selectedChurch } = useChurch();
  const confirmar = useConfirmar();
  const [dados, setDados] = useState<{ igrejaId: number; contas: Conta[]; funcoes: FuncaoResumo[]; erro: boolean } | null>(null);
  const [versao, setVersao] = useState(0);
  const [aEditar, setAEditar] = useState<Conta | null>(null);
  const [email, setEmail] = useState('');
  const [aProcurar, setAProcurar] = useState(false);

  useEffect(() => {
    if (!selectedChurchId) return;
    let ativo = true;
    (async () => {
      const [c, f] = await Promise.all([
        supabase.rpc('liturgia_contas', { p_igreja_id: selectedChurchId }),
        supabase.from('dbFuncoes').select('id, nome').eq('igreja_id', selectedChurchId).order('nome'),
      ]);
      if (!ativo) return;
      const erro = c.error ?? f.error;
      if (erro) console.error('Erro ao carregar os acessos:', erro.message);
      setDados({ igrejaId: selectedChurchId, contas: (c.data as Conta[]) ?? [], funcoes: f.data ?? [], erro: !!erro });
    })();
    return () => { ativo = false; };
  }, [selectedChurchId, versao]);

  // Never show another church's accounts while the new list loads.
  const atuais = dados?.igrejaId === selectedChurchId ? dados : null;

  const aposMudar = (userId: string) => {
    setAEditar(null);
    setVersao(v => v + 1);
    if (userId === utilizador?.id) recarregarOsMeus();
  };

  const tirar = async (conta: Conta) => {
    if (!selectedChurchId) return;
    const ok = await confirmar({
      titulo: `Tirar o acesso a ${conta.nome || conta.email}?`,
      descricao: `Deixa de poder entrar na igreja de ${selectedChurch?.local}. A conta não é apagada e podes voltar a dar acesso.`,
      confirmar: 'Tirar acesso',
      destrutivo: true,
    });
    if (!ok) return;
    const { error } = await supabase.rpc('liturgia_tirar_acesso', { p_igreja_id: selectedChurchId, p_user_id: conta.user_id });
    if (error) {
      toast.error(textoErro(error, 'Não foi possível tirar o acesso. Tenta outra vez.'));
      return;
    }
    toast.success('Acesso retirado.');
    aposMudar(conta.user_id);
  };

  const procurar = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedChurchId) return;
    const procurado = email.trim();
    setAProcurar(true);
    const { data, error } = await supabase.rpc('liturgia_procurar_conta', { p_igreja_id: selectedChurchId, p_email: procurado });
    setAProcurar(false);
    if (error) {
      toast.error(textoErro(error, 'Não foi possível procurar. Tenta outra vez.'));
      return;
    }
    if (!data) {
      toast.error('Não há nenhuma conta com este email. Primeiro é preciso convidar a pessoa no Supabase.');
      return;
    }
    setEmail('');
    setAEditar(atuais?.contas.find(c => c.user_id === data) ?? { user_id: data as string, email: procurado, nome: null, papel: null, funcoes: [] });
  };

  const nomeFuncao = (id: number) => atuais?.funcoes.find(f => f.id === id)?.nome ?? '?';

  const lista = (contas: Conta[]) => (
    <div className="grid gap-3">
      {contas.map(c => (
        <Card key={c.user_id} className="py-0">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              <p className="font-semibold truncate">
                {c.nome || c.email}
                {c.user_id === utilizador?.id && <span className="ml-2 text-sm font-normal text-muted-foreground">(tu)</span>}
              </p>
              {c.nome && <p className="text-sm text-muted-foreground truncate">{c.email}</p>}
              {c.papel && (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Badge variant="secondary">{nomePapel(c.papel)}</Badge>
                  {c.papel === 'responsavel' && c.funcoes.map(nomeFuncao).join(', ')}
                </div>
              )}
            </div>
            <div className="flex shrink-0 gap-2">
              <Button variant={c.papel ? 'outline' : 'default'} onClick={() => setAEditar(c)}>{c.papel ? 'Mudar' : 'Dar acesso'}</Button>
              {c.papel && <Button variant="ghost" className="text-destructive" onClick={() => tirar(c)}>Tirar acesso</Button>}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );

  const comAcesso = atuais?.contas.filter(c => c.papel) ?? [];
  const semAcesso = atuais?.contas.filter(c => !c.papel) ?? [];

  return (
    <div className="container mx-auto max-w-4xl py-10 px-4 space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Acessos</h1>
        <p className="text-muted-foreground">
          {selectedChurch ? `Quem pode mudar dados na igreja de ${selectedChurch.local}. ` : ''}As contas novas criam-se por convite, no Supabase.
        </p>
      </div>

      {!atuais ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="A carregar" /></div>
      ) : atuais.erro ? (
        <div className="space-y-4 py-10 text-center">
          <p>Não foi possível carregar os acessos. Verifica a ligação à internet.</p>
          <Button onClick={() => setVersao(v => v + 1)}>Tentar outra vez</Button>
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-xl font-bold">Com acesso</h2>
            {lista(comAcesso)}
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-bold">Contas sem acesso</h2>
            {semAcesso.length > 0 ? lista(semAcesso) : <p className="text-muted-foreground">Nenhuma conta à espera de acesso.</p>}
          </section>

          <form onSubmit={procurar} className="space-y-2">
            <Label htmlFor="procurar-email">A pessoa já tem acesso noutra igreja? Escreve o email dela.</Label>
            <div className="flex max-w-xl gap-2">
              <Input id="procurar-email" type="email" required value={email} onChange={e => setEmail(e.target.value)} />
              <Button type="submit" variant="outline" disabled={aProcurar}>
                {aProcurar ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Search className="mr-2 h-4 w-4" />}
                Procurar
              </Button>
            </div>
          </form>
        </>
      )}

      {aEditar && selectedChurchId && atuais && (
        <EditarAcesso
          key={aEditar.user_id}
          conta={aEditar}
          igrejaId={selectedChurchId}
          funcoes={atuais.funcoes}
          onFechar={() => setAEditar(null)}
          onGuardado={() => aposMudar(aEditar.user_id)}
        />
      )}
    </div>
  );
}
