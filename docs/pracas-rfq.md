# Preços regionais e termos demo

## Como conferir

Abra /pt/ovos ou /pt/tomate, escolha CEASA Salvador · BA e use o link SDE-BA junto ao preço. Confira o cabeçalho, a coluna MAIS COMUM e a linha do produto. O [boletim de 18/12/2026](https://www.ba.gov.br/sde/sites/site-sde/files/2026-12/18-12-2026.pdf) traz ovos brancos extra por R$ 170 a caixa de 30 dúzias e tomate extra por R$ 220 a caixa de 20 a 22 kg. Nenhum preço foi dividido pelo peso. A hora de emissão impressa não prova a hora de publicação. A coleta fica em UTC.

A série de ovos da CEASA-CE continua em separado, com R$ 8 por dúzia em 29/03/2023 no arquivo Conab via thalisreboucas. A página principal de www.ceasa-ce.com.br e as tentativas de abrir boletins retornaram 503 nesta coleta. A [planilha mensal da CEASA-CE](https://files.ceasa-ce.com.br/nuple/principais_produtos/ppmensais-2026.html) informa volume comercializado em toneladas e reúne Maracanaú, Ibiapaba e Cariri. Ela não fornece uma cotação de ovos equivalente.

O painel AKIN mostra a última observação diária do próprio produto, praça, classificação e embalagem nos sete dias de calendário locais incluindo hoje. Em **Como conferir** aparecem versão da leitura, janela, fonte e contagem. Observações antigas continuam consultáveis. O cartão mostra uma referência simples em reais. A tabela agro.akin só comporta pontos por dia com descrição e link. Não há série regional aprovada nem base oficial por praça. O índice geral e a API existente continuam independentes. O gráfico comparativo usa datas dos boletins e do cenário de cada RFQ, sem preencher lacunas. Não se usa câmbio atual em preço antigo.

## Coleta sem visitas

Python 3.12 e pdftotext de poppler-utils são necessários. Execute `python3 scripts/salvador.py`. O coletor segue os oito primeiros links da [lista oficial](https://www.ba.gov.br/sde/boletim-informativo-ceasa-periodo-eleitoral), valida data, praça, colunas e intervalo de preços e grava data/salvador.json de forma atômica. Mantém versões anteriores de correções e pula repetições. Revisa os últimos oito boletins em cada execução. Correções mais antigas exigem ampliar a janela. Se a fonte ficar indisponível, o arquivo anterior continua válido. As observações permanecem pendentes de revisão, fora de agro.quotes.

A agenda não foi ativada no servidor. Num executor persistente com fuso UTC, instale as dependências acima, configure um checkout limpo exclusivo dessa branch com permissão de push e adicione ao crontab, ajustando o caminho:

```cron
30 19 * * * flock -n /tmp/agro-salvador.lock /srv/Agroderi-markets/scripts/refresh-preview.sh
```

O horário equivale a 16h30 em Salvador, inclusive fins de semana. A lista consultada teve publicações principalmente às segundas, quartas e sextas. O script só sincroniza feat/akin-pracas-rfq. A prévia incorpora o JSON durante o build. Para atualizar a URL da branch automaticamente, também é preciso autorizar o autor do commit no projeto Vercel para builds de Preview ou disparar um deploy de Preview do SHA novo após o push. A URL de um deploy específico é imutável. Não há tarefa nem escrita de produção.

## Relatos

A prévia usa localStorage com histórico, rejeição de repetidos e até dez relatos por hora. A identificação de teste local fica no formulário. Ofertas e negócios têm tipos diferentes. Nenhum relato entra no gráfico de boletins, no índice ou na liquidação. Não existe amostra regional independente aprovada para calcular uma faixa.

Para persistência opcional, use um PostgreSQL de teste isolado, aplique supabase/migrations/005_reports.sql e defina ORACLE_DATABASE_URL apenas em Preview. A conta de serviço precisa de uso do esquema e da sequência, leitura e inserção em agro.reports e política RLS correspondente. Não conceda acesso público. O endpoint usa cookie HTTP-only de 30 dias e trava por participante na transação. O controle por navegador não verifica independência entre participantes. A revisão é feita com um papel autorizado no banco, por exemplo `UPDATE agro.reports SET status='accepted' WHERE id=42 AND status='pending'`. A trigger registra papel, decisão e horário. Não há promoção automática.

## Simulação e conciliação

Em **Negociar contrato**, aceite as datas sugeridas ou escolha dois boletins. Selecione direção e caixas, peça a cotação, confira a resposta da mesa, aceite e avance ao vencimento. No exemplo de 16 a 18/12, uma caixa de tomate inicia a R$ 220. A compra a R$ 222,20 reserva 44,44 USDT de teste com a hipótese fixa de R$ 5 por USDT. O acerto a R$ 220 resulta em −R$ 2,20 ou −0,44 USDT. Sem boletim correspondente, a posição permanece pendente. Uma nova tentativa pode liquidar após a atualização. O relógio é individual por posição.

O livro RFQ e o Trader Demo usam a mesma conta de sessão em centavos de real. Créditos virtuais completam margem sem compor o resultado. Reiniciar o treino também limpa as RFQs. A mesa tem 100 caixas de capacidade compartilhada entre compra e venda e 40 em tesouraria separada por ativo. As primeiras 50 têm spread de 1% por lado, as demais de 2%. O preço médio é arredondado ao centavo. A obrigação bloqueia capacidade, sem criar tokens ou alterar o estoque total. Não existe roteamento, pool AMM, RLP, clearing externo ou custódia. AGD é apenas a unidade utilitária legada do treino.

O simulador de contratos e RFQ física anterior permanece em Negociações. O Trader Demo tradicional mantém preços aleatórios, spot, termo, futuros por ajuste acumulado, swap fixo contra média, opções pelo intrínseco menos prêmio e perpétuo com funding. Os cenários de risco ilustram o primeiro tick. Só a nova RFQ de termo usa os boletins de Salvador. Não há ajuste diário real, ordem externa ou emissão.

## Rotina de revisão no GitHub

O fluxo Boletins de Salvador para revisão é independente do script de sincronização. Ao entrar na branch padrão com Actions habilitado, solicita uma coleta às 19h30 UTC, 16h30 em Salvador, e aceita execução manual. A execução usa somente leitura no repositório e guarda o JSON por 30 dias nos artefatos do GitHub. Compare com data/salvador.json e revise as diferenças em PR antes de atualizar o site. Cada execução parte do histórico versionado. O artefato não é uma base permanente.

## Minuta AKIN v0.2

A leitura física de sete dias continua separada do cálculo mensal proposto. O painel Metodologia proposta distingue quantas linhas existem no mês e quantos grupos foram validados. Os boletins SDE-BA estão em revisão. Ainda não há um conjunto de evidências independentes validadas conectado ao painel. A embalagem de ovos admite uma equivalência física por dúzia. A faixa de peso do tomate impede o preço por kg sem pesagem exata.

O módulo src/lib/akinPilot.ts recebe apenas dados normalizados por célula, mês, grupo e operação original. O chamador precisa verificar a documentação, o calendário de fechamento, a independência, as condições comerciais, a especificação, a unidade e o cadastro trimestral. O piloto retém extremos e suspende a apuração quando faltam mínimos. Ainda não há recurso de revisão manual dos extremos nem publicação de cesta nacional. Os exemplos de cálculo nos testes são sintéticos. Nem os relatos locais nem negociações simuladas alimentam o piloto.
