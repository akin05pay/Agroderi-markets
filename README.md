# AgroDeri Markets — Powered by AKIN

Terminal de inteligência de mercados agrícolas em português, inglês e espanhol. O catálogo inclui 92 produtos em nove categorias, da horticultura à pecuária. As séries agrícolas usam BRL. A referência USDT/BRL aparece em separado. O projeto não movimenta dinheiro, ordens ou carteiras.

## Executar

Use Node.js 24, npm e Python 3.12. Na raiz do repositório, execute

```sh
npm ci
npm run dev
```

Abra a porta 3000 em `/pt/tomate`, `/en/tomate` ou `/es/tomate`. Sem variáveis, a aplicação usa **dados demonstrativos históricos**. São 31.483 registros de 47 produtos em duas planilhas públicas de terceiros, com datas entre 2020 e 2023. Não são preços atuais, nem dados oficiais validados pelo AgroDeri. A [documentação dos dados](docs/dados.md) registra procedência, lacunas, cálculos e importação.

- Em **Culturas e produtos**, filtre por categoria ou busque nomes nos três idiomas. Produtos sem série ficam disponíveis para acompanhamento e simulação, sem preço presumido.
- Em **Barter**, informe o custo dos insumos em BRL ou USDT e o preço líquido em reais por unidade. Acrescente a colheita estimada para comparar o saldo com e sem preço acordado para parte da safra. O cálculo é educativo e permanece no dispositivo.
- Em **Trader Demo**, abra `/pt/soja?preview=trader` ou selecione outro produto. Simule a carga em reais, informe taxas hipotéticas, compre AGD virtual e troque o saldo por USDT virtual. Informe um preço de partida para praticar com oscilações aleatórias. O [guia do Trader Demo](docs/trader-demo.md) explica os controles, a conta de treino por aba e as regras de encerramento. Não há gateway, depósito ou conexão real de carteira.
- Em **Negociações · Prévia**, abra **Contratos em reais**. Cada produto permite simular spot, termo, opções europeias, swap de preço e futuros. Digite o preço em BRL, USDT ou USD. O simulador mostra o valor em reais por unidade e a equivalência em USDT. Para USD, informe também a taxa hipotética USD/BRL. Se a referência de USDT estiver indisponível, escolha explicitamente uma taxa hipotética. Veja os [cálculos e limites](docs/dados.md#contratos-em-reais).
- Em **Físico · RFQ**, simule um pedido de cotação física, revise o valor bruto ou abra o simulador de barter. Uma RFQ solicita condições a outra parte. Nesta fase, a tela demonstra apenas a preparação do pedido.
- Abra `/pt/soja?preview=contracts` para contratos ou `/pt/tomate?preview=trade` para RFQ. O parâmetro `series` seleciona o mercado físico de referência. Os valores informados ficam apenas na memória da tela. Fechar ou trocar de módulo descarta o formulário. Não há envio de propostas, registro de ordens ou conexão de carteira.
- O painel de USDT tenta atualizar a cada minuto enquanto a página estiver visível. Confira fonte, horário UTC e disponibilidade. A tela não converte observações históricas com a taxa atual.
- Use a busca ou Ctrl/⌘ + K para trocar de produto. A estrela edita a lista salva no navegador.
- O gráfico aceita zoom, cursor, seleção de período, linha, área, barras, velas semanais, média móvel e exportação JSON. Toque em **Velas semanais** para conferir o cálculo. No celular, o ícone de lista leva aos favoritos e o de expansão abre o gráfico em tela cheia. A aba Histórico mostra os registros do período.
- O screener filtra por nome, mercado, categoria e cultivo. Preço e variação são ordenáveis. Confira as unidades e datas antes de interpretar a ordem.
- Em Comparar, escolha o mês comum às séries disponíveis. O Índice Akin fica vazio até receber a publicação oficial.
- A lista usa a primeira série disponível de cada produto. Use o seletor ao lado do produto para mudar o mercado no gráfico.
- A página de cada produto tem HTML renderizado no servidor, URL canônica e versões de idioma. Há também `/sitemap.xml` e `/robots.txt`.

## Validação local

```sh
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Se já houver Chromium instalado, substitua as duas últimas linhas por `CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e`. Os testes de API usam PostgreSQL efêmero via PGlite, sem acesso ao banco externo. O Playwright inicia a versão compilada na porta 3100 em modo demonstrativo. Para servir o build manualmente, use `npm start`.

## Supabase e Vercel

1. Crie um projeto Supabase ou PostgreSQL isolado. Aplique pelo editor SQL, uma única vez e nesta ordem, [001_markets.sql](supabase/migrations/001_markets.sql) e [002_runtime.sql](supabase/migrations/002_runtime.sql). O esquema privado `agro` tem RLS habilitada e não deve ser exposto pela Data API.
2. Use credenciais de servidor. A segunda migração cria o papel restrito `agroderi_runtime` sem senha. Defina uma senha exclusiva para o papel conforme [operação](docs/dados.md#operação) e use a URI desse papel em `DATABASE_URL` na Vercel. Com Supabase use o pooler de transações e TLS com certificado verificado. O cliente desativa prepared statements.
3. Importe o repositório na Vercel, com preset Next.js, raiz do projeto, Node 24.x, instalação `npm ci` e build `npm run build`. Defina as variáveis abaixo no ambiente correspondente. Localmente use `.env.local`. Mantenha bancos e tokens separados por ambiente.
4. Faça o deploy e verifique `/pt/tomate`, o sitemap e `/api/v1/quotes`. Antes de publicar dados reais confirme `demo: false`, importe e revise o primeiro boletim. O banco vazio gera telas sem cotações. Uma falha de conexão não deve alternar para dados demonstrativos.
5. O importador Python roda fora da Vercel. Não há coleta periódica automática nem segredos de produção incluídos.

Aplique também [004_product_units.sql](supabase/migrations/004_product_units.sql) antes de enviar cotações nas novas unidades. A migração é independente do piloto Agrolink e mantém os dados existentes. O catálogo, a taxa USDT e o simulador funcionam sem essa migração.

| Variável | Uso |
| --- | --- |
| SITE_URL | Origem pública HTTPS sem barra final, definida antes do build. Usa VERCEL_PROJECT_PRODUCTION_URL ou localhost por padrão. |
| DATABASE_URL | URI PostgreSQL do servidor com o papel dedicado. Tem prioridade sobre POSTGRES_URL. |
| POSTGRES_URL | Alternativa da integração Supabase na Vercel. Confira o papel e o banco antes de usá-la. Sem ambas as URIs, o modo demonstrativo é ativado e a moderação fica desabilitada. |
| SUPABASE_CA_CERT | Certificado público da autoridade certificadora do projeto, em PEM, se a cadeia TLS do servidor não usar uma raiz do sistema. |
| ADMIN_TOKEN | Segredo aleatório de alta entropia com pelo menos 32 caracteres. Sem ele a moderação responde 503. Nunca use o prefixo NEXT_PUBLIC. |

## Estrutura

- `src/app` contém páginas, metadados e rotas HTTP.
- `src/components` contém as telas, os controles do gráfico e o painel de validação.
- `src/lib` reúne catálogo, traduções, estatística, validação e persistência.
- `scripts` contém os fluxos de dados. [Consulte os contratos](docs/dados.md) antes de importar.
- `tests` cobre cálculos, importadores, migrações, permissões, API e navegação.

Gráficos com [TradingView Lightweight Charts™](https://www.tradingview.com/), Copyright (с) 2025 TradingView, Inc., licença Apache-2.0. As ilustrações de produtos são geradas para a interface e não documentam a qualidade de um lote.
