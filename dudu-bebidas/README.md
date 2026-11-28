# Site + Admin

Loja online (catálogo, carrinho, checkout, acompanhamento do pedido), painel
admin da loja (`/admin`) e app do entregador (`/entregador`). React 19 + Vite,
dados no Supabase. Deploy na Vercel a cada push na `main`.

## Rodar

```bash
npm install
npm run dev        # usa .env.development (ambiente de teste)
```

## Testes

```bash
npm test           # Vitest: site, admin, PDV e edge functions
npm run lint
npm run test:db    # pgTAP no Supabase local (Docker) — ver db-tests/README.md
```

## Pastas

| Pasta | O que é |
|---|---|
| `src/` | Site, admin e entregador |
| `src/brands/` | Marca de cada loja (cores, logo, textos) |
| `pdv-desktop/` | PDV (app Tauri instalável) |
| `supabase/functions/` | Edge functions |
| `supabase/migrations/` | Migrations (fora do Git) |
| `db-tests/` | Testes do banco |
