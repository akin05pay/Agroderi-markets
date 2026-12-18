# AgroDeri Markets · 18/12/2026

O PR #3 usa feat/culturas-usdt-barter. A recuperação começou em 1b2a489. O PR #2 contém o piloto independente da Agrolink. O histórico mensal permanece em revisão.

Abra /pt/soja?preview=trader para o [treino](docs/trader-demo.md). O preço do gráfico é o spot fictício. Cada instrumento usa a sua regra de entrada e liquidação. A taxa hipotética do treino é independente do USDT/BRL externo.

## Referências secundárias

Execute `python3 scripts/regional.py` com Python 3.12. Revise o diff antes de publicar. A coleta usa o último boletim de cada praça de PINOKIIO4444/informativo-agro e o arquivo docs/cotacao.json de Natan-027/CotacaoVIX quando completo e mais recente para Vitória. Só entram preços positivos com unidade. Preserva o preço comum por embalagem e a classificação disponível. Não normaliza para kg. As séries de data.json em reais incluem dois futuros, boi e milho.

O arquivo data/regional.json alimenta /api/v1/regional?product=tomate. A resposta é pendente de revisão e indica defasagem em relação ao dia de Brasília. Conferir mapeamentos, condições de uso e boletins originais antes de qualquer promoção a série aprovada. O PDF da Ceasa-GO de 17/12/2026 conferiu com o SHA-256 publicado, sem validação individual dos preços. As URLs secundárias em HEAD podem mudar. Os dados ficam congelados entre coletas.

O processo não grava no Supabase. Antes de importar novas unidades no banco, conferir a migração 004_product_units.sql. Não gravar segredos no repositório.
