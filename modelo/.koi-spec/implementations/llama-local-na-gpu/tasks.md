# llama-server local na GPU: execução

## Onda 1: base
- [ ] T01 → P01, P02. Ajustar o script. Território: `modelo/src/run_llama_local.sh`. Verificar: log com as camadas na `CUDA0`; com um caminho de bibliotecas inválido, o aviso aparece.

## Onda 2: integração (depende de T01)
- [ ] T02 → P03. Repetir a avaliação. Território: `modelo/reports/eval-bolt-e4b-v1.31-llama-q4km-*`. Verificar: 24 respostas, com a GPU confirmada no log.

## Próximo passo
- Decidir as dúvidas abertas, congelar o plano e executar T01.

## Dúvidas abertas
- Sem GPU, o script deve parar ou seguir na CPU com aviso? Recomendação: parar, com uma variável para permitir a CPU de propósito.
- O relatório de 2026-12-20 deve ser substituído ou o novo ganha outro nome? Recomendação: outro nome, porque o antigo é citado no MVP arquivado.
