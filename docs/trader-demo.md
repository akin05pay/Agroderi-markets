# Trader Demo

Use o botão **Trader Demo** de um produto ou abra `/pt/soja?preview=trader`. Os mesmos controles estão disponíveis nas páginas em inglês e espanhol. **Negociações** continua abrindo o simulador estático de contratos e o pedido de cotação física (RFQ).

## Praticar

1. O gráfico inicia com 33 pontos fictícios. Uma sessão nova recebe 10.000 USDT virtuais à taxa hipotética de R$ 5 por USDT. Sessões antigas conservam as suas taxas.
2. A margem usa 1×, 2× ou 5×. Se faltar saldo, a diferença entra em créditos automáticos, separada dos resultados. Consulte o total na carteira.
3. A operação padrão é um futuro de 10 unidades com 60 ticks. Edite o lote ou escolha outra modalidade.
4. Escolha a modalidade, o volume e a direção. As quantidades e os lotes são inteiros de 1 a 10.000, com limite de um milhão de unidades por posição. O preço é contabilizado em centavos. Cada clique válido abre uma posição independente ao preço simulado daquele instante. A conta aceita até vinte posições simultâneas.
5. Veja os resultados em **Posições**. Venda o lote spot ou encerre uma posição. O saldo recebe a reserva mais o resultado. O histórico mostra até 50 encerramentos e 20 movimentos de créditos e conversão. O total realizado inclui toda a sessão.
6. Em **Carteira**, escolha **Reiniciar treino** e confirme para apagar todos os saldos, produtos, posições e históricos da aba.

## Preço, relógio e resultado

Cada tick altera o preço em um valor inteiro sorteado entre 1 e 5 centavos, com direção sorteada. O preço inverte o movimento se ultrapassaria a faixa de R$ 0,01 a R$ 1 milhão. A variação percentual usa o preço inicial. Mínima, máxima e gráfico usam até os últimos 80 pontos. Não há preço de mercado, previsão ou referência de execução.

A cada dois segundos, o simulador atualiza uma vez o produto selecionado e cada produto com posição aberta. Posições no mesmo produto compartilham o mesmo preço. Pausar interrompe todos os ativos. O controle de avanço manual gera um tick. Sair do simulador ou ocultar a aba suspende o relógio. O vencimento em 30, 60 ou 120 ticks é uma escala de treino, sem equivalência em dias úteis.

| Modalidade | Funcionamento |
| --- | --- |
| Spot | Compra e venda abrem posições independentes sem vencimento. Encerre cada uma em Posições. |
| Termo | A compra ganha a diferença do preço atual sobre o inicial vezes o volume. A venda inverte o sinal. |
| Futuro | O cálculo do termo usa o número de contratos multiplicado pelo lote. Sem ajustes diários ou simulação de chamada de margem. |
| Swap | A compra paga fixo na entrada e recebe a média aritmética de todos os ticks após a entrada. A venda inverte o sinal. Antes do primeiro tick a diferença é zero. |
| Opção | O titular de call recebe o excesso positivo do preço sobre o exercício. Na put recebe o excesso positivo do exercício sobre o preço. Desconta-se o prêmio unitário e multiplica-se pelo volume. O lançador tem sinal inverso. O encerramento manual simula vencimento imediato. O prêmio automático soma o valor intrínseco a 1% do preço multiplicado pela raiz de duração/60, com mínimo de um centavo de parcela temporal. |
| Perpétuo | Sem vencimento. A cada 30 ticks compradores pagam e vendedores recebem 0,1% do valor spot do volume, arredondado para cima em centavos. |

Os preços de entrada somam ao spot uma base fictícia de 0,4% para termos, 0,6% para futuros e 0,2% para swaps por 60 ticks. Termos e futuros convergem ao spot. O perpétuo mantém a diferença inicial de 0,1% em centavos. A alavancagem divide a reserva, exceto no pagamento integral do prêmio. A exposição depende do volume selecionado.

Termos, futuros e swaps usam o valor inicial sobre o volume como base. A compra de opção reserva o prêmio total. A venda de put reserva o exercício vezes o volume e a de call reserva o preço inicial vezes o volume. Em treino, a perda é limitada à reserva. Ao atingir esse limite em uma atualização, a posição encerra automaticamente, exceto opções compradas que podem recuperar valor até o vencimento. Na prática, as perdas podem superar a reserva, em especial na venda de calls descobertas. O modelo exclui liquidez, livro de ofertas, garantias reais, juros e custos.

## Isolamento

- Não há conexão de carteira, depósito ou pagamento. Movimentos antigos podem aparecer no histórico da aba.
- A conta mantém valores em centavos de real e exibe os equivalentes pelas taxas hipotéticas. O componente não usa as taxas do painel, nem envia dados de treino para cotações, RFQs, API, banco ou Índice Akin.
- A chave `agroderi.practice.v1` em `sessionStorage` permite retomar o treino na mesma aba. Falhas de armazenamento são sinalizadas. Uma sessão inválida é ignorada. O estado é local, modificável pelo próprio navegador e sem valor financeiro.
- A lógica de saldo, sorteio, posições e liquidação de treino está em `src/lib/paper.ts`. Os componentes estão em `src/components/paper`. Os testes de cálculo e de interface estão em `tests/paper.test.ts` e `tests/paper.spec.ts`.
