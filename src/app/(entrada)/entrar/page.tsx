'use client';

import { FormEvent, Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { destinoSeguro, mensagemErroAuth } from '@/lib/acessos';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function EntrarForm() {
  const router = useRouter();
  const destino = destinoSeguro(useSearchParams().get('seguinte'));
  const [email, setEmail] = useState('');
  const [palavraPasse, setPalavraPasse] = useState('');
  const [aEntrar, setAEntrar] = useState(false);
  const [erro, setErro] = useState('');

  // Already signed in (old bookmark, back button): go straight on.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { if (data.session) router.replace(destino); });
  }, [router, destino]);

  const entrar = async (e: FormEvent) => {
    e.preventDefault();
    setAEntrar(true);
    setErro('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: palavraPasse });
    if (error) {
      setErro(mensagemErroAuth(error));
      setAEntrar(false);
      return;
    }
    router.replace(destino);
  };

  return (
    <Card>
      <CardHeader><CardTitle className="text-xl">Entrar</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={entrar} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" autoComplete="username" required autoFocus value={email} onChange={e => setEmail(e.target.value)} className="h-11 text-base" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="palavra-passe">Palavra-passe</Label>
            <Input id="palavra-passe" type="password" autoComplete="current-password" required value={palavraPasse} onChange={e => setPalavraPasse(e.target.value)} className="h-11 text-base" />
          </div>
          {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
          <Button type="submit" className="h-11 w-full text-base" disabled={aEntrar}>
            {aEntrar && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Entrar
          </Button>
          <p className="text-center text-sm">
            <Link href="/definir-palavra-passe" className="text-muted-foreground underline hover:text-foreground">Esqueci-me da palavra-passe</Link>
          </p>
          <p className="text-center text-sm">
            <Link href="/entrar/ajuda" className="text-muted-foreground underline hover:text-foreground">Não consigo entrar</Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}

export default function EntrarPage() {
  return <Suspense><EntrarForm /></Suspense>;
}
