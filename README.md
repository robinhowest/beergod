# BeerGod E-Commerce (`feat/ruby-brasil-sync`)

Arquitetura modular (`client/` + `server/`) com logística multi-origem (2 CEPs) e espelhamento de estoque da **Ruby Brasil** (`https://www.rubybr.com.br/api/products`) mantendo o banco de dados MongoDB original intacto.

## Estrutura do Projeto

- `client/` — Frontend React + Vite (vitrine, filtros rápidos por tamanho/versão/liga, carrinho multi-origem e painel admin).
- `server/` — Backend Express + Mongoose compatível com o MongoDB original (`DB_USER` / `DB_PASS` ou `MONGO_URI`).
- `src/Api/Api.cjs` — Ponte de compatibilidade para ambientes que iniciam via `src/Api/Api.cjs`.

## Preservação do Banco Original

- Nenhum auto-seed é executado automaticamente na inicialização do servidor.
- Todos os campos adicionados ao schema `Product` (`source`, `externalId`, `costPrice`, `league`, `club`, `season`, `shirtType`, `lastSyncedAt`) são opcionais.
- Produtos locais já cadastrados (`source !== 'ruby_brasil'`) **nunca** são alterados ou removidos pelo sincronizador.

## Espelhamento de Estoque Ruby Brasil

- **Fonte:** `GET https://www.rubybr.com.br/api/products` (configurável via `RUBY_API_URL`).
- **Rotas Admin protegidas:**
  - `GET /products/sync/ruby/status` — Contagem local vs Ruby Brasil e última sincronização.
  - `POST /products/sync/ruby/preview` — Pré-visualização ao vivo com cálculo de margem sem gravar no banco.
  - `POST /products/sync/ruby` — Executa upsert exclusivo em `source: 'ruby_brasil'` (`toOrder: true`, CEP `13054-971`) e pausa itens esgotados.
  - `DELETE /products/sync/ruby` — Remove somente itens espelhados (`source: 'ruby_brasil'`).
- **Auto-sync opcional:** Defina `RUBY_AUTO_SYNC_MINUTES=30` no `.env` do servidor (padrão `0` = apenas manual pelo painel admin).

## Como Rodar Localmente

```bash
# Backend
cd server
cp .env.example .env
npm install
npm start

# Frontend
cd client
cp .env.example .env
npm install
npm run dev
```
