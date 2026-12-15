# Contrato: leituras públicas no Supabase (mudanças da 002)

Este contrato estende o [contrato da 001](../../001-gas-price-map/contracts/supabase-rpc.md). As
regras gerais continuam valendo:
- só leitura, com a chave pública;
- `security invoker`;
- RLS;
- nenhuma posição de usuário como entrada.

A mudança segue o padrão "expandir e depois contrair" (R5):
- a **migration A** (expansão) mantém o que o site atual usa e vem em três arquivos, aplicados em
  momentos diferentes:
  - A1 (tabelas e colunas, antes do cadastro);
  - A2 (amplia o `detalhe_posto`, na US1);
  - A3 (cria o RPC novo do mapa, na US2);
- a **migration B**, aplicada só depois do deploy do front novo, remove o que ficou sem uso.

## `postos_com_combustiveis_na_area(oeste, sul, leste, norte)` (novo, migration A3)

**Chamada**: `supabase.rpc('postos_com_combustiveis_na_area', { oeste, sul, leste, norte })`

**Entrada**: a mesma do `postos_na_area` da 001: a área quantizada na grade de 0,02°, recortada à
RMR. Área inválida não devolve nada.

**Saída**:
- **Quais postos**: os postos `ativo` com `localizacao` não nula dentro da área, **todos**, vendam
  ou não o combustível escolhido. O filtro por combustível é do front (R3 e R5).
- **Ordem**: por `cnpj`.

| Campo | Tipo | Observação |
|---|---|---|
| `cnpj`, `nome`, `bandeira`, `municipio`, `lat`, `lng` | como na 001 | |
| `combustiveis` | `text[]` | A lista do cadastro (`postos.combustiveis`), na ordem fixa. Pode ser vazia. |
| `coletas` | `json` (objeto) | Uma chave por combustível **com coleta** no posto; sem coleta nenhuma, `{}`. |

**Formato de cada entrada de `coletas`**:

```json
{
  "etanol": {
    "preco_atual": 4.59, "data_atual": "2026-10-20",
    "fonte": "ANP – Levantamento de Preços de Combustíveis",
    "preco_anterior": 4.49, "data_anterior": "2026-10-13"
  },
  "gnv": {
    "preco_atual": 4.89, "data_atual": "2026-10-21",
    "fonte": "ANP – Levantamento de Preços de Combustíveis",
    "preco_anterior": null, "data_anterior": null
  }
}
```

- `preco_atual`, `data_atual` e `fonte` são os da coleta mais recente daquele combustível.
- `preco_anterior` e `data_anterior` são os da coleta imediatamente anterior **do mesmo
  combustível**, ou `null`.
- Os preços são `numeric`, e o GNV é por m³.

**No front** (`linha-postos.ts`), a linha é tratada como dado externo, como na 001:
- chave fora dos seis combustíveis: ignorada;
- entrada sem preço válido, sem data ou sem fonte: ignorada (o combustível fica sem coleta);
- linha sem CNPJ, nome ou coordenada: descartada.

**Desempenho** (R5):
- **Tamanho**: no pior caso, a RMR inteira, são cerca de 404 linhas e cerca de 230 KB sem
  compressão.
- **Consulta**: usa o índice GiST de `postos.localizacao` e o índice único de `precos` (`cnpj,
  produto, data_coleta`), com as duas coletas mais recentes por combustível.
- **Conferência**: o SC-004 confere o efeito na abertura do site.

## `detalhe_posto(p_cnpj)` (ampliado na migration A2, enxugado na migration B)

A entrada não muda, e o retorno continua `null` para um CNPJ inexistente. O JSON ganha duas
chaves:

```json
{
  "cnpj": "11694577000167",
  "nome": "IGUEP INCORPORADORA GUEDES PEREIRA LTDA",
  "bandeira": "VIBRA",
  "endereco": "AVENIDA ENG ABDIAS DE CARVALHO, 1142",
  "bairro": "PRADO",
  "municipio": "RECIFE",
  "lat": -8.06246,
  "lng": -34.91138,
  "ativo": true,
  "combustiveis": ["gasolina_comum", "etanol", "diesel_s10"],
  "historicos": {
    "gasolina_comum": [
      { "data": "2026-10-20", "preco": 6.59, "fonte": "ANP – Levantamento de Preços de Combustíveis" },
      { "data": "2026-10-13", "preco": 6.49, "fonte": "ANP – Levantamento de Preços de Combustíveis" }
    ],
    "etanol": [
      { "data": "2026-10-20", "preco": 4.59, "fonte": "ANP – Levantamento de Preços de Combustíveis" }
    ]
  },
  "coletas": [ "…igual à 001: só gasolina comum; sai na migration B…" ]
}
```

- **`combustiveis`**: a lista do cadastro, na ordem fixa.
- **`historicos`**: uma chave por combustível com coleta. Cada histórico vem completo, da coleta
  mais recente para a mais antiga (FR-011). Sem coleta nenhuma, `{}`.
- **`coletas`** (da 001): continua presente e igual até a migration B, para o front publicado não
  quebrar nem misturar combustíveis (R6). O front novo não lê esse campo.
- **No front** (`detalhe-rpc.ts`), o JSON é validado com Zod. Chaves de `historicos` fora dos seis
  combustíveis são ignoradas. Uma coleta fora do formato faz a validação falhar, e a tela mostra o
  erro em vez de um dado errado, como na 001.

## `cnpjs_postos_ativos()` e tabela `estado_fontes`

Não mudam.

## Migration B (limpeza, depois do deploy do front novo)

- `drop function public.postos_na_area(double precision, double precision, double precision,
  double precision)`.
- O `detalhe_posto` é recriado sem a chave `coletas`.
- **Antes de aplicar**: confirme que o front publicado já usa o RPC novo e não lê `coletas`. O
  roteiro está no quickstart, seção 8.
