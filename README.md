# Sistema de Gestão Contábil

API REST desenvolvida para a disciplina **Projetos de Gestão 2**. A entrega reúne cadastro de clientes, catálogo e contratação de serviços, financeiro, agenda e dashboard. A execução usa Node.js, TypeScript, Express e PostgreSQL local.

## Integrantes e divisão do trabalho

| Integrante | Matrícula | Responsabilidade |
| --- | --- | --- |
| Luis Felipe Xavier Falcão | `2023020092` | Módulos 01 (Clientes) e 02 (Serviços) |
| Rafael Ângelo Meireles Azevedo | `2023010382` | Módulos 03 (Financeiro), 04 (Agendamentos) e 05 (Dashboard) |
| Victor Pinheiro de Lima | `2023010603` | Documentação, requisitos e testes |

## Como executar

Requisitos: **Node.js 24** e **PostgreSQL 17**. Para quem já tem Docker, o arquivo `compose.yaml` sobe apenas o banco e expõe a porta `5432` no próprio computador.

No PowerShell, na pasta deste repositório:

```powershell
Copy-Item .env.example .env
docker compose up -d --wait
npm.cmd ci
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run dev
```

Se já tiver PostgreSQL instalado, crie uma base vazia no seu servidor local, ajuste `DATABASE_URL` no `.env` e pule o comando do Docker. Use uma conta local com permissão para instalar `btree_gist` e criar ou conceder o papel de banco `sgc_access`. Se a porta `5432` já estiver em uso, use a instância instalada ou escolha outra porta no Compose e na URL.

A API fica em `http://127.0.0.1:3000/api/v1`. Abra `/health` nesse endereço para verificar a comunicação com o banco. Para compilar e executar a versão compilada, use `npm.cmd run build` e `npm.cmd start`. Em Linux/macOS, use `npm` no lugar de `npm.cmd` e `cp .env.example .env` para copiar a configuração.

## Autenticação

O comando `db:seed` cria o usuário fictício definido por `DEMO_EMAIL` e `DEMO_PASSWORD`. A configuração de exemplo usa `professor@example.test` e `SGC-Academico-123`. O usuário existente é preservado se o comando for repetido.

```powershell
$api = 'http://127.0.0.1:3000/api/v1'
$login = Invoke-RestMethod -Uri "$api/auth/login" -Method Post -ContentType "application/json" -Body (@{
    email = 'professor@example.test'
    password = 'SGC-Academico-123'
} | ConvertTo-Json)
$headers = @{ Authorization = "Bearer $($login.data.access_token)" }
Invoke-RestMethod -Uri "$api/auth/check" -Headers $headers
```

Envie o cabeçalho `Authorization: Bearer <access_token>` nas rotas protegidas. O token dura oito horas e é revogado no logout. Senhas e tokens são armazenados como hashes no banco. As rotas de negócio consultam os registros com o papel restrito `sgc_access`, com isolamento por proprietário aplicado pelo PostgreSQL (RLS).

## Rotas da API

Todas as rotas nesta seção são relativas a `/api/v1`. Envie corpo JSON em `POST` e `PATCH` quando a rota pedir dados. `:id` representa um UUID.

| Método | Caminho | Operação |
| --- | --- | --- |
| GET | `/health` | Verifica a API e a conexão com o PostgreSQL. Acesso público. |
| POST | `/auth/login` | Recebe `email` e `password` e retorna o token. Acesso público. |
| GET | `/auth/check` | Mostra o usuário da sessão. |
| POST | `/auth/logout` | Revoga o token atual. Retorna `204`. |

### 01. Clientes

| Método | Caminho | Operação |
| --- | --- | --- |
| GET | `/clients` | Lista com `search`, `status`, `page` e `limit`. A busca consulta nome, e-mail e documento. |
| POST | `/clients` | Cria cliente com `name` obrigatório. Aceita `document`, `email`, `phone`, `address` e `notes`. |
| GET | `/clients/:id` | Consulta cadastro. |
| PATCH | `/clients/:id` | Atualiza os campos cadastrais enviados. |
| PATCH | `/clients/:id/status` | Define `status` como `ACTIVE` ou `INACTIVE`. |
| GET | `/clients/:id/profile` | Consulta a ficha integrada do Módulo 05. |

