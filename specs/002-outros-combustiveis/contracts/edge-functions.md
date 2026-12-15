# Contrato: Edge Functions e script de carga (mudanças da 002)

Este contrato estende o [contrato da 001](../../001-gas-price-map/contracts/edge-functions.md).
Autenticação, secrets, `execucoes_sync`, `estado_fontes`, códigos de erro e agendamento continuam
iguais. Tudo aqui é **área sensível** (Princípio IX): o deploy e as execuções em produção só
acontecem com aprovação explícita.

## `POST /functions/v1/sync-postos`

**Fluxo**: igual ao da 001, com estas diferenças:
- **Passo 2**: o schema `RevendedorAnp` também lê `produtos` e produz `combustiveis` (veja as
  [fontes externas](./fontes-externas.md)).
- **Passo 4**: `planejarSincronizacaoPostos` compara `combustiveis` como mais um dado do posto. A
  ordem fixa evita uma diferença falsa.

**Resposta 200**: ganha `produtos_invalidos`.

```json
{ "ok": true, "fonte": "cadastro", "lidos": 1639, "na_regiao": 404, "inseridos": 0,
  "atualizados": 404, "inalterados": 0, "rejeitados": 0, "localizacao_invalida": 1,
  "produtos_invalidos": 0, "desativados": 0, "reativados": 0 }
```

**Primeira execução depois da migration A1**: `atualizados ≈ 404`, porque todas as listas saem de
`{}`. Na segunda execução seguida, `atualizados: 0` (SC-006 da 001).

## `POST /functions/v1/sync-precos`

**Fluxo**: igual ao da 001, com estas diferenças:
- **Passo 3.3**: filtra Pernambuco, a RMR e os **seis** combustíveis. Conta as linhas de outros
  produtos da RMR em `ignoradas_na_regiao`.
- **Passo 3.4**: a unidade exigida depende do combustível.
- **Passo 3.6**: a chave do conflito inclui o combustível.
- **Passo 3.7**: `decidirEdicao` ganha o desfecho `completar` (edição concluída que não cobre os
  seis), que segue o caminho de "retomar".
  - Na execução diária, isso só acontece se a ANP republicar com outro nome o arquivo de uma
    semana antiga. Os links que já tiveram desfecho continuam pulados.
- **Passo 3.8**: `classificarLote` compara por `(cnpj, combustível, data)`.
- **Passo 3.10**: a conclusão grava `combustiveis` com os seis.

**Resposta 200**: cada edição ganha `por_combustivel` e `ignoradas_na_regiao`.

```json
{ "ok": true, "fonte": "precos",
  "edicoes": [ { "periodo": "2026-11-22/2026-11-28", "linhas": 19424, "na_regiao": 310,
                 "gravadas": 310, "ja_existentes": 0, "rejeitadas": 0, "sem_posto": 0,
                 "motivos": {},
                 "por_combustivel": { "gasolina_comum": 81, "gasolina_aditivada": 64,
                   "etanol": 75, "diesel_s10": 64, "diesel_s500": 0, "gnv": 26 },
                 "ignoradas_na_regiao": { "GLP": 60 } } ],
  "pendentes": 0 }
```

**Idempotência** (SC-008): duas execuções seguidas devolvem `edicoes: []` na segunda.

## Script `scripts/backfill-precos.ts`: modo `--completar` (novo)

**Uso** (Node 24, na raiz):

```powershell
npx tsx --env-file-if-exists=.env.local scripts/backfill-precos.ts --completar --dry-run
npx tsx --env-file-if-exists=.env.local scripts/backfill-precos.ts --completar   # só com aprovação
```

**Fluxo**:
1. Lê as edições `concluida` cujo `combustiveis` não contém os seis.
2. Baixa de novo a `url` de cada uma, com 1 s de pausa entre os arquivos.
3. Processa cada arquivo com `ingerirArquivoLpc` (desfecho `completar`).
4. Ao final, imprime uma tabela por semana, com `gravadas`, `ja_existentes`, `rejeitadas`,
   `sem_posto` e `por_combustivel`.

**Regras**:
- **`--dry-run`**: só lê. Mostra o que seria gravado por combustível.
- **Arquivo com erro** (por exemplo, URL que deixou de existir): não derruba a carga. A edição
  continua incompleta e é listada no fim, e o código de saída é 1. Plano B: série semestral (R4).
- **Nada é apagado nem alterado**: as coletas de gasolina comum já gravadas contam como
  `ja_existentes` (FR-004).
- **Rodar de novo depois de completar**: não encontra nenhuma edição incompleta, então não grava
  nada (SC-008).
- **Sem `--completar`**: o script funciona como na 001 (semanas pendentes da janela), agora com os
  seis combustíveis.
