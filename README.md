# Liturgia IASD

Gestão da liturgia dos cultos: modelos, escalas, equipa de apoio, controlo ao vivo, projeção e página pública de partilha.
Next.js 16 + Supabase. O programa para Windows está em [`../liturgia-iasd-desktop`](../liturgia-iasd-desktop).

## Começar

```bash
bun install
bun dev          # http://localhost:3000
bun run test     # testes (vitest)
bun run lint
bun run build
```

Variáveis em `.env.local`: `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
Opcional: `AJUDA_NOME` e `AJUDA_TELEFONE`, a pessoa a quem pedir ajuda. Só aparecem na página Ajuda, a quem entrou.

## Outras igrejas

Cada nova igreja tem o seu Supabase e o seu site na Vercel, a partir deste mesmo repositório.
Guia passo a passo: [NOVA-IGREJA.md](NOVA-IGREJA.md). Script da base de dados: [`supabase/instalacao-nova.sql`](supabase/instalacao-nova.sql).
A app para Windows liga-se a qualquer instalação através de `/api/ligacao` (Definições › Igreja / site).

## Base de dados

As alterações ao esquema estão em `supabase/migrations/`. Executar cada ficheiro uma vez no Supabase (SQL Editor).
O site funciona sem elas, mas algumas funcionalidades (hora do culto, mensagem na projeção, aparência da projeção,
mudança de item atómica, várias pessoas por item, alcunhas) só ficam ativas depois de executar, por ordem, `20260927_melhorias_liturgia.sql`, `20260928_participantes.sql`, `20261111_apagar_modelos.sql` e `20261205_alcunhas.sql`.

O login precisa de `20261222_acessos.sql`: sem ele, o painel não abre. A escrita só fica protegida depois de `20261227_fechar_escrita.sql`,
que se desfaz com `20261227_reabrir_escrita.sql`. A ordem para ligar está em [NOVA-IGREJA.md](NOVA-IGREJA.md#segurança).

## Acessos

- Login por email e palavra-passe (Supabase Auth), com contas só por convite. Papéis por igreja em `dbAcessos`: `admin`, `editor`, `operador` e `responsavel` (só nas funções de `dbAcessosFuncoes`).
- Tudo em `src/app/(main)/` pede login. `/share`, `/present` e `/api/ligacao` são públicos e só leem.
- A segurança está nas regras da base de dados. `src/lib/acessos.ts` só decide o que o site mostra.

Os membros (`dbMembros`) gerem-se na página Membros: quem lá estiver, incluindo o pastor, pode ser escolhido em qualquer função. O pastor é o membro com “Pr.” no início do nome e troca-se no botão **Mudar de pastor**. Ao apagar um membro, o nome fica escrito nos cultos onde já estava. As alcunhas ficam em `dbLiturgiaAlcunhas`.

## Páginas

| Rota | O que é |
|---|---|
| `/liturgia/agenda` | Cultos de hoje, próximos e anteriores |
| `/liturgia/evento/[id]` | Controlo ao vivo (anterior/próximo, substituições, mensagem no ecrã) |
| `/liturgia/evento/[id]/editar` | Editar título/data/hora, itens (arrastar para reordenar) e equipa |
| `/liturgia/modelos` | Modelos de liturgia |
| `/configuracoes/funcoes` | Funções/cargos |
| `/configuracoes/membros` | Acrescentar, editar e apagar membros; alcunhas para o cartão do OBS |
| `/api/ligacao` | Diz à app para Windows qual é o Supabase deste site (valores públicos) |
| `/configuracoes/acessos` | Quem tem acesso e com que papel (só administradores) |
| `/entrar` e `/definir-palavra-passe` | Entrar, aceitar o convite e recuperar a palavra-passe |
| `/configuracoes/projecao` | Cores, logótipo e conteúdo do ecrã de projeção |
| `/present/[id]` | Ecrã de projeção |
| `/share/[id]` | Página pública (QR code) que acompanha o culto em tempo real |
| `/share/mes/[aaaa-mm]?igreja=N` | Escalas do mês para imprimir/PDF ou copiar para WhatsApp |

A projeção é para a **tribuna** (equipa à frente), não para a congregação: mostra o momento atual,
o tempo que falta e as mensagens do som ("Mensagem à tribuna").

Cada item da escala pode ter várias pessoas, ligações a funções ("quem for Pregador") e música ao
mesmo tempo — ver `src/lib/participantes.ts` e a migração `20260928_participantes.sql`.

## Código

- `src/hooks/use-evento.ts` — carrega um culto e mantém-no em tempo real (Realtime, com polling se falhar).
- `src/lib/escala.ts` — navegação entre itens, tempos, previsão do fim do culto (com testes).
- `src/lib/datas.ts` — datas: `dbEventos.data` é meia-noite UTC; usar sempre `parseDataEvento()`.
- `src/lib/acoes.ts` — `definirItemAtual()` (RPC atómica com alternativa).
- `src/data/hinario.json` — Novo Hinário Adventista (600 hinos, só número e título), usado pelas sugestões
  do campo de música (`src/lib/hinario.ts`). Fica no código, não na base de dados.
