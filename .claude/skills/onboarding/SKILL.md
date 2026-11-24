---
name: onboarding
description: Onboarding no repositório cal.diy — explica o produto, como os componentes principais se comunicam (Booker → tRPC/API routes → features → Prisma/app-store), onde fica o código relevante e como executar e testar, sempre citando arquivos e comandos reais. Use sempre que alguém for novo no projeto, pedir uma visão geral/arquitetura, perguntar "como funciona X", "onde fica Y", "por onde começo", "como rodo/testo o projeto", ou quiser entender a fundo um recurso existente (agendamento, disponibilidade, slots, event types, integrações de calendário), mesmo sem dizer "onboarding".
---

# Onboarding do cal.diy

Objetivo: fazer um dev novo (ou alguém investigando um recurso) entender o projeto rapidamente, com explicações **ancoradas em arquivos e comandos que existem de verdade**. Responda sempre em **português**, direto na conversa (não gere arquivos).

## 1. Verifique se o mapa está atualizado

O conhecimento base está em `references/mapa.md`, que registra na primeira linha o commit em que foi gerado (`commit-base`). Antes de responder:

```bash
git rev-parse HEAD
git diff --stat <commit-base>..HEAD -- apps/web packages/features packages/trpc packages/prisma packages/app-store package.json README.md CONTRIBUTING.md
```

- Diff vazio nesses caminhos → use o mapa como está.
- Diff com mudanças → leia só os arquivos alterados que tocam caminhos citados no mapa (`git diff <commit-base>..HEAD -- <arquivo>`), corrija o que mudou (arquivo movido/renomeado, script novo/removido) e **atualize `references/mapa.md`** incluindo o novo `commit-base`. Mencione ao usuário, em uma linha, que o mapa foi atualizado e o que mudou.
- Commit-base inexistente (rebase/branch diferente) → use `git merge-base` com HEAD ou, se não der, revalide os caminhos do mapa com `ls`/`test -e`.

Por quê: o mapa poupa tempo, mas um caminho errado destrói a confiança de quem está começando. Mesmo com o mapa válido, antes de citar um arquivo que não está nele, confirme que existe.

## 2. Entenda o que a pessoa quer

- **Visão geral / "sou novo"** → use o formato da seção 3 completo, com profundidade no fluxo central.
- **Recurso específico** ("como funciona o cancelamento?", "onde calcula disponibilidade?") → vá direto ao recurso: ponto de entrada, cadeia de chamadas, arquivos-chave, testes existentes. Leia o código real para isso; o mapa é só o ponto de partida.
- **Só rodar/testar** → responda apenas a seção "Como executar e testar".

Fluxo central = página de agendamento → slots → criação da reserva → calendário/e-mails/webhooks. API v2 (`apps/api/v2`), `packages/platform` (atoms), embeds, app-store em detalhe e docs: **mencione só de passagem** (uma linha cada) e ofereça aprofundar. Só aprofunde se pedirem.

## 3. Formato da resposta (visão geral)

```
## O produto
2–4 frases: o que é o cal.diy, para quem, diferença para o Cal.com.

## Mapa do monorepo
Tabela curta: pasta → papel.

## Como os componentes se comunicam
O fluxo central em passos numerados, cada passo com `caminho/arquivo.ts`.
Um diagrama ASCII simples ajuda.

## Onde está o código relevante
Por tarefa comum ("mexer na tela de reserva", "regras de disponibilidade", "nova rota tRPC", "schema do banco").

## Como executar e testar
Comandos reais em blocos de código, com o que cada um faz e pré-requisitos.

## Próximos passos
2–3 sugestões de leitura/aprofundamento (incluindo os itens "de passagem").
```

Para recurso específico, adapte: "O que faz", "Fluxo", "Arquivos-chave", "Testes", "Pegadinhas".

## Regras

- Toda afirmação estrutural deve ter um caminho (`arquivo:linha` quando útil). Nada de "provavelmente fica em…".
- **Apenas explique** como rodar e testar; não execute `yarn dev`, `yarn test`, `yarn dx` etc. (Comandos `git`, `ls`, leitura de arquivos para conferir o mapa são permitidos.)
- Aproveite os arquivos de contexto do repositório quando relevantes: `README.md`, `CONTRIBUTING.md` (convenções de nome `*Repository.ts`/`*Service.ts`, tamanho de PR), `SPEC-WORKFLOW.md` e `specs/`, `PERMISSIONS.md`, `packages/features/bookings/README.md`, `packages/features/bookings/Booker/README.md`.
- Seja conciso: um dev novo quer o mapa mental, não um dump de diretórios.