CPF e CNPJ são opcionais. Quando informados, passam por normalização e validação. A inativação preserva o histórico.

### 02. Serviços

| Método | Caminho | Operação |
| --- | --- | --- |
| GET / POST | `/services/service-types` | Lista o catálogo ou cria um tipo com `name`. Filtros de listagem `search` e `active`. No cadastro, `category` e `description` são opcionais. |
| GET / PATCH | `/services/service-types/:id` | Consulta ou edita um tipo. |
| PATCH | `/services/service-types/:id/status` | Ativa ou inativa o tipo com `active` booleano. |
| GET / POST | `/services/client-services` | Lista ou cria contratos. Filtros `client_id`, `service_type_id` e `status`. |
| GET / PATCH | `/services/client-services/:id` | Consulta ou edita os dados de cobrança de um contrato. |
| PATCH | `/services/client-services/:id/status` | Define `ACTIVE`, `COMPLETED` ou `CANCELED`. |

Para contratar, informe `client_id`, `service_type_id` e `billing_mode`. Cliente e tipo de serviço precisam estar ativos.

| Modalidade | Campos exigidos |
| --- | --- |
| `ONE_TIME` | `total_amount` e `due_date` |
| `ENTRY_AND_MONTHLY` | `entry_amount`, `monthly_amount`, `due_date`, `start_date` e `due_day` |
| `MONTHLY` | `monthly_amount`, `start_date` e `due_day` |

`due_day` aceita de 1 a 28. A contratação à vista e a contratação com entrada criam uma cobrança inicial automaticamente.

### 03. Financeiro

| Método | Caminho | Operação |
| --- | --- | --- |
| GET | `/financial-records` | Lista lançamentos. Filtros `client_id`, `type`, `status`, `from`, `to`, `date_field` e `attention`. |
| GET | `/financial-records/summary` | Totais de recebidos, pendentes, despesas e quantidade de lançamentos. Aceita `from` e `to`. |
| POST | `/financial-records` | Cria lançamento com `type`, `description` e `amount`. Aceita `due_date`, `client_id` e `client_service_id`. |
| GET / PATCH | `/financial-records/:id` | Consulta ou edita descrição, valor e vencimento de lançamento pendente. |
| POST | `/financial-records/:id/payment` | Registra quitação integral com `payment_method`. Aceita `paid_at` e `amount` opcionais. |
| POST | `/financial-records/:id/cancel` | Cancela lançamento pendente. |
| POST | `/client-services/:id/generate-monthly` | Gera mensalidade do contrato e recebe `competence` no formato `YYYY-MM`. |

Use os tipos `INCOME` ou `EXPENSE` e as situações `PENDING`, `OVERDUE`, `PAID` ou `CANCELLED`. `OVERDUE` é calculado quando um lançamento pendente venceu. `date_field` aceita `created_at`, `due_date` ou `paid_at`. `attention` aceita `overdue` ou `upcoming`. A janela futura inclui hoje e os cinco dias seguintes.

Valores monetários são armazenados como `numeric(12,2)`. Um pagamento parcial retorna `409`. Gerar a mesma competência duas vezes devolve o mesmo lançamento.

### 04. Agendamentos

| Método | Caminho | Operação |
| --- | --- | --- |
| GET | `/appointments` | Lista com filtros `client_id`, `status`, `from`, `to`, `page` e `limit`. |
| POST | `/appointments` | Cria com `title`, `start_at` e `end_at`. Aceita `description` e `client_id` opcionais. |
| GET / PATCH | `/appointments/:id` | Consulta, remarca ou conclui um compromisso agendado. Para concluir, envie `status: "DONE"`. |
| POST | `/appointments/:id/cancel` | Cancela e mantém o histórico. |
| POST | `/appointments/:id/convert` | Cria contrato vinculado e conclui o compromisso. Recebe os dados de contratação do Módulo 02. |

Os instantes devem incluir fuso, por exemplo `2030-07-15T09:00:00-03:00`. Os estados são `SCHEDULED`, `CANCELLED` e `DONE`. Sobreposição de horários agendados do mesmo usuário retorna `409` com `APPOINTMENT_CONFLICT`. Horários adjacentes são permitidos. Na conversão, informe `client_id` se o compromisso ainda estiver sem cliente.

### 05. Dashboard e ficha

