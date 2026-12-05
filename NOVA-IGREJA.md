# Liturgia IASD para uma nova igreja

Guia para pôr a plataforma a funcionar noutra igreja (ou num grupo de igrejas vizinhas).

## Como funciona

- O Supabase original fica **só com Abrantes, Tomar e Entroncamento**. Não se acrescentam lá mais igrejas, para não passar os limites do plano gratuito.
- Cada nova igreja (ou grupo de igrejas) tem **o seu próprio Supabase** e **o seu próprio site** na Vercel. O código é o mesmo: todos os sites são publicados a partir do mesmo repositório do GitHub, por isso uma correção chega a todas as igrejas de uma vez.
- A **app (Windows ou Mac) é a mesma** para todas as igrejas (os mesmos instaladores e atualizações). Em cada computador escreve-se uma vez o endereço do site da igreja, em Definições.
- Na instalação original os membros vêm da Comissão de Nomeações. Numa instalação nova não há esse programa, por isso os membros são acrescentados no próprio site, na página **Membros**.

```
Original:   liturgia-iasd.vercel.app      →  Supabase original  (Abrantes, Tomar, Entroncamento)
Nova:       liturgia-<igreja>.vercel.app  →  Supabase novo      (igreja nova)
App (Windows/Mac): a mesma para todos; em Definições › Igreja / site escolhe-se o site
```

## O que é preciso

