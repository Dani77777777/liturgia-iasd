# Liturgia IASD para uma nova igreja

Guia para pôr a plataforma a funcionar noutra igreja (ou num grupo de igrejas vizinhas).

## Como funciona

- O Supabase original fica **só com Abrantes**. Não se acrescentam lá mais igrejas, para não passar os limites do plano gratuito.
- Cada nova igreja (ou grupo de igrejas) tem **o seu próprio Supabase** e **o seu próprio site** na Vercel. O código é o mesmo: todos os sites são publicados a partir do mesmo repositório do GitHub, por isso uma correção chega a todas as igrejas de uma vez.
- A **app (Windows ou Mac) é a mesma** para todas as igrejas (os mesmos instaladores e atualizações). Em cada computador escreve-se uma vez o endereço do site da igreja, em Definições.
- Os membros são acrescentados no próprio site, na página **Membros**. No site original isso só fica ligado depois de fechar a escrita (ver Segurança).

```
Original:   liturgia-iasd.vercel.app      →  Supabase original  (Abrantes)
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
> **Não** se corre também o que está em `supabase/migrations/`: o `instalacao-nova.sql` já inclui tudo até 28/12/2026, com a escrita fechada a quem não tem login.

## 3. Acrescentar a igreja (ou igrejas)

No fim do script há um bloco **12. Igrejas**. Há duas formas de o usar:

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
> `NEXT_PUBLIC_EDITAR_MEMBROS=true` liga a gestão de membros (acrescentar, mudar o nome, apagar) na página Membros. No site original só se põe depois de executar `20261227_fechar_membros.sql`, quando a Comissão de Nomeações já não for usada.
>
> Se mudar uma variável depois do primeiro deploy, é preciso ir a **Deployments** › último › **Redeploy** para ela ter efeito.

## 6. Ligar o login

Sem login só se vê. Para mudar dados é preciso uma conta e um papel na igreja.

### Definições do Supabase (uma vez)

1. **Authentication › Sign In / Providers:** desligar **Allow new users to sign up** e deixar ligado só o **Email**. As contas passam a existir só por convite.
2. **Authentication › URL Configuration:**
   - **Site URL:** `https://liturgia-<igreja>.vercel.app`
   - **Redirect URLs:** `https://liturgia-<igreja>.vercel.app/definir-palavra-passe`
3. **SMTP** (nas definições de **Emails**): ligar **Custom SMTP** e preencher os dados do serviço de email (servidor, porta, utilizador, palavra-passe e remetente). Sem isto o Supabase só envia uns poucos emails, e só para quem é da equipa do projeto: os convites não chegam. Pode ser o email da igreja ou um serviço gratuito de envio.
4. **Modelos de email** (**Emails › Templates**): colar o conteúdo dos ficheiros de `supabase/emails/` e mudar o assunto. A ligação abre na página certa e não se gasta quando o programa de email a verifica sozinho.

   | Modelo | Assunto | Ficheiro |
   |---|---|---|
   | **Invite user** | `Convite para a Liturgia IASD` | `convite.html` |
   | **Reset password** | `Recuperar a palavra-passe da Liturgia IASD` | `recuperar-palavra-passe.html` |

   Se ficarem os modelos de origem também funciona.

> [!WARNING]
> A palavra-passe do SMTP fica só no painel do Supabase. Nunca no código nem nas variáveis da Vercel.

### Primeiro administrador

1. **Authentication › Users › Add user › Create new user:** email, palavra-passe e **Auto Confirm User** ligado.
2. **SQL Editor**, com o email certo:
   ```sql
   insert into public."dbAcessos" (user_id, igreja_id, papel, nome)
   select u.id, i.id, 'admin', 'O meu nome'
   from auth.users u cross join public."dbIgrejas" i
   where lower(u.email) = lower('eu@exemplo.pt')
   on conflict (user_id, igreja_id) do update set papel = 'admin';
   ```
   Deve responder que acrescentou uma linha por igreja. Se forem 0, o email não está igual ao da conta ou ainda não há igrejas (passo 3).

### As outras pessoas

1. **Authentication › Users › Add user › Send invitation**, com o email da pessoa. Ela escolhe a palavra-passe e vê "A tua conta ainda não tem acesso".
2. No site, em **Acessos**, dar-lhe o papel:

   | Papel | Pode |
   |---|---|
   | Administrador | Tudo na igreja, incluindo dar e tirar acessos |
   | Editor | Cultos, modelos, funções, membros e projeção |
   | Operador | Controlo ao vivo, substituições e mensagens à tribuna |
   | Responsável | Só marcar pessoas nas funções escolhidas, por exemplo Diáconos |

3. **Computador do som:** não tem conta própria. Quem está ao som entra com a sua.

O login não fica guardado: a app pede-o sempre que se abre, e o site uma vez por dia (o dia muda às 4h, para não cortar um culto que passe da meia-noite). Sem internet, a app continua a funcionar offline sem pedir login.

## 7. Preparar o site

Abrir `https://liturgia-<igreja>.vercel.app`, entrar e, com a igreja certa escolhida no topo:

