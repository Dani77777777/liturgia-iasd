'use client';

import { FormEvent, Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { ligacaoDoEmail, limparLigacaoDoEmail, supabase } from '@/lib/supabase';
import { mensagemErroAuth } from '@/lib/acessos';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const MINIMO = 8;

/** Asks for a new recovery email. */
function PedirEmail({ aviso }: { aviso: string }) {
  const [email, setEmail] = useState('');
  const [aEnviar, setAEnviar] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState(aviso);

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setAEnviar(true);
    setErro('');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/definir-palavra-passe`,
    });
    setAEnviar(false);
    if (error) setErro(mensagemErroAuth(error));
    else setEnviado(true);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Recuperar a palavra-passe</CardTitle>
        <CardDescription>
          {enviado
            ? `Se houver uma conta com o email ${email.trim()}, vais receber uma mensagem com uma ligação. Vê também no lixo.`
            : 'Escreve o teu email para receberes uma ligação e escolheres outra palavra-passe.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={enviar} className="space-y-4">
          {!enviado && (
            <>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} className="h-11 text-base" />
              </div>
              {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
              <Button type="submit" className="h-11 w-full text-base" disabled={aEnviar}>
                {aEnviar && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Enviar
              </Button>
            </>
          )}
          <p className="text-center text-sm">
            <Link href="/entrar" className="text-muted-foreground underline hover:text-foreground">Voltar a Entrar</Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}

function DefinirForm() {
  const router = useRouter();
  const params = useSearchParams();
  const codigo = params.get('token_hash');
  const tipo = params.get('type') === 'invite' ? 'invite' : 'recovery';

  /** null while checking; '' = signed in without a known email. */
  const [conta, setConta] = useState<{ email: string } | 'nenhuma' | null>(null);
  const [aviso, setAviso] = useState('');
  const [nova, setNova] = useState('');
  const [repetida, setRepetida] = useState('');
  const [aGuardar, setAGuardar] = useState(false);
  const [erro, setErro] = useState('');
  /** The email's code works only once; don't send it again after a weak password. */
  const codigoUsado = useRef(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (ligacaoDoEmail.erro) setAviso(mensagemErroAuth({ code: 'otp_expired' }));
      setConta(data.session && !ligacaoDoEmail.erro ? { email: data.session.user.email ?? '' } : 'nenhuma');
      limparLigacaoDoEmail();
    });
  }, []);

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (nova.length < MINIMO) return setErro(`A palavra-passe tem de ter pelo menos ${MINIMO} caracteres.`);
    if (nova !== repetida) return setErro('As duas palavras-passe não são iguais.');
    setAGuardar(true);
    setErro('');
    try {
      // The code is only spent here: email programs that open links by themselves don't waste it.
      if (codigo && !codigoUsado.current) {
        const { error } = await supabase.auth.verifyOtp({ token_hash: codigo, type: tipo });
        if (error) {
          if (error.code === 'otp_expired') {
            setAviso(mensagemErroAuth(error));
            setConta('nenhuma');
            router.replace('/definir-palavra-passe');
          } else setErro(mensagemErroAuth(error));
          return;
        }
        codigoUsado.current = true;
      }
      const { error } = await supabase.auth.updateUser({ password: nova });
      if (error) return setErro(mensagemErroAuth(error));
      toast.success('Palavra-passe guardada.');
      router.replace('/');
    } finally {
      setAGuardar(false);
    }
  };

  if (!conta) return <div className="flex justify-center py-10"><Loader2 className="h-8 w-8 animate-spin" aria-label="A carregar" /></div>;
  if (!codigo && conta === 'nenhuma') return <PedirEmail aviso={aviso} />;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Escolher a palavra-passe</CardTitle>
        <CardDescription>
          {!codigo && conta !== 'nenhuma' && conta.email ? `Conta: ${conta.email}. ` : ''}Pelo menos {MINIMO} caracteres.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={guardar} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="nova">Nova palavra-passe</Label>
            <Input id="nova" type="password" autoComplete="new-password" required value={nova} onChange={e => setNova(e.target.value)} className="h-11 text-base" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="repetida">Repetir a palavra-passe</Label>
            <Input id="repetida" type="password" autoComplete="new-password" required value={repetida} onChange={e => setRepetida(e.target.value)} className="h-11 text-base" />
          </div>
          {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
          <Button type="submit" className="h-11 w-full text-base" disabled={aGuardar}>
            {aGuardar && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Guardar e entrar
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function DefinirPalavraPassePage() {
  return <Suspense><DefinirForm /></Suspense>;
}
