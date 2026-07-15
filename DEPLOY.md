# Deploy — Parke Games

Produção: **Docker Swarm + Traefik**, imagem `alesantos175/parke` no **Docker Hub**, build/push pelo **GitHub Actions**.
Domínio: `https://parke.paulapeclat.com.br` · Banco: `parke` no Postgres já existente do cluster.

---

## Versionamento (automático)

Todo push na `master` que passar no lint+typecheck **incrementa a versão sozinho**:

```
1.0 → 1.1 → 1.2 → … → 1.9 → 2.0 → 2.1 → …
```

A versão sai da última tag `v*` do repositório (sem tag nenhuma = começa em `1.0`). Cada release gera:

| Onde | Formato |
|---|---|
| Docker Hub | `alesantos175/parke:1.4` + `:latest` + `:sha-<commit>` |
| GitHub | tag `v1.4` + Release `v1.4` |

A tag do Git só é criada **depois** que a imagem sobe — build quebrado não queima versão.
Para forçar uma versão específica: **Actions → CI/CD → Run workflow** e informe (ex: `2.0`).

## 1. Secrets do GitHub (Settings → Secrets and variables → Actions)

| Nome | Tipo | Valor |
|---|---|---|
| `DOCKERHUB_USERNAME` | secret | `alesantos175` |
| `DOCKERHUB_TOKEN` | secret | Access Token (Docker Hub → Account Settings → Personal access tokens) |
| `SWARM_SSH_HOST` | secret | IP/host do **manager** da Swarm — só se for usar deploy automático |
| `SWARM_SSH_USER` | secret | usuário SSH — idem |
| `SWARM_SSH_KEY` | secret | chave privada SSH — idem |
| `AUTO_DEPLOY` | **variable** | `true` para o Actions dar `docker service update` sozinho após o push |

Sem `AUTO_DEPLOY=true`, o pipeline só builda, publica e versiona — o deploy fica manual (Portainer ou CLI).

## 2. Preparar o cluster (uma vez)

```bash
# banco dedicado no Postgres que já roda na Swarm
docker exec -it $(docker ps -q -f name=postgres) psql -U postgres -c "CREATE DATABASE parke;"

# segredo do Better Auth
openssl rand -hex 32
```

Aponte o DNS `parke.paulapeclat.com.br` (A record) para o IP do cluster.

## 3. Subir a stack

Edite `deploy/parke-games.stack.yml` preenchendo os 2 placeholders restantes:
- `BETTER_AUTH_SECRET` (o hex gerado acima)
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` (mín. 8 caracteres) — é o login do painel

O `DATABASE_URL` já aponta para o Postgres do cluster (`postgres:5432/parke`).

> O arquivo carrega a senha do Postgres de produção — o repositório precisa continuar **privado**.

Depois, no Portainer (Stacks → Add stack → cole o YAML) ou via CLI:

```bash
docker stack deploy -c deploy/parke-games.stack.yml --with-registry-auth parke_games
```

## 4. Login do admin

**Não existe cadastro público** — `disableSignUp: true` em `lib/auth/index.ts`. O admin é criado no **primeiro boot** a partir de `ADMIN_EMAIL`/`ADMIN_PASSWORD` da stack (`instrumentation.ts` → `lib/auth/bootstrap.ts`). É só entrar em `https://parke.paulapeclat.com.br/login` com essas credenciais.

Novos acessos saem de **Admin → Usuários** no painel.

> A criação é **idempotente**: se o e-mail já existir, nada é alterado — inclusive a senha. Trocar `ADMIN_PASSWORD` na stack **não** reseta a senha de quem já existe; use o painel (Admin → Usuários → editar) para isso.

## 5. Operação

```bash
# estado / logs
docker service ps parke_games_parke_games_app --no-trunc
docker service logs -f --tail 100 parke_games_parke_games_app

# saúde
curl -s https://parke.paulapeclat.com.br/api/health

# rollback
docker service update --rollback parke_games_parke_games_app

# deploy manual de uma versão específica
docker service update --with-registry-auth \
  --image docker.io/alesantos175/parke:1.4 \
  --update-order start-first --update-failure-action rollback \
  parke_games_parke_games_app
```

## Como funciona por dentro

- **Migrations**: o entrypoint roda `prisma migrate deploy` a cada boot (idempotente) antes de subir o Next. O CLI do Prisma mora isolado em `/opt/prisma` com as dependências dele.
- **Admin**: criado no boot do Next (`instrumentation.ts`), depois das migrations. Escreve `user` + `account` direto, com a senha hasheada pelo próprio hasher do Better Auth — por isso o login valida normalmente mesmo sem endpoint de cadastro.
- **Dados em runtime**: a app grava imagens em `public/uploads` e bundles jogáveis em `public/games`. Ambos são **volumes** (`parke_games_uploads`, `parke_games_bundles`) — sem eles, todo jogo publicado sumiria no próximo deploy.
- **`replicas: 1` é obrigatório** enquanto os volumes forem locais: uma segunda réplica em outro nó não enxergaria os jogos. Para escalar, migre os dois diretórios para storage compartilhado (NFS) ou S3/MinIO.
- **Healthcheck**: `GET /api/health` (pinga o Postgres). O Swarm usa isso pra decidir se a task subiu; com `start-first`, uma imagem quebrada não derruba a versão atual.
