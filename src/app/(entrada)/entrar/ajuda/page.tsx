import Link from 'next/link';
import { Passos } from '@/components/ajuda/passos';
import { PASSOS_ENTRAR } from '@/components/ajuda/temas';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

/** Same answer as in "Ajuda", for who is still outside. */
export default function NaoConsigoEntrarPage() {
  return (
    <Card>
      <CardHeader><CardTitle className="text-2xl"><h1>Não consigo entrar</h1></CardTitle></CardHeader>
      <CardContent className="space-y-6">
        <Passos passos={PASSOS_ENTRAR} />
        <p className="border-t pt-4 text-lg">Ainda não dá? Fala com quem te convidou para este site.</p>
        <Button asChild className="h-auto min-h-14 w-full text-lg whitespace-normal"><Link href="/entrar">Voltar a tentar entrar</Link></Button>
        <Button asChild variant="outline" className="h-auto min-h-14 w-full text-lg whitespace-normal"><Link href="/definir-palavra-passe">Esqueci-me da palavra-passe</Link></Button>
      </CardContent>
    </Card>
  );
}
