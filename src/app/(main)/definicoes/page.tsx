'use client';

import { FileText, KeyRound, MonitorPlay, Users, UsersRound } from 'lucide-react';
import { useAuth, usePermissoes } from '@/components/auth-provider';
import { useChurch } from '@/components/church-provider';
import { BOTAO } from '@/components/escala/estilo';
import { Atalho, PAGINA } from '@/components/simples/pecas';
import { Button } from '@/components/ui/button';
import { nomePapel, podeAbrir } from '@/lib/acessos';

/** What is set up once in a while, away from the menu of every week. */
const PAGINAS = [
  { href: '/liturgia/modelos', icone: FileText, titulo: 'Modelos', texto: 'O programa que cada culto traz já feito' },
  { href: '/configuracoes/membros', icone: Users, titulo: 'Membros', texto: 'Os nomes de quem pode ser escolhido' },
  { href: '/configuracoes/funcoes', icone: UsersRound, titulo: 'Funções', texto: 'Pregador, diáconos, som e outras' },
  { href: '/configuracoes/projecao', icone: MonitorPlay, titulo: 'Projeção', texto: 'As cores e o logótipo do ecrã' },
  { href: '/configuracoes/acessos', icone: KeyRound, titulo: 'Acessos', texto: 'Quem pode entrar e o que pode fazer' },
];

export default function DefinicoesPage() {
  const { utilizador, acessos, sair } = useAuth();
  const { selectedChurchId, selectedChurch } = useChurch();
  const permissoes = usePermissoes(selectedChurchId);
  const acesso = acessos.find(a => a.igreja_id === selectedChurchId);
  const paginas = PAGINAS.filter(p => podeAbrir(p.href, permissoes));

  return (
    <div className={`${PAGINA} space-y-8`}>
      <h1 className="text-3xl font-bold">{paginas.length ? 'Definições' : 'A minha conta'}</h1>

      {paginas.length > 0 && (
        <nav aria-label="Definições" className="space-y-3">
          {selectedChurch && <p className="text-muted-foreground">Igreja de {selectedChurch.local}</p>}
          {paginas.map(p => <Atalho key={p.href} {...p} />)}
        </nav>
      )}

      <section className="space-y-3" aria-labelledby="conta">
        {paginas.length > 0 && <h2 id="conta" className="text-2xl font-bold">A minha conta</h2>}
        <p>
          {acesso?.nome && <b className="block">{acesso.nome}</b>}
          <span className="block break-words">{utilizador?.email}</span>
          {acesso && <span className="block text-muted-foreground">{nomePapel(acesso.papel)}{selectedChurch && ` na igreja de ${selectedChurch.local}`}</span>}
        </p>
        <Button variant="outline" className={BOTAO} onClick={sair}>Sair da conta</Button>
      </section>
    </div>
  );
}