- Uma conta no [Supabase](https://supabase.com). O plano gratuito só permite **2 projetos ativos por conta**, por isso convém usar uma conta da própria igreja (por exemplo, o email da secretaria ou da comunicação) e não a mesma conta de todas as igrejas.
- Acesso à conta da [Vercel](https://vercel.com) onde estão os sites, ligada ao GitHub que tem o repositório `liturgia-iasd`.
- O ficheiro [`supabase/instalacao-nova.sql`](supabase/instalacao-nova.sql) deste repositório.
- Cerca de 30 minutos.

---

## 1. Criar o Supabase da igreja

1. Entrar em [supabase.com/dashboard](https://supabase.com/dashboard) com a conta da igreja.
2. **New project**:
   - **Name:** `liturgia-<igreja>` (ex.: `liturgia-lisboa`).
   - **Database password:** carregar em *Generate a password* e guardar num gestor de palavras-passe. Nunca é usada no site nem na app; só é precisa em casos de manutenção.
   - **Region:** a mais perto de Portugal (*West EU (Ireland)* ou *Central EU (Frankfurt)*).
   - **Plan:** Free.
3. Esperar uns minutos até o projeto ficar pronto.

## 2. Criar as tabelas

1. No projeto: **SQL Editor** › **New query**.
2. Abrir [`supabase/instalacao-nova.sql`](supabase/instalacao-nova.sql), copiar **tudo**, colar e carregar em **Run**.
3. Deve aparecer *Success. No rows returned*. Pode correr-se outra vez sem problema, porque o script não apaga nada.

> [!IMPORTANT]
> **Não** se corre também o que está em `supabase/migrations/`: o `instalacao-nova.sql` já inclui tudo até 05/12/2026.

## 3. Acrescentar a igreja (ou igrejas)

No fim do script há um bloco **10. Igrejas**. Há duas formas de o usar:

- **SQL Editor:** colar e correr com o nome certo:
  ```sql
  insert into "dbIgrejas" (local) values ('Lisboa');
  ```
  Para várias igrejas: `values ('Lisboa'), ('Setúbal');`
- **Table Editor** › `dbIgrejas` › **Insert row** › preencher só `local` › **Save**.

O nome (`local`) é o que aparece no seletor de igreja no topo do site.

## 4. Copiar o endereço e a chave pública

No Supabase: **Project Settings** › **API Keys** (ou o botão **Connect** no topo do projeto):

- **Project URL** — algo como `https://abcdefghijkl.supabase.co`
- **Chave pública:** a *anon public* (legacy) ou a *publishable key* (`sb_publishable_…`). Qualquer uma das duas serve.

> [!WARNING]
> **Nunca** usar a *service_role* nem a *secret key*. Essas chaves dão acesso total e não podem ir para o site.

## 5. Criar o site na Vercel

1. [vercel.com/new](https://vercel.com/new) › **Import Git Repository** › escolher o repositório `liturgia-iasd` (o mesmo do site original).
2. **Project Name:** `liturgia-<igreja>`. O endereço fica `https://liturgia-<igreja>.vercel.app`.
3. **Framework Preset:** Next.js (é detetado sozinho). Não é preciso mudar nada nos comandos.
4. **Environment Variables** (as três):

   | Nome | Valor |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | o *Project URL* do passo 4 |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | a chave pública do passo 4 |
   | `NEXT_PUBLIC_EDITAR_MEMBROS` | `true` |

5. **Deploy**. Ao fim de 1–2 minutos o site está no ar.
6. Confirmar que `https://liturgia-<igreja>.vercel.app/api/ligacao` mostra `"app":"liturgia-iasd"` e o URL do Supabase **novo**. Se aparecer o URL do Supabase original, as variáveis estão erradas.

> [!NOTE]
> `NEXT_PUBLIC_EDITAR_MEMBROS=true` liga a gestão de membros (acrescentar, mudar o nome, apagar) na página Membros. **Não** se põe esta variável no site original, onde os nomes pertencem à Comissão de Nomeações.
>
> Se mudar uma variável depois do primeiro deploy, é preciso ir a **Deployments** › último › **Redeploy** para ela ter efeito.

## 6. Preparar o site

Abrir `https://liturgia-<igreja>.vercel.app` e, com a igreja certa escolhida no topo:

1. **Membros:** acrescentar os membros (nome completo) e, se quiserem, a alcunha para o OBS.
2. **Funções:** criar as funções (Pregador, Diácono, Som, Projeção…).
3. **Projeção:** cores e logótipo do ecrã da tribuna.
4. **Modelos:** criar o modelo do culto (itens, durações, funções).
5. **Agenda:** agendar o primeiro culto a partir do modelo e preencher a escala.

## 7. App para Windows ou Mac (nos computadores do som/projeção)

1. Instalar a partir da [última versão](https://github.com/Dani77777777/liturgia-iasd-desktop/releases/latest):
   - **Windows:** `LiturgiaIASD-Setup.exe` (1.8.0 ou mais recente).
   - **Mac:** `LiturgiaIASD-mac-arm64.dmg` (chip Apple: M1, M2…) ou `LiturgiaIASD-mac-x64.dmg` (Intel), 1.9.0 ou mais recente. Arrastar para Aplicações; na primeira vez autorizar em **Definições do Sistema › Privacidade e Segurança › Abrir mesmo assim**. No Mac as atualizações não são automáticas: a app avisa quando há versão nova.
2. Na app: **Ficheiro › Definições… › Igreja / site** (no Mac também em **Liturgia IASD › Definições…**) › escrever `liturgia-<igreja>.vercel.app` › **Ligar**. A app confirma que o site é a Liturgia IASD, apaga a cópia offline da outra instalação e reinicia.
3. No painel, escolher a igreja no topo. Fica guardada para o modo offline.
4. Em Definições › **Modo offline** › **Sincronizar agora**, para ficar com uma cópia caso a internet falhe no culto.
5. Restantes definições como em qualquer igreja: pasta dos cultos e modelo do PowerPoint, ecrã da projeção, LouvorJA e cartão do OBS/Streamlabs (ver o README da app).

Para voltar ao site original: apagar o endereço em **Igreja / site** e carregar em **Ligar**.

---

## Manutenção

### Alterações à base de dados no futuro
Quando houver um ficheiro novo em `supabase/migrations/`, é preciso:

1. Corrê-lo no SQL Editor de **todos** os Supabase: o original e o de cada igreja nova (ver a lista abaixo).
2. Acrescentar a mesma alteração ao `supabase/instalacao-nova.sql`, para as próximas igrejas já a terem.

O código do site atualiza-se sozinho em todos os sites a cada `git push` para a `master`. A base de dados **não**: é por isso que o passo 1 é importante.

### Plano gratuito do Supabase
- 500 MB de base de dados por projeto. Uma igreja usa muito menos (o original, com 3 igrejas e ~40 cultos, está longe disso).
- **Pausa** ao fim de 7 dias sem nenhum pedido. Com cultos todas as semanas não deve acontecer; se acontecer (por exemplo, nas férias), o site deixa de carregar dados. Basta entrar no dashboard do Supabase e carregar em **Restore project**. A app continua a funcionar offline com a última cópia sincronizada.
- No máximo 2 projetos ativos por conta, daí a conta própria de cada igreja.

### Segurança
Tal como no site original, não há login: quem souber o endereço do site pode ver e editar a liturgia dessa instalação. Partilhe o endereço do painel só com a equipa. As páginas `/share/…` (QR code) são públicas de propósito.

### Instalações existentes

| Igreja(s) | Site | Supabase (conta) | Criada em |
|---|---|---|---|
| Abrantes, Tomar, Entroncamento | liturgia-iasd.vercel.app | original (partilhado com a Comissão de Nomeações) | — |
| | | | |

Acrescentar uma linha por cada instalação nova. Esta lista é usada para saber onde correr as migrações.

## Lista rápida

- [ ] Projeto Supabase criado com a conta da igreja
- [ ] `instalacao-nova.sql` corrido
- [ ] Igreja(s) em `dbIgrejas`
- [ ] Site na Vercel com as 3 variáveis (`/api/ligacao` mostra o Supabase novo)
- [ ] Membros, funções, projeção e modelo criados
- [ ] App instalada, ligada ao site e sincronizada
- [ ] Instalação acrescentada à tabela acima
