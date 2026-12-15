# Contrato: fontes externas (mudanças da 002)

Este contrato estende o [contrato da 001](../../001-gas-price-map/contracts/fontes-externas.md).
As regras de envelope, paginação, cabeçalho, `PERÍODO`, CNPJ, preço e data continuam iguais.
Qualquer desvio é rejeição ou falha da fonte, nunca correção por palpite (Princípio I).

## API Revendedores da ANP: o campo `produtos`

**Formato esperado** (R2): um array de objetos.

| Campo do item | Regra |
|---|---|
| `produto` | Texto. É comparado, depois de normalizado (sem acento, maiúsculas e espaços aparados), com a tabela de nomes do [data-model](../data-model.md#combustível-identificador-canônico). |
| `qtdeBicos` | Inteiro ≥ 0. O item só conta como "vendido" com `qtdeBicos > 0`. |
| `tancagem`, `unidMedidaTancagem` | Ignorados. |

**Resultado**: `PostoNormalizado.combustiveis`, sem repetição e na ordem fixa.

| Situação | Tratamento |
|---|---|
| Nome fora da tabela (premium, aviação, MGO, nome novo) | Ignorado, sem erro. |
| `qtdeBicos = 0` | O item não conta. Hoje isso só acontece no GNV, em 41 postos. |
| `produtos` ausente, fora do formato de array, ou com item sem `produto` (texto) ou `qtdeBicos` (inteiro ≥ 0) | O posto **continua válido**, com `combustiveis = []`, e entra na contagem `produtos_invalidos`. Ele não é rejeitado, para não ser desativado (R2). |

Os demais campos do registro seguem as regras da 001.

## Arquivo semanal do LPC: a linha (`LinhaLpc`)

**Filtro**: valem só as linhas de `ESTADO = PERNAMBUCO` e de um município da RMR. O `PRODUTO` é
comparado (aparado e em maiúsculas) com os seis nomes do LPC:
- `GASOLINA COMUM`;
- `GASOLINA ADITIVADA`;
- `ETANOL`;
- `DIESEL S10`;
- `DIESEL S500`;
- `GNV`.

As linhas da RMR com qualquer outro produto (`GLP`, ou um nome novo) são ignoradas **e contadas
por nome** em `ignoradas_na_regiao`, sem virar rejeição (FR-001). As linhas de fora da RMR são
ignoradas, como na 001.

| Coluna | Regra | Se inválido |
|---|---|---|
| `PRODUTO` | Um dos seis nomes acima. Vira o `combustivel` da linha. | Ignora e conta em `ignoradas_na_regiao`. |
| `UNIDADE DE MEDIDA` | `R$ / m³` para `GNV`; `R$ / litro` para os outros cinco. | Rejeita (`unidade_inesperada`). |
| `CNPJ`, `PREÇO DE REVENDA`, `DATA DA COLETA` | Iguais à 001. | Iguais à 001. |

**Duplicidade**: a chave passa a ser `(cnpj, combustivel, data)`. O mesmo posto pode ter, na mesma
data, uma linha de cada combustível. Duas linhas do **mesmo** combustível com preços diferentes
levam à rejeição das duas (`conflito_mesma_data`).

## Série histórica semestral

Continua como plano B, sem implementação (R4). Se for usada um dia, os nomes de produto dela
precisam de uma tabela própria de mapeamento, registrada no plano.
