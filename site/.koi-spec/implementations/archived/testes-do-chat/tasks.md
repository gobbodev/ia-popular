# Testes do chat: execução

- [x] T01. API falsa e testes. Território: `e2e/`, `playwright.config.ts`. Evidência: 34 testes, 17 em cada tamanho de tela.
- [x] T02. Sabotagens: não salvar o histórico, ignorar o limite diário, botão de parar sem efeito, envio sem captcha e servidor do site sem repassar o cancelamento. Todas reprovadas. A última passou na primeira tentativa e gerou um teste novo.
- [x] T03. Pipeline. Território: `.github/workflows/site.yml`.

## Fechamento

- Data: 2026-12-22.
- Fora do escopo: página inicial, aviso de VPN, paletas e compartilhamento do resultado.
