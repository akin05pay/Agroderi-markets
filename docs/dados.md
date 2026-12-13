# Dados, API e operação

## Arquivo demonstrativo

A demonstração reproduz um recorte histórico de dados publicados por terceiros. O acesso direto aos portais oficiais não foi possível durante a implementação. Antes de redistribuir comercialmente, confira permissões de uso, metadados e valores junto às fontes originais.

| Arquivo público | Recorte usado |
| --- | --- |
| [Dados_Ceasa_Preco.xlsx](https://github.com/thalisreboucas/Previsao_ceasa_ce/blob/af98257704aa98d3b06cba6d8832b8b6b025adf2/Dados_Ceasa_Preco.xlsx) | CEASA-CE, atribuída à Conab pelo autor thalisreboucas. Apenas aba DW, valores diários desde 2020 até 29/03/2023. Excluímos datas duplicadas por produto e unidade e não usamos abas de previsões. |
| [SerieTemporalPreçoProduto.xlsx](https://github.com/SeignerAfonso/Pre-os-2005a2021/blob/686dbe8d274322841519bf7b3f6cb0fd36931270/SerieTemporalPre%C3%A7oProduto.xlsx) | CEASA-RJ via SeignerAfonso, preços nominais mensais de 2020 e 2021 em kg. Excluímos nomes ambíguos e produtos com unidade incompatível no Ceará. |

As planilhas não permitem confirmar horário, classe, método de cultivo ou certificação. A interface sinaliza essas ausências. O mês aparece como AAAA-MM e não equivale a uma cotação do primeiro dia. O gráfico usa o início do mês apenas como coordenada. Registros ausentes não são preenchidos. A ligação entre pontos é visual. Os arquivos não devem ser promovidos para a fila de produção.

Para reproduzir o recorte, baixe as duas planilhas nas revisões vinculadas, instale `openpyxl==3.1.5` em um ambiente virtual e execute na raiz

```sh
python3 scripts/archive.py Dados_Ceasa_Preco.xlsx SerieTemporalPreçoProduto.xlsx
```

O gerador valida os dois SHA-256 antes de ler as planilhas e substitui `data/archive.json`. A operação cotidiana usa o JSON versionado e dispensa openpyxl.

## Metodologia

A variação compara as últimas duas observações da série. Cada ponto tem seu próprio período, que pode ser diário ou mensal. A mudança de período do gráfico afeta as estatísticas e o histórico exibidos. A média móvel aritmética usa sete observações visíveis. O desvio padrão é populacional, em reais por unidade. Para sazonalidade, calculamos a média em cada ano-mês disponível e depois a média desses resultados para cada mês do calendário. Não há correção monetária nem ponderação por volume.

A comparação reúne o mesmo produto, unidade, qualidade e cultivo no mesmo mês. Usa o preço mensal publicado ou a média simples dos registros diários disponíveis. Pode haver amostras incompletas. A qualidade desconhecida permite somente uma comparação indicativa. O painel não converte caixas, dúzias ou unidades em kg.

## Ingestão dos boletins

Obtenha o arquivo original com o publicador e preserve sua URL HTTPS. O fluxo é manual por arquivo e série. O [Prohort da Conab](https://www.gov.br/conab/pt-br/atuacao/informacoes-agropecuarias/hortigranjeiros-prohort/arquivo-de-dados/arquivos-de-dados) usa arquivo diário em Latin-1, separado por ponto e vírgula, com `dsc_produto;dsc_ceasa;sig_unidade_medida;data_preco;preco_diario` e datas AAAA/MM/DD. Confirme o layout do boletim antes de carregar. Para CEASAs normalize o CSV em UTF-8 com o cabeçalho abaixo e datas AAAA-MM-DD. Converta apenas o formato, preservando preço, unidade e período originais.

```csv
produto;ceasa;unidade;data;preco;qualidade;horario;cultivo
```

Os últimos três campos são opcionais. Use hora com deslocamento UTC, como HH:MM:SS-03:00, apenas se conhecida. Cultivo aceita orgânico ou convencional quando explícito. Valores ausentes permanecem desconhecidos. Unidades aceitas são kg, dz e un. A moeda deve ser BRL. O nome normalizado precisa corresponder a um identificador de `src/lib/market.ts`. Não descarte variedade ou classe para forçar uma correspondência.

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

## Operação

No menu do terminal, abra **Validação de cotações**. Informe o token apenas em sessão confiável. Ele permanece em memória enquanto o painel está montado. Compare o preço, a data, a unidade, a região, o cultivo e a qualidade com o boletim vinculado. Aprove ou rejeite e recarregue o terminal para ver a publicação. A decisão fica registrada com horário. A chave de unicidade inclui produto, mercado, região, unidade, classe, cultivo, fonte e data. Correções de decisões e revisões de fontes exigem intervenção controlada no banco nesta versão.

A migração 002 cria o papel de servidor `agroderi_runtime` com leitura das duas tabelas, inserção de pendências e atualização apenas de status e horário de revisão. O papel não pode modificar os preços, excluir cotações, reabrir decisões ou escrever no Índice Akin. Mantenha o esquema fora da Data API. Não conceda acesso a anon ou authenticated.

Em uma sessão administrativa segura de psql, execute `\password agroderi_runtime` e defina a senha sem incluí-la no código ou no histórico de comandos. Na URI do pooler de transações fornecida pelo Supabase, substitua o usuário pelo nome `agroderi_runtime.<referência-do-projeto>` e use a senha do papel codificada para URL. Preserve o host e a porta indicados pelo Supabase. Salve como `DATABASE_URL` sensível na Vercel. As conexões externas validam o certificado TLS. Se necessário, use a CA obtida no painel do projeto em `SUPABASE_CA_CERT`.

Os tokens de gerenciamento da Vercel e do Supabase são usados apenas para provisionamento. Não os envie para o aplicativo. No deploy, valide que `/api/v1/quotes?limit=1` retorna `demo: false`, que `/api/v1/akin` responde e que `/api/admin` sem autenticação retorna 401 quando o token administrativo estiver configurado. O token administrativo é compartilhado nesta versão. Antes de operação multiusuário, adote contas individuais com auditoria, limitação de requisições e rotação de segredos.

## Agrolink

Este piloto cobre **banana-prata em R$/kg** por UF e Brasil. A rota e o formato do histórico são hipóteses de integração baseadas em [um exemplo público de coleta de outros produtos](https://github.com/NataliGomezL/BRA_prices_cattle). A disponibilidade da banana-prata, os termos de uso, a autorização de redistribuição e o HTML atual ainda precisam de verificação no portal. Não há agendamento nem dados da Agrolink no arquivo demonstrativo.

Instale os pacotes opcionais em um ambiente virtual e rode os testes sem rede a partir da raiz.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r scripts/requirements.txt
python3 -m unittest discover -s tests -p 'agrolink_test.py'
```

Confirme os termos do publicador antes de coletar. O comando abaixo tenta localizar um link único para o Ceará no catálogo público. Imprime JSON na saída padrão, sem gravar no banco.

```sh
python3 -m scripts.agrolink --state ce --since 2015-01
```

Se o link não aparecer no catálogo, use a URL real da página em `AGROLINK_URL`. Use apenas o histórico público de banana-prata da UF desejada. Se tiver uma cópia autorizada do HTML com a tabela, use a opção offline. O arquivo deve corresponder à URL indicada.

```sh
python3 -m scripts.agrolink --url "$AGROLINK_URL"
python3 -m scripts.agrolink --url "$AGROLINK_URL" --html historico.html
```

- O modo online consulta robots.txt, respeita proibições e intervalos e limita a consulta a um catálogo e uma página de histórico. Não segue redirecionamentos nem acessa sessões autenticadas. Se houver bloqueio, pare a coleta. O modo offline não faz requisições ao portal.
- A tabela precisa de cabeçalhos Mês/Ano, Estadual e Nacional, datas MM/AAAA e título de banana-prata por kg. Células vazias ou traços não geram preço. Unidades ambíguas, valores inválidos, datas futuras ou duplicidades interrompem o lote. O mês em curso fica de fora. Confira o preço, a moeda, o produto e o significado de cada coluna na fonte.
- As observações preservam `frequency=month`, período AAAA-MM, origem, URL, região e unidade. Horário de observação é nulo. Classe e cultivo são desconhecidos. O primeiro dia do mês é somente a chave de armazenamento no PostgreSQL. A tela de revisão e a API mantêm a precisão mensal. A comparação separa Agrolink das centrais de abastecimento. Nenhum valor alimenta o Índice Akin automaticamente.
- Para um envio autorizado, aplique a migração 003 após as duas anteriores e forneça `ADMIN_TOKEN` ao processo. Acrescente `--submit "$SITE_URL/api/admin"` apontando apenas para o servidor confiável do AgroDeri. Confira as pendências no painel. A série nacional é compartilhada entre as UFs, com duplicatas ignoradas e sem sobrescrever decisões anteriores.
