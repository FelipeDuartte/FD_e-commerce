# PDV

App de balcão instalável (Tauri + React): venda, caixa, histórico, clientes
(fiado), produtos, estoque, contas a pagar e relatórios. Um app só para todas
as lojas — a loja vem do login do operador.

## Rodar

```bash
npm install
npm run tauri dev
```

## Nova versão

Suba a versão em `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` e
`src-tauri/Cargo.lock` e rode o workflow **Build PDV Desktop** no GitHub.
O app instalado na loja se atualiza sozinho.

Os testes do PDV rodam junto com os do site (`npm test` na pasta de cima).
