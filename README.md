# Gestão de RH

Contratação por link ou preenchida pelo RH, vagas, comunicados com confirmação de leitura, aniversários e painel de indicadores, para várias empresas clientes.

O site é estático (GitHub Pages) e os dados ficam no **Supabase**.

| Nível | O que faz |
|---|---|
| **Master** | Vê todas as empresas, cadastra clientes, cria usuários, troca senhas e bloqueia acessos |
| **Gestor** | Contratações, links, vagas, equipe, férias, prazos, aniversários, comunicados e histórico da própria empresa |
| **Funcionário** | Vê e responde os comunicados que recebeu, os próprios dados e o próprio contrato |

## Colocar para funcionar

### 1. Criar o projeto
Em https://supabase.com, **New project**. Escolha a região **South America (São Paulo)**.

### 2. Criar o seu usuário (master)
**Authentication > Users > Add user > Create new user**. Use seu e-mail e uma senha forte, com **Auto Confirm User** marcado. O primeiro usuário vira o master.

### 3. Fechar o cadastro público
**Authentication > Sign In / Providers**: desligue **Allow new users to sign up**. Os outros usuários são criados por você, dentro do sistema.

### 4. Criar o banco
**SQL Editor > New query**: cole todo o conteúdo de [`supabase/schema.sql`](supabase/schema.sql) e clique em **Run**. No fim deve aparecer o seu e-mail como `master`.

### 5. Publicar a função
1. **Edge Functions > Deploy a new function > Via Editor**.
2. Nome: **`api`** (exatamente assim).
3. Apague o exemplo e cole todo o conteúdo de [`supabase/functions/api/index.ts`](supabase/functions/api/index.ts). Clique em **Deploy function**.
4. Nos detalhes da função, **desligue a verificação de JWT** ("Verify JWT with legacy secret"). A própria função confere quem está pedindo, e os links de contratação precisam abrir sem login.

### 6. Ligar o site
Em **Project Settings > API Keys**, copie a URL do projeto e a **Publishable key** (`sb_publishable_...`) para [`public/config.js`](public/config.js) e publique o site. Enquanto esse arquivo estiver vazio, o endereço abre a demonstração.

**Nunca** coloque a **Secret key** (`sb_secret_...`) no site ou no repositório.

### 7. E-mail (opcional)
Sem isto, os links são enviados por WhatsApp ou copiados. Para enviar por e-mail, em **Edge Functions > Secrets**: `SITE_URL` (endereço do site), `SMTP_HOST`, `SMTP_PORT` (`465`), `SMTP_USER`, `SMTP_PASS` e `SMTP_FROM`.

## Atualizar um projeto que já está no ar

Nesta ordem, sem perder nenhum dado:

1. **SQL Editor > New query**: cole de novo todo o `supabase/schema.sql` e clique em **Run**.
2. **Edge Functions > api > Code**: troque todo o conteúdo pelo novo `supabase/functions/api/index.ts` e clique em **Deploy**. A verificação de JWT continua desligada.
3. Só depois publique o site novo.

## Como os dados são protegidos

- O site nunca grava direto no banco. Tudo passa pela função `api`, que confere o nível e a empresa de quem pediu.
- As regras do banco (RLS) só deixam o gestor ler a própria empresa, mesmo que alguém tente acessar por fora do site.
- Bloquear uma pessoa ou suspender uma empresa vale na hora.
- Toda alteração entra no **Histórico**, gravada pelo próprio banco. Salário, cargo e datas mostram o valor de antes e o de depois. CPF, endereço e dados bancários mostram só que mudaram.
- Os documentos ficam em um espaço privado do Supabase (**Storage > documentos**), que o `schema.sql` cria. Só a função abre os arquivos, e só para o gestor da empresa ou o master. Quem tem o link envia e troca os próprios arquivos, mas não consegue abri-los. Cada abertura fica no Histórico.
- O sistema guarda CPF, endereço e salário. Use senhas fortes, ative a verificação em duas etapas na sua conta do Supabase e mantenha os backups do projeto em dia.

## Limites

- Os modelos de contrato são um ponto de partida e precisam de revisão jurídica.
- A assinatura pelo link é uma assinatura eletrônica simples: registra nome digitado, CPF, data, hora, IP e o código do documento. Não usa certificado ICP-Brasil. A assinatura da empresa é feita na via impressa.
- O sistema não envia dados ao eSocial.
- Os avisos de férias e experiência usam a data de admissão. Faltas e afastamentos podem mudar os prazos: confirme com o contador.

## Desenvolvimento

`public/` é o site, `demo/` é a demonstração e `supabase/src/` é o código da função. Depois de alterar `supabase/src/` ou `public/shared.js`, gere o arquivo da função e publique de novo:

```bash
npm install
```

```bash
npm run build
```

```bash
npm test
```

`npm run test:banco` testa o banco e a função em um Supabase **local** e vazio (variáveis `SB_URL`, `SB_ANON` e `SB_SERVICE`).
