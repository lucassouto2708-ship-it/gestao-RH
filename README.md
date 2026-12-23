# Gestão de RH

Comunicados com confirmação de leitura, relatório de vagas, aniversários e contratação por link ou preenchida pelo RH.

## Rodar no computador

Precisa do Node.js 22.13 ou mais novo (https://nodejs.org).

```bash
npm install
```

```bash
npm start
```

No primeiro início, o terminal mostra um endereço para criar seu usuário. Depois, preencha os dados da empresa em **Ajustes**.

## Colocar na internet

Os links só abrem no celular de outras pessoas quando o sistema está em um servidor com **HTTPS**. Há um `Dockerfile` pronto. No servidor:

1. Copie `.env.example` para `.env` (ou configure as mesmas variáveis no painel da hospedagem).
2. Defina `BASE_URL` com o endereço público, por exemplo `https://rh.suaempresa.com.br`.
3. Defina `TRUST_PROXY=1` se houver um proxy na frente. É o que registra o IP correto na assinatura.
4. Guarde `DATA_DIR` em disco permanente. Sem isso, os dados somem a cada atualização.
5. Preencha as linhas `SMTP_` para enviar por e-mail.

## Cuidados

- O banco (`rh.sqlite`, em `DATA_DIR`) tem dados pessoais e salários. Restrinja o acesso e faça backup com o sistema parado, copiando a pasta inteira.
- Todos os usuários do sistema veem tudo; não há níveis de permissão.
- Os modelos de contrato são um ponto de partida e precisam de revisão jurídica.
- A assinatura pelo link é uma assinatura eletrônica simples: registra nome digitado, CPF, data, hora, IP e o código do documento. Não usa certificado ICP-Brasil. A assinatura da empresa é feita na via impressa.
- O sistema não envia dados ao eSocial.

## Testes

```bash
npm test
```
