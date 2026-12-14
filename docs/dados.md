# Dados, API e operação

## Arquivo demonstrativo

A demonstração reproduz um recorte histórico de dados publicados por terceiros. O acesso direto aos portais oficiais não foi possível durante a implementação. Antes de redistribuir comercialmente, confira permissões de uso, metadados e valores junto às fontes originais.

| Arquivo público | Recorte usado |
| --- | --- |
| [Dados_Ceasa_Preco.xlsx](https://github.com/thalisreboucas/Previsao_ceasa_ce/blob/af98257704aa98d3b06cba6d8832b8b6b025adf2/Dados_Ceasa_Preco.xlsx) | CEASA-CE, atribuída à Conab pelo autor thalisreboucas. Apenas aba DW, valores diários desde 2020 até 29/03/2023. Excluímos datas duplicadas por produto e unidade e não usamos abas de previsões. |
| [SerieTemporalPreçoProduto.xlsx](https://github.com/SeignerAfonso/Pre-os-2005a2021/blob/686dbe8d274322841519bf7b3f6cb0fd36931270/SerieTemporalPre%C3%A7oProduto.xlsx) | CEASA-RJ via SeignerAfonso, preços nominais mensais de 2020 e 2021 em kg. Excluímos nomes ambíguos e produtos com unidade incompatível no Ceará. |

O recorte ampliado inclui as 47 séries diárias identificadas na aba DW desde 2020. Os 31 novos rótulos têm mapeamento explícito em `scripts/archive.py`. Por exemplo, MILHO VERDE fica separado do grão seco, e BANANA NANICA da BANANA PRATA. Mantivemos as 13 séries mensais do RJ originalmente conferidas. A ampliação não usa os anexos privados da Agrolink.

As planilhas não permitem confirmar horário, classe, método de cultivo ou certificação. A interface sinaliza essas ausências. O mês aparece como AAAA-MM e não equivale a uma cotação do primeiro dia. O gráfico usa o início do mês apenas como coordenada. Registros ausentes não são preenchidos. A ligação entre pontos é visual. Os arquivos não devem ser promovidos para a fila de produção.

Para reproduzir o recorte, baixe as duas planilhas nas revisões vinculadas, instale `openpyxl==3.1.5` em um ambiente virtual e execute na raiz

```sh
python3 scripts/archive.py Dados_Ceasa_Preco.xlsx SerieTemporalPreçoProduto.xlsx
```

O gerador valida os dois SHA-256 antes de ler as planilhas e substitui `data/archive.json`. A operação cotidiana usa o JSON versionado e dispensa openpyxl.

## Metodologia

A variação compara as últimas duas observações da série. Cada ponto tem seu próprio período, que pode ser diário ou mensal. A mudança de período do gráfico afeta as estatísticas e o histórico exibidos. A média móvel aritmética usa sete observações do período ou, no modo de velas, sete fechamentos semanais disponíveis. O desvio padrão é populacional, em reais por unidade. Para sazonalidade, calculamos a média em cada ano-mês disponível e depois a média desses resultados para cada mês do calendário. Não há correção monetária nem ponderação por volume.

A comparação reúne o mesmo produto, unidade, qualidade e cultivo no mesmo mês. Usa o preço mensal publicado ou a média simples dos registros diários disponíveis. Pode haver amostras incompletas. A qualidade desconhecida permite somente uma comparação indicativa. O painel não converte caixas, dúzias ou unidades em kg.

### Velas semanais

O gráfico agrupa apenas dados diários do período escolhido, de segunda a domingo em UTC. A abertura e o fechamento correspondem à primeira e à última observação disponíveis na semana. A máxima e a mínima correspondem aos extremos observados. A vela fica na data da última observação. O cursor mostra as datas e a contagem de dias usados. Não há inferência de preço intradiário, volume, negócio ou dia ausente.

Semanas com menos de dois registros ficam fora das velas. São necessárias duas semanas elegíveis, incluindo a mais recente. Do contrário, o gráfico usa área como alternativa. As séries mensais não geram velas. A variação no cabeçalho, as estatísticas, o histórico e o JSON continuam usando observações originais.

### Prévia de negociações

Preço e quantidade começam vazios. O mercado da tela é apenas uma referência. Uma troca de unidade limpa ambos os campos. A prévia aceita até duas casas decimais em reais e três em kg, L ou t. As demais unidades exigem quantidades inteiras. O cálculo multiplica o preço em centavos pela quantidade e arredonda o total uma vez ao centavo mais próximo. A interface rejeita totais inferiores a meio centavo e produtos fora da precisão inteira segura.

O total bruto exclui frete, impostos, custos e ajustes por prazo. A estimativa em USDT divide o total em reais pela taxa USDT/BRL vigente e desaparece se a taxa expirar. O navegador não envia os dados simulados para a API. O resumo e o simulador de barter são independentes.

## Ingestão dos boletins

Obtenha o arquivo original com o publicador e preserve sua URL HTTPS. O fluxo é manual por arquivo e série. O [Prohort da Conab](https://www.gov.br/conab/pt-br/atuacao/informacoes-agropecuarias/hortigranjeiros-prohort/arquivo-de-dados/arquivos-de-dados) usa arquivo diário em Latin-1, separado por ponto e vírgula, com `dsc_produto;dsc_ceasa;sig_unidade_medida;data_preco;preco_diario` e datas AAAA/MM/DD. Confirme o layout do boletim antes de carregar. Para CEASAs normalize o CSV em UTF-8 com o cabeçalho abaixo e datas AAAA-MM-DD. Converta apenas o formato, preservando preço, unidade e período originais.

```csv
produto;ceasa;unidade;data;preco;qualidade;horario;cultivo
```

Os últimos três campos são opcionais. Use hora com deslocamento UTC, como HH:MM:SS-03:00, apenas se conhecida. Cultivo aceita orgânico ou convencional quando explícito. Valores ausentes permanecem desconhecidos. As unidades aceitas são `kg`, `dz`, `un`, `l` (litro), `t` (tonelada), `sc50` e `sc60` (sacas de 50 e 60 kg), `cx20` e `cx22` (caixas de 20 e 22 kg), `arroba15` (15 kg) e `cab` (cabeça). Aplique a migração 004 para receber as novas unidades. Use o código exato do arquivo normalizado no argumento `--unit`. Preserve o documento original e confirme o peso líquido das embalagens. Não se presume o peso de uma saca sem especificação. A moeda deve ser BRL. O nome normalizado precisa corresponder a um identificador de `src/lib/market.ts`. Não descarte variedade ou classe para forçar uma correspondência.

Defina `FONTE_URL` com o link real do arquivo e `MERCADO` com a grafia exata do boletim. Ajuste o recorte e a UF. Cada comando abaixo é uma simulação que lê um arquivo local e calcula contagem, média e desvio por cultivo e qualidade.

```sh
python3 scripts/ingest.py Prohort-Dirio.txt --source Conab --market "$MERCADO" --region CE --product tomate --since 2023-01-01 --url "$FONTE_URL"
python3 scripts/ingest.py boletim.csv --source CEASA --market "$MERCADO" --region RJ --product tomate --since 2023-01-01 --url "$FONTE_URL"
```

Para enfileirar, injete `ADMIN_TOKEN` no ambiente do processo e acrescente `--submit "$SITE_URL/api/admin"` ao comando. Use apenas o servidor confiável do AgroDeri. O envio exige HTTPS fora da máquina local e não segue redirecionamentos. Cada lote tem no máximo 500 itens. Uma falha posterior não desfaz lotes anteriores. Reenviar o mesmo arquivo não sobrescreve registros. Confira contagens e duplicatas.

## API

- `GET /api/v1/quotes?product=tomate&market=CEASA-CE&from=2023-01-01&to=2023-03-29&limit=100&offset=0` retorna `demo`, `currency`, `count`, `nextOffset` e `data`. Filtros opcionais, datas inclusivas. Para séries mensais vale o mês da data. O limite conta observações, padrão 500 e máximo 1000. Continue com o deslocamento retornado até receber null. Uma série pode ocupar várias páginas. Consulte um intervalo fechado para reduzir mudanças durante a leitura.
- Cada série registra produto, mercado, região, unidade, qualidade, cultivo, frequência e fonte. Cada ponto traz `period`, `price`, `observedAt`, `importedAt` e `url`. Os horários são UTC ou null. O horário de importação não substitui o da observação.
- `GET /api/v1/akin` lê `agro.akin` e devolve `available` e `data`. Um publicador autorizado deve fornecer dia, valor oficial, versão da metodologia e URL HTTPS. A aplicação não calcula valores provisórios.
- `/api/admin` exige Authorization Bearer em todas as operações. POST recebe um array conforme `src/lib/validation.ts`. GET devolve até 100 pendências. PATCH recebe um UUID em `id` e `status` igual a `approved` ou `rejected`. Decisão repetida ou concorrente retorna 409.

## Catálogo e referência USDT

`GET /api/v1/products` retorna os identificadores, nomes e categorias em pt, en e es. A presença no catálogo não atesta cobertura. Consulte `/api/v1/quotes?product=soja` para verificar a série disponível. Em produção só há observações aprovadas.

`GET /api/v1/usdt` consulta o par spot USDTBRL na API pública de dados da Binance. Se necessário, usa o preço agregado de Tether em BRL da CoinGecko. O retorno informa `pair`, `source`, `price` (BRL por USDT), `change24h` (percentual ou nulo) e `observedAt` (milissegundos Unix). O horário corresponde ao fechamento da janela da Binance ou à última atualização fornecida pela CoinGecko. A taxa é indicativa. USDT pode se afastar do dólar americano.

O servidor limita cada tentativa a 3,5 segundos. Respostas válidas têm cache compartilhado de 30 segundos. A interface verifica a cada 60 segundos, ao retomar a aba e pelo botão de atualização. Horários futuros ou com cinco minutos ou mais, valores inválidos e pares incorretos são descartados. Sem fonte válida, o endpoint retorna HTTP 503 com `available: false`. A interface não presume paridade e remove a taxa vencida do cálculo. O painel de referência fica separado da identificação de dados agrícolas demonstrativos.

Antes de divulgar, validar a resposta das APIs na região de implantação, os termos de redistribuição e a frequência permitida por cada provedor. Endereços e formatos usados ficam em `src/lib/usdt.ts` e `src/lib/usdt-source.ts`.

## Simulação de barter e proteção parcial

O usuário informa custos e preço líquido. Nenhum valor histórico preenche o formulário. Em USDT, o custo em reais é o valor informado multiplicado pela referência do painel ou pela taxa hipotética marcada explicitamente no simulador. Não enviamos os campos ao servidor nem armazenamos contratos.

- Sejam C o custo em reais, P o preço líquido em reais por unidade e d a queda hipotética em fração. Comparamos C / P e C / [P × (1 − d)], arredondando para cima em unidades inteiras ou milésimos de kg, L ou t.
- Para volume V, a porcentagem da colheita usa a quantidade arredondada dividida por V. Uma fração de volume com preço combinado é arredondada para baixo para obter a quantidade F.
- Sem acordo, o saldo é V × P × (1 − d) − C. Com acordo, o saldo é F × P + (V − F) × P × (1 − d) − C. O preço da parcela combinada é o informado pelo usuário. O câmbio é o mesmo nos dois cenários. A suposição de entrega integral pode falhar em caso de quebra de safra.
- O saldo considera apenas os insumos informados. O cenário não inclui prêmios de opções, custos de contrato, impostos adicionais ou inadimplência. Não há recomendação, travamento real, custódia, ordens ou emissão de derivativos.

## Operação

No menu do terminal, abra **Validação de cotações**. Informe o token apenas em sessão confiável. Ele permanece em memória enquanto o painel está montado. Compare o preço, a data, a unidade, a região, o cultivo e a qualidade com o boletim vinculado. Aprove ou rejeite e recarregue o terminal para ver a publicação. A decisão fica registrada com horário. A chave de unicidade inclui produto, mercado, região, unidade, classe, cultivo, fonte e data. Correções de decisões e revisões de fontes exigem intervenção controlada no banco nesta versão.

A migração 002 cria o papel de servidor `agroderi_runtime` com leitura das duas tabelas, inserção de pendências e atualização apenas de status e horário de revisão. O papel não pode modificar os preços, excluir cotações, reabrir decisões ou escrever no Índice Akin. Mantenha o esquema fora da Data API. Não conceda acesso a anon ou authenticated.

Em uma sessão administrativa segura de psql, execute `\password agroderi_runtime` e defina a senha sem incluí-la no código ou no histórico de comandos. Na URI do pooler de transações fornecida pelo Supabase, substitua o usuário pelo nome `agroderi_runtime.<referência-do-projeto>` e use a senha do papel codificada para URL. Preserve o host e a porta indicados pelo Supabase. Salve como `DATABASE_URL` sensível na Vercel. As conexões externas validam o certificado TLS. Se necessário, use a CA obtida no painel do projeto em `SUPABASE_CA_CERT`.

Os tokens de gerenciamento da Vercel e do Supabase são usados apenas para provisionamento. Não os envie para o aplicativo. No deploy, valide que `/api/v1/quotes?limit=1` retorna `demo: false`, que `/api/v1/akin` responde e que `/api/admin` sem autenticação retorna 401 quando o token administrativo estiver configurado. O token administrativo é compartilhado nesta versão. Antes de operação multiusuário, adote contas individuais com auditoria, limitação de requisições e rotação de segredos.