1. **Membros:** acrescentar os membros (nome completo) e, se quiserem, a alcunha para o OBS.
2. **Funções:** criar as funções (Pregador, Diáconos, Som, Projeção…). Em cada uma dizer se aparece na escala geral, quantas pessoas são precisas por culto e a ordem.
3. **Projeção:** cores e logótipo do ecrã da tribuna.
4. **Modelos:** criar o modelo do culto (itens, durações, funções).
5. **Agenda:** agendar o primeiro culto a partir do modelo e preencher a escala.
6. **Escala:** criar os cultos do trimestre, marcar as pessoas e avisá-las pelo WhatsApp. O site só abre o WhatsApp com a mensagem escrita: quem envia é a pessoa, com o seu número.

## 8. App para Windows ou Mac (nos computadores do som/projeção)

1. Instalar a partir da [última versão](https://github.com/Dani77777777/liturgia-iasd-desktop/releases/latest):
   - **Windows:** `LiturgiaIASD-Setup.exe` (1.8.0 ou mais recente).
   - **Mac:** `LiturgiaIASD-mac-arm64.dmg` (chip Apple: M1, M2…) ou `LiturgiaIASD-mac-x64.dmg` (Intel), 1.9.0 ou mais recente. Arrastar para Aplicações; na primeira vez autorizar em **Definições do Sistema › Privacidade e Segurança › Abrir mesmo assim**. No Mac as atualizações não são automáticas: a app avisa quando há versão nova.
2. Na app: **Ficheiro › Definições… › Igreja / site** (no Mac também em **Liturgia IASD › Definições…**) › escrever `liturgia-<igreja>.vercel.app` › **Ligar**. A app confirma que o site é a Liturgia IASD, apaga a cópia offline da outra instalação e reinicia.
3. No painel, entrar com a conta de quem está ao som e escolher a igreja no topo. A igreja fica guardada para o modo offline; o login não.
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
- Para mudar dados é preciso login e um papel na igreja. Quem manda são as regras da base de dados; o site só esconde o que a pessoa não pode usar.
- As páginas `/share/…` (QR code) e `/present/…` são públicas de propósito, e só mostram.
- A app de computador trabalha sem login. Por isso continuam abertos o item que está "no ar" e a mensagem à tribuna, só nos cultos de 7 dias antes a 7 dias depois de hoje.
- Os números de telefone ficam numa tabela à parte (`dbLiturgiaTelefones`), sem leitura para quem não tem login. Administradores e editores veem os da sua igreja; o responsável só os de quem está marcado nas suas funções. Guardar só os de quem aceitou receber avisos.
- A lista de membros ainda pode ser lida por quem souber o endereço da base de dados.
- Quem deixa a equipa: **Acessos › Tirar acesso**. Para apagar mesmo a conta, no Supabase em **Authentication › Users**.

### Ligar o login numa instalação que já existia
Só para instalações criadas antes de 27/12/2026. Os ficheiros estão em `supabase/migrations/` e correm-se no SQL Editor.

1. Correr `20261222_acessos.sql`. Não fecha nada.
2. Fazer o passo 6 deste guia: definições, primeiro administrador.
3. Publicar o site com login. A partir daqui, quem não tem conta deixa de entrar no painel.
4. Convidar as pessoas e dar os papéis. Confirmar que quem vai estar ao som já consegue entrar na app.
5. Num dia sem culto, correr `20261227_fechar_escrita.sql`. No fim mostra as igrejas que ficaram sem administrador.
6. Testar logo com a app de computador: mudar de item, mensagem à tribuna, projetar, sincronizar offline.
7. Se alguma coisa falhar, correr `20261227_reabrir_escrita.sql`: volta tudo ao que era. Para fechar de novo, repetir o passo 5.
8. Quando nenhum outro programa escrever nos membros sem login (no Supabase original, a Comissão de Nomeações, que já terminou): correr `20261227_fechar_membros.sql` e pôr `NEXT_PUBLIC_EDITAR_MEMBROS=true` na Vercel.
9. Correr `20261228_escala_geral.sql` (escala geral e avisos). A tabela dos telefones só é criada com os passos 5 e 8 feitos; se foi corrido antes, correr outra vez. O resultado diz se ficou tudo criado.

### Instalações existentes

| Igreja(s) | Site | Supabase (conta) | Criada em |
|---|---|---|---|
| Abrantes | liturgia-iasd.vercel.app | original (tem também as tabelas antigas da Comissão de Nomeações) | — |
| | | | |

Acrescentar uma linha por cada instalação nova. Esta lista é usada para saber onde correr as migrações.

## Lista rápida

- [ ] Projeto Supabase criado com a conta da igreja
- [ ] `instalacao-nova.sql` corrido
- [ ] Igreja(s) em `dbIgrejas`
- [ ] Registo aberto desligado, SMTP e endereços do login preenchidos
- [ ] Primeiro administrador criado e a entrar no site
- [ ] Cada pessoa do som tem a sua conta, com o papel Operador ou Editor
- [ ] Site na Vercel com as 3 variáveis (`/api/ligacao` mostra o Supabase novo)
- [ ] Membros, funções, projeção e modelo criados
- [ ] App instalada, ligada ao site e sincronizada
- [ ] Instalação acrescentada à tabela acima
