# Pygame Runner

Plataforma para publicar e jogar games direto no navegador. Suporta dois tipos:

- **Pygame** — cola o código Python; roda via **Pygbag** (CPython + Pygame em
  WebAssembly). O código é adaptado automaticamente para o navegador.
- **HTML5** — envia o `.zip` de um export HTML5 (**microStudio**, Godot, GDevelop,
  Construct…). A plataforma descompacta e serve o `index.html`.
- **Embed por URL** — cola a URL de um jogo (**MakeCode Arcade**, jogos públicos do
  microStudio, itch.io…). A plataforma gera um `index.html` com o jogo em iframe.
  URLs de compartilhamento do MakeCode são convertidas automaticamente para o
  simulador (`arcade.makecode.com/---run?id=…`).

Áreas:

- **Área pública** (`/`) — grid de cards com botão **Jogar** (abre em nova aba).
- **Área admin** (`/admin`) — login protegido + modal **Adicionar Game** com abas
  para Pygame (código) ou HTML5 (zip).

### microStudio → como publicar

No microStudio, abra o projeto → **Export → HTML5** → baixe o `.zip`. No painel
admin, escolha a aba **microStudio / HTML5**, envie esse `.zip` (precisa conter um
`index.html`) + nome, autor e imagem do card. Pronto.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 + shadcn/ui ·
Prisma 7 + PostgreSQL · Better Auth 1.6 · Pygbag (runtime via CDN).

## Como o Pygame roda no navegador

1. Ao salvar um jogo, o servidor grava o registro no Postgres e gera um bundle
   estático em `public/games/<id>/`:
   - `game.apk` — um zip com `assets/main.py` (seu código).
   - `index.html` — o shell do Pygbag (carrega o runtime WASM do CDN
     `pygame-web.github.io`).
2. O botão **Jogar** abre `/games/<id>/index.html`. O runtime baixa o
   CPython+Pygame (WASM), descompacta seu código e executa.

> ⚠️ O código precisa ser **compatível com Pygbag**: um `async def main()` com
> `await asyncio.sleep(0)` a cada frame e `asyncio.run(main())` no fim. O campo
> de código no modal já vem com um exemplo pronto (`lib/games/starter.ts`).
>
> ⚠️ O runtime é carregado do CDN público — **precisa de internet** para jogar.

## Rodando localmente

Pré-requisitos: **Bun**, **Docker Desktop** (para o Postgres).

```bash
bun install
bun run db:up        # sobe o Postgres (docker-compose, porta 5433)
bun run db:migrate   # cria as tabelas
bun run db:seed      # cria o admin (credenciais do .env)
bun run dev          # http://localhost:3005
```

Credenciais padrão do admin (definidas em `.env`):

- **e-mail:** `admin@runner.local`
- **senha:** `admin12345`

Acesse `/admin` (redireciona para `/login` se não autenticado).

## Scripts

| Script               | O que faz                                |
| -------------------- | ---------------------------------------- |
| `bun run dev`        | Servidor de desenvolvimento (porta 3005) |
| `bun run db:up`      | Sobe o Postgres via docker-compose       |
| `bun run db:down`    | Derruba o Postgres                       |
| `bun run db:migrate` | Aplica migrations do Prisma              |
| `bun run db:seed`    | Cria o usuário admin                     |
| `bun run db:studio`  | Prisma Studio (inspecionar o banco)      |

## Estrutura

```
app/
  page.tsx                # home pública (grid de cards)
  login/                  # tela de login
  admin/                  # painel (protegido)
  api/games/              # CRUD de jogos (GET público, POST/DELETE admin)
  api/auth/[...all]/      # Better Auth
components/               # UI (cards, modal, lista admin, header)
lib/
  db.ts                   # Prisma singleton (adapter pg)
  auth/                   # Better Auth (server + client)
  pygbag/                 # template.html + gerador do bundle
  games/                  # validação Zod + código inicial
  upload.ts               # upload de imagem -> public/uploads
prisma/schema.prisma      # Game + modelos do Better Auth
public/games/<id>/        # bundles gerados (gitignored)
public/uploads/           # imagens enviadas (gitignored)
```

## Notas de produção (futuro)

- `public/games` e `public/uploads` são escritos em disco em runtime — funciona
  em servidor Node/local, mas **não** em ambientes serverless efêmeros. Para
  deploy, usar volume persistente ou storage (S3/R2) + servir os bundles de lá.
- Trocar o CDN público do Pygbag por cópia self-hosted se quiser rodar offline.
