'use client';

import { FormEvent, Suspense, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { nomePapel, Papel, PAPEIS } from '@/lib/acessos';
import { cn } from '@/lib/utils';
import { useAuth } from '@/components/auth-provider';
import { useChurch } from '@/components/church-provider';
import { useConfirmar } from '@/components/confirm-provider';
import { OPCAO, OPCAO_LIGADA } from '@/components/culto/pergunta-hino';
import { avisoErro, avisoFeito, BOTAO, CAMPO } from '@/components/escala/estilo';
import { Caixa, Fechar, LinhaMudar, PAGINA, Pergunta, PRINCIPAL, Voltar } from '@/components/simples/pecas';
import { useVista } from '@/components/simples/vista';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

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

function EditarAcesso({ conta, igrejaId, local, funcoes, onGuardado }: {
  conta: Conta;
  igrejaId: number;
  local: string;
  funcoes: FuncaoResumo[];
  onGuardado: () => void;
}) {
  const confirmar = useConfirmar();
  const [nome, setNome] = useState(conta.nome ?? '');
  const [papel, setPapel] = useState<Papel | ''>(conta.papel ?? '');
  const [escolhidas, setEscolhidas] = useState<number[]>(conta.funcoes);
  const [aGuardar, setAGuardar] = useState(false);
  const [erro, setErro] = useState('');

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!papel) return setErro('Falta escolher o que a pessoa pode fazer.');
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
    avisoFeito('Acesso guardado.');
    onGuardado();
  };

  const tirar = async () => {
    if (!await confirmar({
      titulo: `Tirar o acesso a ${conta.nome || conta.email}?`,
      descricao: `Deixa de poder entrar na igreja de ${local}. A conta não é apagada e podes voltar a dar acesso.`,
      confirmar: 'Tirar acesso',
      destrutivo: true,
    })) return;
    const { error } = await supabase.rpc('liturgia_tirar_acesso', { p_igreja_id: igrejaId, p_user_id: conta.user_id });
    if (error) return avisoErro(textoErro(error, 'Não foi possível tirar o acesso. Tenta outra vez.'));
    avisoFeito('Acesso retirado.');
    onGuardado();
  };

  return (
    <>
      <form onSubmit={guardar} className="space-y-6">
        <Pergunta id="nome-acesso" titulo="Nome">
          <Input id="nome-acesso" value={nome} maxLength={120} autoComplete="off" onChange={e => setNome(e.target.value)} placeholder="Como aparece no Início" className={CAMPO} />
        </Pergunta>
        <fieldset className="space-y-3">
          <legend className="mb-2 font-bold">O que pode fazer?</legend>
          {PAPEIS.map(p => (
            <label key={p.valor} className={cn(OPCAO, 'text-lg', papel === p.valor && OPCAO_LIGADA)}>
              <input type="radio" name="papel" className="size-6 shrink-0 accent-primary" checked={papel === p.valor} onChange={() => setPapel(p.valor)} />
              <span className="min-w-0 flex-1 basis-40">
                <b className="block">{p.nome}</b>
                <span className="block text-muted-foreground">{p.descricao}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {papel === 'responsavel' && (
          <fieldset>
            <legend className="mb-2 font-bold">De que funções?</legend>
            {funcoes.length === 0 && <p>Esta igreja ainda não tem funções. Cria-as primeiro em Definições, Funções.</p>}
            {funcoes.map(f => (
              <Caixa key={f.id} titulo={f.nome} ligada={escolhidas.includes(f.id)}
                onMudar={sim => setEscolhidas(ids => (sim ? [...ids, f.id] : ids.filter(id => id !== f.id)))} />
            ))}
          </fieldset>
        )}
        {erro && <p role="alert" className="font-bold text-destructive">{erro}</p>}
        <Button type="submit" className={PRINCIPAL} disabled={aGuardar}>{aGuardar ? 'A guardar…' : 'Guardar'}</Button>
      </form>
      {conta.papel && (
        <div className="mt-12 border-t pt-6">
          <Button variant="outline" className={cn(BOTAO, 'border-destructive text-destructive hover:text-destructive')} onClick={tirar}>Tirar acesso</Button>
        </div>
      )}
    </>
  );
}

function Acessos() {
  const { utilizador, recarregar: recarregarOsMeus } = useAuth();
  const { selectedChurchId, selectedChurch } = useChurch();
  const { ver, abrir, fechar, titulo } = useVista();
  const [dados, setDados] = useState<{ igrejaId: number; contas: Conta[]; funcoes: FuncaoResumo[]; erro: boolean } | null>(null);
  const [versao, setVersao] = useState(0);
  /** Found by email: has an account, but nothing in this church yet. */
  const [encontrada, setEncontrada] = useState<Conta | null>(null);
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
    fechar();
    setVersao(v => v + 1);
    if (userId === utilizador?.id) recarregarOsMeus();
  };

  const procurar = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedChurchId) return;
    const procurado = email.trim();
    setAProcurar(true);
    const { data, error } = await supabase.rpc('liturgia_procurar_conta', { p_igreja_id: selectedChurchId, p_email: procurado });
    setAProcurar(false);
    if (error) {
      avisoErro(textoErro(error, 'Não foi possível procurar. Tenta outra vez.'));
      return;
    }
    if (!data) {
      avisoErro('Não há nenhuma conta com este email. Primeiro é preciso convidar a pessoa.');
      return;
    }
    setEmail('');
    setEncontrada({ user_id: data as string, email: procurado, nome: null, papel: null, funcoes: [] });
    abrir(data as string);
  };

  const nomeFuncao = (id: number) => atuais?.funcoes.find(f => f.id === id)?.nome ?? '?';

  const aberta = ver ? atuais?.contas.find(c => c.user_id === ver) ?? (encontrada?.user_id === ver ? encontrada : null) : null;
  if (aberta && atuais && selectedChurchId) {
    return (
      <div className={`${PAGINA} space-y-6`}>
        <div className="space-y-1">
          <Fechar onClick={fechar}>Voltar aos acessos</Fechar>
          <h1 ref={titulo} tabIndex={-1} className="text-3xl font-bold break-words outline-none">{aberta.nome || (aberta.papel ? 'Mudar acesso' : 'Dar acesso')}</h1>
          <p className="break-words text-muted-foreground">{aberta.email}</p>
        </div>
        <EditarAcesso key={aberta.user_id} conta={aberta} igrejaId={selectedChurchId} local={selectedChurch?.local ?? ''} funcoes={atuais.funcoes}
          onGuardado={() => aposMudar(aberta.user_id)} />
      </div>
    );
  }

  const comAcesso = atuais?.contas.filter(c => c.papel) ?? [];
  const semAcesso = atuais?.contas.filter(c => !c.papel) ?? [];

  return (
    <div className={`${PAGINA} space-y-8`}>
      <div className="space-y-1">
        <Voltar href="/definicoes">Voltar às definições</Voltar>
        <h1 ref={titulo} tabIndex={-1} className="text-3xl font-bold outline-none">Acessos</h1>
        <p className="text-muted-foreground">Quem pode entrar{selectedChurch && ` na igreja de ${selectedChurch.local}`} e o que pode fazer.</p>
      </div>

      {!atuais ? (
        <div className="flex justify-center py-10"><Loader2 className="size-8 animate-spin text-muted-foreground" aria-label="A carregar" /></div>
      ) : atuais.erro ? (
        <div className="space-y-4 text-center">
          <p>Não foi possível carregar os acessos. Verifica a ligação à internet.</p>
          <Button className={BOTAO} onClick={() => setVersao(v => v + 1)}>Tentar outra vez</Button>
        </div>
      ) : (
        <>
          {semAcesso.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-2xl font-bold">À espera de acesso</h2>
              <ul className="divide-y border-y">
                {semAcesso.map(c => (
                  <li key={c.user_id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                    <b className="min-w-0 flex-1 basis-40 break-words">{c.nome || c.email}</b>
                    <Button className={BOTAO} aria-label={`Dar acesso a ${c.nome || c.email}`} onClick={() => abrir(c.user_id)}>Dar acesso</Button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-2xl font-bold">Com acesso</h2>
            <ul className="divide-y border-y">
              {comAcesso.map(c => (
                <li key={c.user_id}>
                  <LinhaMudar titulo={`${c.nome || c.email}${c.user_id === utilizador?.id ? ' (tu)' : ''}`} onClick={() => abrir(c.user_id)}>
                    {nomePapel(c.papel!)}{c.papel === 'responsavel' && `: ${c.funcoes.map(nomeFuncao).join(', ')}`}
                  </LinhaMudar>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-2xl font-bold">Dar acesso a outra pessoa</h2>
            <p>Se já entra noutra igreja, escreve o email dela. Se ainda não tem conta, é preciso convidá-la no Supabase.</p>
            <form onSubmit={procurar} className="space-y-3">
              <Pergunta id="procurar-email" titulo="Email">
                <Input id="procurar-email" type="email" required autoComplete="off" value={email} onChange={e => setEmail(e.target.value)} className={CAMPO} />
              </Pergunta>
              <Button type="submit" variant="outline" className={BOTAO} disabled={aProcurar}>{aProcurar ? 'A procurar…' : 'Procurar'}</Button>
            </form>
          </section>
        </>
      )}
    </div>
  );
}

export default function AcessosPage() {
  return <Suspense><Acessos /></Suspense>;
}