| Método | Caminho | Operação |
| --- | --- | --- |
| GET | `/dashboard` | Consolida indicadores financeiros, clientes, compromissos e alertas. Aceita `from` e `to` no formato `YYYY-MM-DD`. |
| GET | `/clients/:id/profile` | Retorna cadastro, serviços, lançamentos e compromissos, com paginação independente por seção. |

O dashboard usa o mês corrente no fuso `America/Fortaleza` quando o período é omitido. Recebidos seguem a data de pagamento, despesas seguem a data de criação e pendências seguem o vencimento ou a criação. As listas de atenção têm até 20 itens. Na ficha use `services_page`, `financial_page` e `appointments_page`, com os respectivos parâmetros `*_limit`.

### Respostas e paginação

Operações individuais retornam `{"status":"success","data":...}`. Listagens acrescentam `pagination` com `page`, `limit`, `total` e `totalPages`. A primeira página é `1`, e o limite máximo é `100` nas rotas de listagem. Códigos principais:

| HTTP | Significado |
| --- | --- |
| `200 / 201 / 204` | Consulta ou alteração concluída / recurso criado / logout concluído. |
| `400` | Entrada inválida. |
| `401` | Credencial inválida ou sessão ausente, inválida ou expirada. |
| `404` | Recurso ou rota indisponível. |
| `409` | Conflito de regra ou integridade. |
| `503` | Banco indisponível, detectado na rota de saúde. |

## Roteiro rápido para o professor

Depois do login acima, rode estes exemplos no mesmo PowerShell. Eles usam dados fictícios e exercitam os cinco módulos.

```powershell
function Enviar-Sgc($rota, $dados) {
    Invoke-RestMethod -Uri "$api$rota" -Method Post -Headers $headers -ContentType "application/json" -Body ($dados | ConvertTo-Json)
}
$cliente = (Enviar-Sgc "/clients" @{ name = "Cliente de teste" }).data
$tipo = (Enviar-Sgc "/services/service-types" @{ name = "Consultoria acadêmica" }).data
$compromisso = (Enviar-Sgc "/appointments" @{
    client_id = $cliente.id; title = "Reunião de teste"
    start_at = "2030-07-15T09:00:00-03:00"; end_at = "2030-07-15T10:00:00-03:00"
}).data
Enviar-Sgc "/appointments/$($compromisso.id)/convert" @{
    service_type_id = $tipo.id; billing_mode = "ONE_TIME"; total_amount = 250; due_date = "2030-07-20"
}
$cobrancas = Invoke-RestMethod -Uri "$api/financial-records?client_id=$($cliente.id)" -Headers $headers
$cobrancas.data
Invoke-RestMethod -Uri "$api/dashboard?from=2030-07-01&to=2030-07-31" -Headers $headers
Invoke-RestMethod -Uri "$api/clients/$($cliente.id)/profile" -Headers $headers
```

O compromisso vira um contrato concluindo a agenda, a cobrança inicial aparece no Financeiro e o dashboard mostra o valor a receber no período informado. A ficha deve reunir o contrato, a cobrança e o compromisso do cliente. Se repetir o roteiro, escolha outro horário para evitar o conflito com um compromisso ainda agendado.

## Testes e estrutura

Os testes HTTP usam Vitest e Supertest com PostgreSQL real. Crie uma base separada para testes e informe a URL em `TEST_DATABASE_URL`. Com o Compose já rodando, execute:

```powershell
docker compose exec postgres createdb -U sgc_local sgc_teste
$env:TEST_DATABASE_URL = 'postgresql://sgc_local:sgc_dev_senha_local@127.0.0.1:5432/sgc_teste'
npm.cmd test
```

Os testes aplicam as migrações e geram dados fictícios próprios. A suíte cobre login e revogação de sessão, cadastro e isolamento por usuário, catálogo e contratos, cobrança mensal sem duplicação, rejeição de pagamento parcial, conflito de agenda, conversão, indicadores e paginação independente.

- `src/modules/` contém rotas, validações, regras de negócio e repositórios dos cinco módulos.
- `src/db/` contém o pool, o contexto de acesso por usuário e o executor das migrações.
- `database/migrations/` define o esquema e as regras relacionais em PostgreSQL.
- `tests/` contém os testes de integração da API.
